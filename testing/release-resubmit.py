#!/usr/bin/env python3
"""release.py's submit_for_review with a submission App Review turned down (UNRESOLVED_ISSUES): it says to resubmit in
App Store Connect and changes nothing, rather than retrying for 15 minutes and failing (1.0.6, 29 Nov 2026). With no
open submission it still makes one and submits it. Prints ok, or what went wrong. testing/parity.js runs it."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ios', 'store'))
os.environ.setdefault('BUNDLE_ID', 'app.example')
import release

calls, logs = [], []
release.log = logs.append
release.request = lambda m, path, body=None: calls.append((m, path)) or {'data': {}}
release.all_pages = lambda path: {'data': [{'relationships': {'appStoreVersion': {'data': {'id': 'v1'}}}}]}
release.create = lambda kind, attrs, rels: calls.append(('POST', kind)) or {'id': 's2', 'attributes': {'state': 'READY_FOR_REVIEW'}}
v = {'id': 'v1', 'attributes': {'versionString': '1.0.6'}}
bad = []

release.open_submission = lambda app: {'id': 's1', 'attributes': {'state': 'UNRESOLVED_ISSUES'}}
release.submit_for_review('app', v)
if calls: bad.append(f'turned-down submission: changed {calls}')
if not any('Resubmit to App Review' in l for l in logs): bad.append(f'turned-down submission: no word to resubmit by hand {logs}')

calls.clear(); logs.clear()
release.open_submission = lambda app: None
release.submit_for_review('app', v)
if ('POST', 'reviewSubmissions') not in calls or not any(m == 'PATCH' for m, _ in calls): bad.append(f'no submission: not submitted {calls}')

print('ok' if not bad else '\n'.join(bad))
