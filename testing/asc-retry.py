#!/usr/bin/env python3
"""asc.request against a pretend App Store Connect: a read that Apple refuses once with 401 (as it now and then does with
a freshly signed token) is tried again and succeeds; a change (POST, PATCH) is sent once and its 401 raised. Prints ok, or
what went wrong. testing/parity.js runs it."""
import io, json, os, sys, urllib.error
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ios', 'store'))
os.environ.setdefault('BUNDLE_ID', 'app.example')
import asc

asc.token = lambda: 't'
asc.time.sleep = lambda s: None
sent = []
def fake(answers):
    def urlopen(req, timeout=None):
        sent.append(req.get_method()); code = answers.pop(0)
        if code != 200: raise urllib.error.HTTPError(req.full_url, code, 'no', {}, io.BytesIO(b'{"errors":[]}'))
        class R:
            def __enter__(self): return self
            def __exit__(self, *a): pass
            def read(self): return json.dumps({'data': 'ok'}).encode()
        return R()
    asc.urllib.request.urlopen = urlopen
bad = []
fake([401, 200])
try:
    if asc.request('GET', '/v1/apps') != {'data': 'ok'}: bad.append('GET after a 401: wrong answer')
except asc.ApiError as e: bad.append(f'GET gave up after one 401: {e.code}')
sent.clear(); fake([401, 200])
try: asc.request('PATCH', '/v1/x', {}); bad.append('PATCH after a 401 was sent again')
except asc.ApiError as e:
    if sent != ['PATCH']: bad.append(f'PATCH sent {sent}')
print('ok' if not bad else '\n'.join(bad))
