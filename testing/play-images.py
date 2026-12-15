#!/usr/bin/env python3
"""android/store/listing.py's upload_images against a pretend Google Play: pictures Play already has (same sha256, same
order) are left alone, and a kind with any change is cleared and uploaded again, in order. A full upload of every
language ran past the workflow's time limit (15 December 2026). Prints ok, or what went wrong. testing/parity.js runs it."""
import contextlib, hashlib, io, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'store'))
import listing

d = tempfile.mkdtemp(); files = []
for n in range(3):
    f = os.path.join(d, f'android-{n}.png'); open(f, 'wb').write(b'png %d' % n); files.append(f)
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()


class R:
    def __init__(self, body=None): self.status_code, self.body = 200, body or {}
    content = b'x'
    def json(self): return self.body


class Play:
    def __init__(self, have): self.have, self.calls = have, []
    def get(self, url): self.calls.append(('GET', url)); return R({'images': [{'sha256': h} for h in self.have.get(url.rsplit('/listings/', 1)[1], [])]})
    def delete(self, url): self.calls.append(('DELETE', url)); return R()
    def post(self, url, **kw): self.calls.append(('POST', url, kw['data'].name)); return R()


ok = lambda r, what, fatal=True: r.json()
bad = []
images = {'en-US': {'phoneScreenshots': files}, 'de-DE': {'phoneScreenshots': files}}
play = Play({'en-US/phoneScreenshots': [sha(f) for f in files], 'de-DE/phoneScreenshots': [sha(f) for f in reversed(files)]})
with contextlib.redirect_stdout(io.StringIO()): sent, kept = listing.upload_images(play, 'API', 'UP', 'e1', images, ok)
changed = [c for c in play.calls if c[0] != 'GET']
if any('en-US' in c[1] for c in changed): bad.append(f'unchanged English pictures sent again: {changed}')
if [c[0] for c in changed] != ['DELETE', 'POST', 'POST', 'POST'] or [os.path.basename(c[2]) for c in changed[1:]] != ['android-0.png', 'android-1.png', 'android-2.png']:
    bad.append(f'German pictures in a different order: not cleared and sent in order {changed}')
if (sent, kept) != (3, 3): bad.append(f'counted {sent} sent, {kept} kept')
print('ok' if not bad else '\n'.join(bad))
