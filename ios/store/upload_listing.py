#!/usr/bin/env python3
"""Uploads the App Store listing in listing.json to App Store Connect: app name, subtitle, privacy URL,
category, age rating, the editable version's text and URLs, and the screenshots (replacing any already there).

usage: python3 ios/store/upload_listing.py [--no-screenshots]
       python3 ios/store/upload_listing.py --locale de-DE   only that language's screenshots, from screenshots/l10n/de-DE/
                                                            (made by screenshots.js --lang de-DE; the workflow does both)
Credentials, from the environment: ASC_KEY_ID, ASC_ISSUER_ID, and ASC_KEY_P8 (the .p8 file's contents)
or ASC_KEY_PATH (its path). Needs PyJWT with cryptography (pip install pyjwt cryptography).

While the app is in review, or live with no new version, App Store Connect locks the listing; the script then
uploads nothing and says so. Run it again (or re-run the workflow) once the version is editable.

Not covered by the API, so done in App Store Connect: App Privacy answers, App Review contact details, and
submitting for review. See listing.md.
"""
import hashlib, json, os, sys
from asc import ApiError, app as get_app, call, patch, request, upload_parts, all_pages, all_pages_or_raise

HERE = os.path.dirname(os.path.abspath(__file__))
REQUIRED = {'APP_IPHONE_67', 'APP_IPAD_PRO_3GEN_129'}


def main():
    listing = json.load(open(os.path.join(HERE, 'listing.json')))
    if '--locale' in sys.argv:
        return localized_screenshots(listing, sys.argv[sys.argv.index('--locale') + 1])
    app = get_app()
    print('App:', app['attributes']['name'], app['id'])

    # App information: the parts that apply to every version
    infos = all_pages(f"/v1/apps/{app['id']}/appInfos")['data']   # the one not yet live, if there are two
    info = next((i for i in infos if i['attributes'].get('appStoreState') != 'READY_FOR_SALE'), infos[0])
    state = info['attributes'].get('appStoreState') or info['attributes'].get('state')
    if state not in (None, 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'):
        # in review, waiting for release, or live with no new version: App Store Connect locks the listing until
        # the next version is created, so there's nothing to update now. Not an error; run again later.
        print(f'The listing is locked ({state}); nothing else uploaded. Run this again once the next version is created.')
        promotional_text_live(app['id'], listing)
        return
    loc = next(l for l in all_pages(f"/v1/appInfos/{info['id']}/appInfoLocalizations")['data'] if l['attributes']['locale'] == 'en-US')
    a = listing['app_info']
    patch('appInfoLocalizations', loc['id'], {'name': a['name'], 'subtitle': a['subtitle'], 'privacyPolicyUrl': a['privacy_policy_url']})
    rel = {'primaryCategory': {'data': {'type': 'appCategories', 'id': a['category']}}}
    for key, sub in zip(['primarySubcategoryOne', 'primarySubcategoryTwo'], a['subcategories']):
        rel[key] = {'data': {'type': 'appCategories', 'id': sub}}
    if a.get('secondary_category'):
        rel['secondaryCategory'] = {'data': {'type': 'appCategories', 'id': a['secondary_category']}}
    patch('appInfos', info['id'], relationships=rel)
    print('App information: name, subtitle, privacy URL, category')
    # Content rights (App Information): the puzzles are the Lichess database (public domain), so third-party content
    # the app has the rights to. App Store Connect won't take a submission until this is answered.
    if a.get('content_rights'):
        try:
            request('PATCH', f"/v1/apps/{app['id']}", {'data': {'type': 'apps', 'id': app['id'], 'attributes': {'contentRightsDeclaration': a['content_rights']}}})
            print('Content rights:', a['content_rights'])
        except ApiError as e:
            print('Content rights not set (App Store Connect → App Information → Content Rights):', e.code, e.body[:200])

    # Age rating: every question None (or No), except the ones listed in listing.json
    decl = call('GET', f"/v1/appInfos/{info['id']}/ageRatingDeclaration")['data']
    yes_no = {'advertising', 'gambling', 'lootBox', 'messagingAndChat', 'parentalControls', 'ageAssurance', 'unrestrictedWebAccess',
              'userGeneratedContent', 'healthOrWellnessTopics', 'socialMedia', 'socialMediaAgeRestricted',
              'datingAndRelationships', 'sharedLocation'}
    skip = {'kidsAgeBand', 'ageRatingOverride', 'ageRatingOverrideV2', 'koreaAgeRatingOverride', 'gracRatingClassificationNumber',
            'developerAgeRatingInfoUrl'}
    # Apple adds questions now and then: one it already answers with true/false is a yes/no question too
    yes_no |= {k for k, v in decl['attributes'].items() if isinstance(v, bool)}
    answers = {k: (False if k in yes_no else 'NONE') for k in decl['attributes'] if k not in skip}
    answers.update(listing['age_rating'])
    patch('ageRatingDeclarations', decl['id'], answers)
    print('Age rating: answered', len(answers), 'questions')

    # The version being prepared
    versions = all_pages(f"/v1/apps/{app['id']}/appStoreVersions?filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED")['data']
    if not versions:   # nothing to update until the next version is created in App Store Connect; not an error
        print('No version is being prepared, so the version text and screenshots were left as they are.')
        promotional_text_live(app['id'], listing)
        return
    ver = versions[0]
    v = listing['version']
    patch('appStoreVersions', ver['id'], {'copyright': v['copyright']})
    vloc = next(l for l in all_pages(f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations")['data'] if l['attributes']['locale'] == 'en-US')
    patch('appStoreVersionLocalizations', vloc['id'], {'description': v['description'], 'keywords': v['keywords'],
          'promotionalText': v['promotional_text'], 'supportUrl': v['support_url'], 'marketingUrl': v['marketing_url']})
    print('Version', ver['attributes']['versionString'] + ': description, keywords, promotional text, URLs, copyright')
    # App Review notes (App Review Information > Notes); the contact details there are set by hand
    detail_id = None
    if listing.get('review_notes'):
        try:
            detail = request('GET', f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail")['data']
            if detail:
                request('PATCH', f"/v1/appStoreReviewDetails/{detail['id']}",
                        {'data': {'type': 'appStoreReviewDetails', 'id': detail['id'], 'attributes': {'notes': listing['review_notes']}}})
                detail_id = detail['id']
            else:   # a new version has none yet
                detail_id = request('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails', 'attributes': {'notes': listing['review_notes']},
                        'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': ver['id']}}}}})['data']['id']
            print('App Review notes set')
        except ApiError as e:
            print('App Review notes not set:', e)
    if detail_id and listing.get('review_attachment'):
        review_attachment(detail_id, os.path.join(HERE, listing['review_attachment']))

    accessibility(app['id'], listing.get('accessibility'))
    localizations(info, ver, listing)

    if '--no-screenshots' in sys.argv:
        return
    upload_screenshots(vloc['id'], listing['screenshots'], HERE)


def localized_screenshots(listing, locale):
    """One language's screenshots, on that language's page of the version being prepared (localizations() makes the page)"""
    app = get_app()
    versions = all_pages(f"/v1/apps/{app['id']}/appStoreVersions?filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED")['data']
    if not versions:
        print('No version is being prepared, so the screenshots were left as they are.'); return
    loc = next((l for l in all_pages(f"/v1/appStoreVersions/{versions[0]['id']}/appStoreVersionLocalizations")['data'] if l['attributes']['locale'] == locale), None)
    if not loc:
        print(f'{locale}: no page for this language yet (the listing upload makes it); skipped'); return
    base = os.path.join(HERE, 'screenshots', 'l10n', locale)
    shots = {d: [os.path.join(base, os.path.basename(f)) for f in files] for d, files in listing['screenshots'].items()}
    shots = {d: files for d, files in shots.items() if all(os.path.exists(f) for f in files)}
    print(locale + ':', ', '.join(shots) or 'no screenshots found in ' + base)
    upload_screenshots(loc['id'], shots, HERE)


def review_attachment(detail_id, path):
    """App Review Information > Attachment: a video of the app in use (App Review asked Spark for one under guideline 2.1).
    Replaces whatever is attached (one uploaded by hand included) unless it is already this file."""
    blob = open(path, 'rb').read(); name = os.path.basename(path)
    try:
        have = all_pages(f"/v1/appStoreReviewDetails/{detail_id}/appStoreReviewAttachments")['data']
        if any(a['attributes'].get('fileName') == name and a['attributes'].get('fileSize') == len(blob) for a in have):
            print('App Review attachment: already', name); return
        for a in have:
            call('DELETE', f"/v1/appStoreReviewAttachments/{a['id']}")
            print('App Review attachment: removed', a['attributes'].get('fileName'))
        att = call('POST', '/v1/appStoreReviewAttachments', {'data': {'type': 'appStoreReviewAttachments', 'attributes': {'fileName': name, 'fileSize': len(blob)},
                   'relationships': {'appStoreReviewDetail': {'data': {'type': 'appStoreReviewDetails', 'id': detail_id}}}}})['data']
        upload_parts(blob, att['attributes']['uploadOperations'])
        patch('appStoreReviewAttachments', att['id'], {'uploaded': True, 'sourceFileChecksum': hashlib.md5(blob).hexdigest()})
        print('App Review attachment: uploaded', name, f"({len(blob) / 1e6:.1f} MB)")
    except ApiError as e:
        print('App Review attachment not set:', e)


def upload_screenshots(vloc_id, screenshots, base):
    """Replace each screenshot set on a version's language page with these files ({display type: [paths]})"""
    sets = {s['attributes']['screenshotDisplayType']: s for s in all_pages(f"/v1/appStoreVersionLocalizations/{vloc_id}/appScreenshotSets")['data']}
    for display, files in screenshots.items():
        try:
            if display in sets:
                for shot in all_pages(f"/v1/appScreenshotSets/{sets[display]['id']}/appScreenshots")['data']:
                    call('DELETE', f"/v1/appScreenshots/{shot['id']}")
                set_id = sets[display]['id']
            else:
                set_id = call('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': display},
                              'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': vloc_id}}}}})['data']['id']
            for f in files:
                blob = open(os.path.join(base, f), 'rb').read()
                shot = call('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots',
                            'attributes': {'fileName': os.path.basename(f), 'fileSize': len(blob)},
                            'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': set_id}}}}})['data']
                upload_parts(blob, shot['attributes']['uploadOperations'])
                patch('appScreenshots', shot['id'], {'uploaded': True, 'sourceFileChecksum': hashlib.md5(blob).hexdigest()})
            print('Screenshots:', display, len(files), 'uploaded')
        except Exception as e:
            # the iPhone and iPad sets are required; any others are skipped with a note rather than stopping the release
            if display in REQUIRED: raise
            print('Screenshots:', display, 'skipped:', e)


def localizations(info, ver, listing):
    """The listing in other languages, from l10n/<locale>.json: name and subtitle, and the version's text and URLs.
    Their screenshots are uploaded by localized_screenshots (--locale), after screenshots.js has made them."""
    import glob
    files = sorted(glob.glob(os.path.join(HERE, 'l10n', '*.json')))
    if not files: return
    v = listing['version']
    vs = lambda x: tuple(int(n) for n in x.split('.'))
    langs = []
    for f in files:
        t = json.load(open(f))
        # "from_version": a language the app's earlier builds don't have waits for the first version that does
        if t.get('from_version') and vs(ver['attributes']['versionString']) < vs(t['from_version']):
            print('Language:', t['locale'], 'waits for version', t['from_version']); continue
        langs.append(t)
    # the app's name and subtitle in each language. Adding a language here makes App Store Connect add an empty page
    # for it to the version being prepared too, so the version's pages are read only after this
    have_info = {l['attributes']['locale']: l for l in all_pages(f"/v1/appInfos/{info['id']}/appInfoLocalizations?limit=200")['data']}
    for t in langs:
        loc, l = t['locale'], t['listing']
        a = {'name': l['name'], 'subtitle': l['subtitle'], 'privacyPolicyUrl': listing['app_info']['privacy_policy_url']}
        try:
            if loc in have_info: patch('appInfoLocalizations', have_info[loc]['id'], a)
            else: request('POST', '/v1/appInfoLocalizations', {'data': {'type': 'appInfoLocalizations', 'attributes': dict(a, locale=loc),
                          'relationships': {'appInfo': {'data': {'type': 'appInfos', 'id': info['id']}}}}})
        except ApiError as e:
            print('Language', loc, 'name not set:', e.code, e.body[:300])
    # the version's page in each language: description, keywords, promotional text, URLs
    have_ver = {l['attributes']['locale']: l for l in all_pages(f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=200")['data']}
    for t in langs:
        loc, l = t['locale'], t['listing']
        a = {'description': l['description'], 'keywords': l['keywords'], 'promotionalText': l['promotional_text'],
             'supportUrl': v['support_url'], 'marketingUrl': v['marketing_url']}
        try:
            if loc in have_ver: patch('appStoreVersionLocalizations', have_ver[loc]['id'], a)
            else: request('POST', '/v1/appStoreVersionLocalizations', {'data': {'type': 'appStoreVersionLocalizations', 'attributes': dict(a, locale=loc),
                          'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': ver['id']}}}}})
            print('Language:', loc, l['name'])
        except ApiError as e:
            print('Language', loc, 'not set:', e.code, e.body[:300])



def promotional_text_live(app_id, listing):
    """The promotional text is the one part of the listing Apple lets change on the version that's on sale, without a
    new version: set it there in every language that version has. Returns how many languages changed."""
    import glob
    live = all_pages(f"/v1/apps/{app_id}/appStoreVersions?filter[appStoreState]=READY_FOR_SALE")['data']
    if not live: return 0
    text = {'en-US': listing['version']['promotional_text']}
    for f in sorted(glob.glob(os.path.join(HERE, 'l10n', '*.json'))):
        t = json.load(open(f)); text[t['locale']] = t['listing'].get('promotional_text') or text['en-US']
    changed = 0
    for l in all_pages(f"/v1/appStoreVersions/{live[0]['id']}/appStoreVersionLocalizations?limit=200")['data']:
        loc = l['attributes']['locale']
        if loc not in text or l['attributes'].get('promotionalText') == text[loc]: continue
        try: patch('appStoreVersionLocalizations', l['id'], {'promotionalText': text[loc]}); changed += 1
        except ApiError as e: print('Promotional text', loc, 'not set:', e.code, e.body[:200])
    print(f"Promotional text on {live[0]['attributes']['versionString']} (on sale): {changed} languages changed")
    return changed

def accessibility(app_id, cfg):
    """Accessibility Nutrition Labels: one declaration per device family, created or updated, published if asked.
    A newer part of the API: a failure is reported without stopping the listing."""
    if not cfg: return
    try:
        have = {d['attributes']['deviceFamily']: d for d in all_pages_or_raise(f'/v1/apps/{app_id}/accessibilityDeclarations')['data']}
        for fam in cfg['devices']:
            attrs = dict(cfg['supports'])
            if fam in have:
                d = have[fam]
                request('PATCH', f"/v1/accessibilityDeclarations/{d['id']}", {'data': {'type': 'accessibilityDeclarations', 'id': d['id'],
                        'attributes': dict(attrs, publish=bool(cfg.get('publish')))}})
            else:
                d = request('POST', '/v1/accessibilityDeclarations', {'data': {'type': 'accessibilityDeclarations',
                            'attributes': dict(attrs, deviceFamily=fam), 'relationships': {'app': {'data': {'type': 'apps', 'id': app_id}}}}})['data']
                if cfg.get('publish'):
                    request('PATCH', f"/v1/accessibilityDeclarations/{d['id']}", {'data': {'type': 'accessibilityDeclarations', 'id': d['id'], 'attributes': {'publish': True}}})
            print('Accessibility:', fam, 'published' if cfg.get('publish') else 'saved as a draft')
    except ApiError as e:
        print('Accessibility labels not set (set them in App Store Connect → App Accessibility):', e.code, e.body[:300])


if __name__ == '__main__':
    main()
