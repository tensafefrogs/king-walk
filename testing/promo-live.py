#!/usr/bin/env python3
"""upload_listing.py while the listing is locked (the app on sale, no new version yet): it sets the promotional text, the
one part Apple lets change on the version on sale, in each language that version has, and touches nothing else. Before
15 December 2026 a locked listing uploaded nothing, so new promotional text waited for the next version. Prints ok, or
what went wrong. testing/parity.js runs it."""
import contextlib, io, json, os, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ios', 'store')
sys.path.insert(0, HERE)
os.environ.setdefault('BUNDLE_ID', 'app.example')
import upload_listing as u

listing = json.load(open(os.path.join(HERE, 'listing.json')))
de = json.load(open(os.path.join(HERE, 'l10n', 'de-DE.json')))['listing']['promotional_text']
patched = []
pages = {
    '/v1/apps/A/appInfos': [{'id': 'I', 'attributes': {'appStoreState': 'READY_FOR_SALE'}}],
    '/v1/apps/A/appStoreVersions?filter[appStoreState]=READY_FOR_SALE': [{'id': 'V', 'attributes': {'versionString': '1.0.6'}}],
    '/v1/appStoreVersions/V/appStoreVersionLocalizations?limit=200': [
        {'id': 'en', 'attributes': {'locale': 'en-US', 'promotionalText': 'old'}},
        {'id': 'de', 'attributes': {'locale': 'de-DE', 'promotionalText': 'alt'}},
        {'id': 'fr', 'attributes': {'locale': 'fr-FR', 'promotionalText': json.load(open(os.path.join(HERE, 'l10n', 'fr-FR.json')))['listing']['promotional_text']}}],
}
u.all_pages = lambda path: {'data': pages[path]}
u.get_app = lambda: {'id': 'A', 'attributes': {'name': 'King Walk'}}
u.patch = lambda kind, id, attrs=None, **kw: patched.append((kind, id, attrs, kw))
u.request = u.call = lambda *a, **k: patched.append(('request', a))
sys.argv = ['upload_listing.py']
with contextlib.redirect_stdout(io.StringIO()): u.main()
bad = []
want = [('appStoreVersionLocalizations', 'en', {'promotionalText': listing['version']['promotional_text']}, {}),
        ('appStoreVersionLocalizations', 'de', {'promotionalText': de}, {})]
if patched != want: bad.append(f'locked listing: expected only the promotional text in English and German (French already set), got {patched}')
print('ok' if not bad else '\n'.join(bad))
