#!/usr/bin/env python3
"""Releases the iOS app from ios/release.json, and reports where the app stands in App Store Connect.

usage: python3 ios/store/release.py status
       python3 ios/store/release.py release [--build-number N]
       python3 ios/store/release.py pending
  status   writes ios/store/status.md (published to the status branch by scripts/status.py): versions, App Review, recent builds and TestFlight groups
  release  does what ios/release.json asks (see ios/README.md, "Releasing from the repo"):
           waits for the build to finish processing, gives it to the TestFlight groups (submitting it for beta
           review when a group is external), attaches it to the App Store version (creating the version if needed),
           uploads the listing (upload_listing.py), submits the version for review, and releases it when asked.
           --build-number is the build just uploaded; without it, the newest processed build for the version.
           While another version is in review (or approved and not yet out), the App Store step waits.
  pending  the App Store step that waited, once the other version is out (the workflow runs it every 6 hours)
Credentials as in asc.py. The release workflow (.github/workflows/release.yml) runs both.

Not covered by the API: App Review's messages (Resolution Center) and replies to them, App Privacy answers.
"""
import datetime, json, os, sys, time
from asc import ApiError, app as get_app, call, create, log, patch, rel, request, upload_parts, all_pages, all_pages_or_raise, first_page
from release_config import load as load_config, notes_for, refused

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
EDITABLE = {'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'}
IN_REVIEW = {'WAITING_FOR_REVIEW', 'IN_REVIEW'}
# on its way through review or release: while one version is here, another can't be created or submitted
BUSY = IN_REVIEW | {'READY_FOR_REVIEW', 'WAITING_FOR_EXPORT_COMPLIANCE', 'ACCEPTED', 'PENDING_APPLE_RELEASE',
                    'PENDING_DEVELOPER_RELEASE', 'PROCESSING_FOR_DISTRIBUTION'}
REJECTED = {'REJECTED', 'METADATA_REJECTED'}


def vstate(v):
    a = v['attributes']
    return a.get('appVersionState') or a.get('appStoreState')


def versions(app_id):
    return all_pages(f'/v1/apps/{app_id}/appStoreVersions?filter[platform]=IOS&include=build')


def builds(app_id, version=None, number=None, limit=10):
    q = f'/v1/builds?filter[app]={app_id}&sort=-uploadedDate&limit={limit}&include=preReleaseVersion,buildBetaDetail'
    if version: q += f'&filter[preReleaseVersion.version]={version}'
    if number: q += f'&filter[version]={number}'
    return call('GET', q)


def included(resp, kind, id_):
    return next((i for i in resp.get('included', []) if i['type'] == kind and i['id'] == id_), None)


# ---------- the build ----------

def wait_for_build(app_id, version, number, minutes=45):
    """The build with this number (or the newest for the version), once Apple has finished processing it."""
    deadline = time.time() + minutes * 60
    while True:
        resp = builds(app_id, version=version, number=number, limit=5)
        # an expired build can't go to testers or App Review: the newest one that isn't, unless asked for by number
        b = next((x for x in resp['data'] if number or not x['attributes'].get('expired')), None)
        state = b and b['attributes']['processingState']
        if b and state == 'VALID':
            log(f"Build {b['attributes']['version']} is processed")
            return b
        if b and state in ('FAILED', 'INVALID'):
            sys.exit(f"Build {b['attributes']['version']} failed processing ({state}); check the email from App Store Connect")
        if time.time() > deadline:
            sys.exit(f'Build {number or "(newest)"} for {version} is still not processed after {minutes} minutes')
        log(f'Waiting for build {number or "(newest)"} to process ({state or "not visible yet"})')
        time.sleep(60)


# ---------- TestFlight ----------

def plain_notes(text):
    """Release notes as App Store Connect takes them. release_config.load() already refuses the characters it turns
    down; this drops any that get past it (a hand-made call), with a warning, rather than fail after the build."""
    kept = ''.join(c for c in text if not refused(c))
    if kept != text:
        log('Release notes: dropped characters App Store Connect refuses:', ' '.join(sorted({c for c in text if refused(c)})))
    return kept.replace('  ', ' ').strip()


def testflight(app_id, build, cfg):
    groups = {g['attributes']['name']: g for g in all_pages(f'/v1/apps/{app_id}/betaGroups')['data']}
    notes = plain_notes(cfg.get('whats_new', ''))
    if notes:   # "What to Test", shown to testers
        locs = all_pages(f"/v1/builds/{build['id']}/betaBuildLocalizations")['data']
        en = next((l for l in locs if l['attributes']['locale'] == 'en-US'), None)
        if en: patch('betaBuildLocalizations', en['id'], {'whatsNew': notes})
        else: create('betaBuildLocalizations', {'locale': 'en-US', 'whatsNew': notes}, {'build': rel('builds', build['id'])})
        log('TestFlight: What to Test set')
    external = False
    for want in cfg.get('groups', []):
        # a name (a group made in App Store Connect), or {"name", "public_link"}: an external group this makes if it's
        # missing, with a public invite link when asked (status.md shows the link)
        name = want['name'] if isinstance(want, dict) else want
        g = groups.get(name)
        if not g and isinstance(want, dict):
            g = create('betaGroups', {'name': name, 'publicLinkEnabled': bool(want.get('public_link')), 'publicLinkLimitEnabled': False,
                                      'feedbackEnabled': True}, {'app': rel('apps', app_id)})
            groups[name] = g
            log(f"TestFlight: external group {name!r} created" + (' with a public link' if want.get('public_link') else ''))
        elif g and isinstance(want, dict) and want.get('public_link') and not g['attributes'].get('publicLinkEnabled'):
            patch('betaGroups', g['id'], {'publicLinkEnabled': True, 'publicLinkLimitEnabled': False})
            log(f'TestFlight: public link turned on for {name!r}')
        if not g:
            log(f"TestFlight: no group called {name!r} (groups: {', '.join(groups) or 'none'})"); continue
        try:
            request('POST', f"/v1/betaGroups/{g['id']}/relationships/builds", {'data': [{'type': 'builds', 'id': build['id']}]})
            log(f'TestFlight: build added to {name}')
        except ApiError as e:
            if 'internal group' in e.body:
                log(f'TestFlight: {name} gets every build automatically')
            else:
                log(f'TestFlight: could not add the build to {name}: {e.code} {e.body[:300]}')
        external |= not g['attributes'].get('isInternalGroup', False)
    if cfg.get('keep_current_and_next', True):
        prune(app_id, build)
    detail = call('GET', f"/v1/builds/{build['id']}/buildBetaDetail")['data']['attributes'].get('externalBuildState', '')
    if external and detail in ('IN_BETA_TESTING', 'BETA_APPROVED', 'WAITING_FOR_BETA_REVIEW', 'IN_BETA_REVIEW'):
        log(f"TestFlight: beta review not needed ({detail.replace('_', ' ').lower()})")
    elif external:   # external testers need Apple's beta review first (quick, and usually once per version)
        test_information(app_id)
        try:
            create('betaAppReviewSubmissions', relationships={'build': rel('builds', build['id'])})
            log('TestFlight: submitted for beta review')
        except SystemExit as e:
            log(f'TestFlight: beta review not submitted (often because it is already submitted or approved): {str(e)[:300]}')


def test_information(app_id):
    """What beta review needs before it takes a build: a description of the app and a feedback email (Test
    Information), and a review contact. The contact is the owner's own, so it isn't in the repo: it's set once in App
    Store Connect → TestFlight → Test Information. The description comes from listing.json. Says what's missing."""
    try:
        listing = json.load(open(os.path.join(HERE, 'listing.json')))
        locs = all_pages_or_raise(f'/v1/apps/{app_id}/betaAppLocalizations')['data']
        en = next((l for l in locs if l['attributes'].get('locale') == 'en-US'), None)
        text = listing['version']['promotional_text']
        if en and not en['attributes'].get('description'):
            request('PATCH', f"/v1/betaAppLocalizations/{en['id']}", {'data': {'type': 'betaAppLocalizations', 'id': en['id'], 'attributes': {'description': text}}})
        elif not en:
            request('POST', '/v1/betaAppLocalizations', {'data': {'type': 'betaAppLocalizations', 'attributes': {'locale': 'en-US', 'description': text},
                    'relationships': {'app': {'data': {'type': 'apps', 'id': app_id}}}}})
        en = next((l for l in all_pages_or_raise(f'/v1/apps/{app_id}/betaAppLocalizations')['data'] if l['attributes'].get('locale') == 'en-US'), None)
        detail = request('GET', f'/v1/apps/{app_id}/betaAppReviewDetail')['data']['attributes']
        missing = [what for what, ok in [('feedback email', en and en['attributes'].get('feedbackEmail')),
                   ('contact first name', detail.get('contactFirstName')), ('contact last name', detail.get('contactLastName')),
                   ('contact phone', detail.get('contactPhone')), ('contact email', detail.get('contactEmail'))] if not ok]
        if missing:
            log('TestFlight: beta review needs, in App Store Connect → TestFlight → Test Information:', ', '.join(missing))
    except ApiError as e:
        log('TestFlight: could not check Test Information:', e.code, e.body[:200])


def prune(app_id, build):
    """Expire older TestFlight builds of each version, so testers see one build per version: the newest of each, this
    new one, and any build attached to an App Store version (live, in review or being prepared) are never touched. A
    build waiting for its version's App Store step (release.json queued behind another version) is the newest of its
    version, so it stays, whatever else is uploaded meanwhile (a TestFlight-only build of the next version, say)."""
    vr = versions(app_id)
    keep = {build['id']} | {v['relationships']['build']['data']['id'] for v in vr['data']
                            if (v['relationships'].get('build') or {}).get('data')}
    resp = builds(app_id, limit=50)
    newest = set()
    for b in resp['data']:          # newest first: the first build seen of each version is its newest
        pre = (b['relationships'].get('preReleaseVersion') or {}).get('data')
        ver = (included(resp, 'preReleaseVersions', pre['id']) or {}).get('attributes', {}).get('version') if pre else None
        if b['attributes'].get('expired'): continue
        if ver not in newest:
            newest.add(ver); keep.add(b['id'])
    for b in resp['data']:
        if b['id'] in keep or b['attributes'].get('expired'): continue
        try:
            request('PATCH', f"/v1/builds/{b['id']}", {'data': {'type': 'builds', 'id': b['id'], 'attributes': {'expired': True}}})
            log(f"TestFlight: build {b['attributes']['version']} expired (an older build of its version)")
        except ApiError as e:
            log(f"TestFlight: could not expire build {b['attributes']['version']}: {e.code}")


# ---------- the App Store ----------

def app_store_version(app_id, version, release_type):
    """The version to submit: the one with this number, else an editable one renamed to it, else a new one."""
    vs = versions(app_id)['data']
    v = next((x for x in vs if x['attributes']['versionString'] == version), None)
    if v: return v
    editable = next((x for x in vs if vstate(x) in EDITABLE), None)
    if editable:
        log(f"App Store: renaming version {editable['attributes']['versionString']} to {version}")
        return patch('appStoreVersions', editable['id'], {'versionString': version})['data']
    log(f'App Store: creating version {version}')
    return create('appStoreVersions', {'platform': 'IOS', 'versionString': version, 'releaseType': release_type},
                  {'app': rel('apps', app_id)})


def open_submission(app_id):
    subs = all_pages(f'/v1/reviewSubmissions?filter[app]={app_id}&filter[platform]=IOS'
                       '&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES')['data']
    return next(iter(subs), None)


def cancel_review(app_id, v):
    s = open_submission(app_id)
    if not s or s['attributes']['state'] not in IN_REVIEW: return
    log('App Store: taking the version out of review to change it')
    patch('reviewSubmissions', s['id'], {'canceled': True})
    for _ in range(20):   # it takes a moment to become editable again
        time.sleep(15)
        if vstate(call('GET', f"/v1/appStoreVersions/{v['id']}")['data']) in EDITABLE: return
    sys.exit('The version did not become editable after leaving review')


def stuck_screenshots(v, fix=False):
    """Name the screenshots App Store Connect hasn't finished processing. With fix, upload each one again: an upload
    can stay at UPLOAD_COMPLETE for good, and deleting it and uploading the same file again is the usual cure."""
    import hashlib
    files = {os.path.basename(p): p for ps in json.load(open(os.path.join(HERE, 'listing.json')))['screenshots'].values() for p in ps}
    for loc in all_pages(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations?limit=200")['data']:
        for st in all_pages(f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")['data']:
            shots = all_pages(f"/v1/appScreenshotSets/{st['id']}/appScreenshots")['data']
            order, changed = [x['id'] for x in shots], False
            for sh in shots:
                state = (sh['attributes'].get('assetDeliveryState') or {}).get('state')
                if state == 'COMPLETE': continue
                name = sh['attributes'].get('fileName')
                log(f"  {st['attributes']['screenshotDisplayType']} {name}: {state}",
                    (sh['attributes'].get('assetDeliveryState') or {}).get('errors') or '')
                if not fix or name not in files: continue
                # the replacement first, then the stuck one goes: a failed upload never leaves the set a screenshot short
                blob = open(os.path.join(HERE, files[name]), 'rb').read()
                new = create('appScreenshots', {'fileName': name, 'fileSize': len(blob)}, {'appScreenshotSet': rel('appScreenshotSets', st['id'])})
                upload_parts(blob, new['attributes']['uploadOperations'])
                patch('appScreenshots', new['id'], {'uploaded': True, 'sourceFileChecksum': hashlib.md5(blob).hexdigest()})
                call('DELETE', f"/v1/appScreenshots/{sh['id']}")
                order[order.index(sh['id'])] = new['id']; changed = True
                log(f"  {name}: uploaded again")
            if changed:   # back in its place
                call('PATCH', f"/v1/appScreenshotSets/{st['id']}/relationships/appScreenshots",
                     {'data': [{'type': 'appScreenshots', 'id': i} for i in order]})


def submit_for_review(app_id, v):
    s = open_submission(app_id)
    if s and s['attributes']['state'] in IN_REVIEW:
        log(f"App Store: already {s['attributes']['state'].replace('_', ' ').lower()}"); return
    if s and s['attributes']['state'] == 'UNRESOLVED_ISSUES':
        # App Review turned this submission down. Resubmitting it through the API was refused for 40 minutes with
        # "Version is not ready to be submitted yet" after 1.0.6's fix was in place (29 Nov 2026), and the Resubmit
        # button in App Store Connect then took it at once: leave it to a person, with everything else ready.
        log(f"::warning::App Store: version {v['attributes']['versionString']} is ready (build, listing, What's New), but "
            'App Review turned its submission down before, and the API can\'t resubmit it: in App Store Connect open the '
            'version and click Resubmit to App Review (read App Review\'s message there first)')
        return
    if not s:
        s = create('reviewSubmissions', {'platform': 'IOS'}, {'app': rel('apps', app_id)})
    # screenshots and previews just uploaded are still being processed for a few minutes, and adding the version to the
    # submission, or submitting it, is refused until they're done ("Asset is being processed", "Version is not ready
    # to be submitted yet"): wait and retry both
    for attempt in range(30):
        try:
            items = all_pages(f"/v1/reviewSubmissions/{s['id']}/items?include=appStoreVersion")['data']
            if not any((i['relationships'].get('appStoreVersion', {}).get('data') or {}).get('id') == v['id'] for i in items):
                # request, not create: create exits on an error, and this one (still processing) has to be retried
                request('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {
                    'reviewSubmission': rel('reviewSubmissions', s['id']), 'appStoreVersion': rel('appStoreVersions', v['id'])}}})
            request('PATCH', f"/v1/reviewSubmissions/{s['id']}",
                    {'data': {'type': 'reviewSubmissions', 'id': s['id'], 'attributes': {'submitted': True}}})
            break
        except ApiError as e:
            if e.code == 409 and ('IN_POST_PROCESSING' in str(e) or 'not ready to be submitted' in str(e)) and attempt < 29:
                if attempt % 6 == 5: stuck_screenshots(v, fix=attempt == 5)   # after 3 minutes, upload a stuck one again
                log('App Store: waiting for uploaded screenshots and previews to finish processing')
                time.sleep(30); continue
            raise
    log(f"App Store: version {v['attributes']['versionString']} submitted for review")


def other_version(app_id, version, states):
    return next((x for x in versions(app_id)['data']
                 if x['attributes']['versionString'] != version and vstate(x) in states), None)


def app_store(app_id, build, cfg):
    version = cfg['version']
    busy = other_version(app_id, version, BUSY)
    if busy:   # the 6-hourly run (pending) carries on once it's through
        log(f"App Store: version {busy['attributes']['versionString']} is {vstate(busy)}, so {version} waits; "
            'it goes ahead on the first 6-hourly run after that version is out of review and released')
        return
    release_type = 'AFTER_APPROVAL' if cfg.get('release') == 'after_approval' else 'MANUAL'
    v = app_store_version(app_id, version, release_type)
    state = vstate(v)
    if state in IN_REVIEW and cfg.get('replace_in_review'):
        cancel_review(app_id, v); state = vstate(call('GET', f"/v1/appStoreVersions/{v['id']}")['data'])
    if state in EDITABLE:
        call('PATCH', f"/v1/appStoreVersions/{v['id']}/relationships/build", {'data': {'type': 'builds', 'id': build['id']}})
        patch('appStoreVersions', v['id'], {'releaseType': release_type})
        log(f"App Store: build {build['attributes']['version']} attached to {version}, release {release_type.lower().replace('_', ' ')}")
        # the listing first: it adds the pages for new languages, which then get their What's New too
        if cfg.get('listing', True):   # "listing": false submits without uploading it again (screenshots restart processing)
            import upload_listing
            upload_listing.main()   # text, URLs, age rating, screenshots
            # the header art and app preview (creative.py): placed on the version being prepared, which this one now
            # is (pushing a new preview while no version is being prepared leaves the old one, which a new version copies)
            import creative
            try: creative.main()
            except Exception as e: log(f'App Store: the header art or app preview could not be placed ({e}); see creative.py')
        # What's New: one text for every language, or {"en-US": ..., "de-DE": ...} (a language without one gets en-US's)
        wn = cfg.get('whats_new') or ''
        if wn:
            done = []
            for loc in all_pages(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations?limit=200")['data']:
                lang = loc['attributes']['locale']
                notes = plain_notes(notes_for(wn, lang))
                if not notes: continue
                try:
                    request('PATCH', f"/v1/appStoreVersionLocalizations/{loc['id']}",
                            {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id'], 'attributes': {'whatsNew': notes}}})
                    done.append(lang)
                except ApiError as e:   # the first version of an app has no What's New
                    log(f"App Store: What's New not set for {lang} ({e.code})")
            if done: log("App Store: What's New set: " + ', '.join(done))
        if cfg.get('submit'): submit_for_review(app_id, v)
    else:
        log(f'App Store: version {version} is {state}; left as it is'
            + (' (set "replace_in_review": true to take it out of review and change it)' if state in IN_REVIEW else ''))


def release_now(app_id, version):
    v = next((x for x in versions(app_id)['data'] if x['attributes']['versionString'] == version), None)
    if v and vstate(v) == 'PENDING_DEVELOPER_RELEASE':
        create('appStoreVersionReleaseRequests', relationships={'appStoreVersion': rel('appStoreVersions', v['id'])})
        log(f'App Store: version {version} released')
    elif v:
        log(f'App Store: version {version} is {vstate(v)}, not waiting for release; nothing to release')


# ---------- status ----------

def fmt_time(s):
    if not s: return ''
    t = datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))   # Apple sends some times in Pacific time
    return t.astimezone(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')


def status():
    a = get_app(); app_id = a['id']
    lines = [f"# App Store status: {a['attributes']['name']}", '',
             f"Updated {datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} by `ios/store/release.py status` "
             '(the App Store release workflow, after each release and every 6 hours). Not edited by hand.', '',
             f'App Store page: https://apps.apple.com/app/id{app_id}', '',
             '## Versions', '', '| Version | State | Release | Build |', '| --- | --- | --- | --- |']
    vr = versions(app_id)
    for v in vr['data'][:6]:
        b = (v['relationships'].get('build', {}) or {}).get('data')
        bn = (included(vr, 'builds', b['id']) or {}).get('attributes', {}).get('version', '') if b else ''
        lines.append(f"| {v['attributes']['versionString']} | {vstate(v)} | {v['attributes'].get('releaseType', '')} | {bn} |")
    lines += ['', '## App Review', '']
    subs = first_page(f'/v1/reviewSubmissions?filter[app]={app_id}&filter[platform]=IOS&limit=5')['data']   # the latest few, for the report
    if subs:
        lines += ['| State | Submitted |', '| --- | --- |']
        for s in subs:
            lines.append(f"| {s['attributes']['state']} | {fmt_time(s['attributes'].get('submittedDate'))} |")
    else:
        lines.append('No submissions.')
    lines += ['', '## Recent builds', '', '| Build | Version | Processing | Uploaded | TestFlight (external) | Groups |', '| --- | --- | --- | --- | --- | --- |']
    br = builds(app_id, limit=6)
    in_group = {}   # build id -> group names (Apple only lists a group's builds, not a build's groups)
    for g in all_pages(f'/v1/apps/{app_id}/betaGroups')['data']:
        try:
            for b in all_pages_or_raise(f"/v1/betaGroups/{g['id']}/builds")['data']:
                in_group.setdefault(b['id'], []).append(g['attributes']['name'])
        except ApiError as e:   # the status shouldn't fail over a column
            log(f"Couldn't list the builds in {g['attributes']['name']}: {e.code}")
    for b in br['data']:
        at = b['attributes']
        pv = (b['relationships'].get('preReleaseVersion', {}) or {}).get('data')
        ver = (included(br, 'preReleaseVersions', pv['id']) or {}).get('attributes', {}).get('version', '') if pv else ''
        bd = (b['relationships'].get('buildBetaDetail', {}) or {}).get('data')
        ext = (included(br, 'buildBetaDetails', bd['id']) or {}).get('attributes', {}).get('externalBuildState', '') if bd else ''
        groups = '' if at.get('expired') else ', '.join(in_group.get(b['id'], []))
        lines.append(f"| {at['version']} | {ver} | {at['processingState']}{' (expired)' if at.get('expired') else ''} | {fmt_time(at.get('uploadedDate'))} | {ext} | {groups} |")
    lines += ['', '## TestFlight groups', '']
    for g in all_pages(f'/v1/apps/{app_id}/betaGroups')['data']:
        ga = g['attributes']
        lines.append(f"- {ga['name']}: {'internal' if ga.get('isInternalGroup') else 'external'}"
                     + (f", public link: {ga.get('publicLink')}" if ga.get('publicLinkEnabled') and ga.get('publicLink') else ', public link on' if ga.get('publicLinkEnabled') else ''))
    out = os.path.join(HERE, 'status.md')
    new = '\n'.join(lines) + '\n'
    same = lambda t: [l for l in t.splitlines() if not l.startswith('Updated ')]
    old = open(out).read() if os.path.exists(out) else ''
    if same(old) != same(new):   # rewrite only when something changed, so the 6-hourly check doesn't commit noise
        open(out, 'w').write(new)
    log(new)


def pending():
    """The 6-hourly run: an App Store step that waited for another version to get through review and release.
    Acts only while this version doesn't exist yet or is still being prepared, so it never resubmits a rejection."""
    cfg = load_config('release')
    store = cfg.get('app_store')
    if not store: return
    app_id = get_app()['id']; version = cfg['version']
    v = next((x for x in versions(app_id)['data'] if x['attributes']['versionString'] == version), None)
    if v and vstate(v) != 'PREPARE_FOR_SUBMISSION': return
    if other_version(app_id, version, BUSY): return
    rejected = other_version(app_id, version, REJECTED)
    if rejected:
        log(f"App Store: version {rejected['attributes']['versionString']} was rejected; read App Review's message in "
            f'App Store Connect before {version} goes ahead (then change "note" in ios/release.json to run it)')
        return
    log(f'App Store: the way is clear for {version}')
    app_store(app_id, wait_for_build(app_id, version, None), {'version': version, **store})


def release(build_number):
    cfg = load_config('release')
    a = get_app(); app_id = a['id']
    log(f"Release: {json.dumps(cfg)}")
    if cfg.get('release_now'):
        release_now(app_id, cfg['version'])
    if cfg.get('testflight') or cfg.get('app_store'):
        build = wait_for_build(app_id, cfg['version'], build_number)
        if cfg.get('testflight'): testflight(app_id, build, cfg['testflight'])
        if cfg.get('app_store'): app_store(app_id, build, {'version': cfg['version'], **cfg['app_store']})


def beta(build_number):
    """A TestFlight-only build from ios/beta.json (a version ahead of the one release.json is taking to the App Store):
    gives it to its groups and never touches the App Store, so a queued App Store step in release.json is unaffected."""
    cfg = load_config('beta')
    a = get_app(); app_id = a['id']
    log(f"Beta: {json.dumps(cfg)}")
    testflight(app_id, wait_for_build(app_id, cfg['version'], build_number), cfg['testflight'])


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['status']:
        status()
    elif args[:1] == ['pending']:
        pending()
    elif args[:1] == ['beta']:
        n = args[args.index('--build-number') + 1] if '--build-number' in args else None
        beta(n or None)
    elif args[:1] == ['release']:
        n = args[args.index('--build-number') + 1] if '--build-number' in args else None
        release(n or None)
    else:
        sys.exit(__doc__)
