#!/usr/bin/env python3
"""The website's page in each language, for search engines and for links people share: kingwalk.app/de/, /hi/, /pt-PT/.

Search engines crawl in English, and the game picks its language in the browser, so without these they only see the
English game. Each page is the built index.html with:
  - its language fixed (<meta name="kw-lang">: the loader in index.html reads it) and <html lang dir> set
  - a title and description in that language, written for the website: a search phrase and "free in your browser" from
    scripts/web-words.json, and the first sentence of its App Store listing (ios/store/l10n; not the promotional
    text, which sells the paid app). Link previews get the same description and the listing's name
  - the game's files reached from one folder down (<meta name="kw-root" content="../">, and its links and fonts)
  - hreflang links to every language's page (and x-default to the main page), on every page including the main one,
    and a canonical link to itself
Every page, the main one included, also gets a short section under the game (about(), below): what King Walk is, in
plain HTML, the way to the app, and links to every language's page. The game itself is drawn by scripts, so for
crawlers that don't run them (most AI assistants' among them) this is all there is to read, and the links are how one
language's page leads to the others. index.html styles it and hides it where it doesn't fit; the apps never have it.
The sitemap gets every page, with the same hreflang links.

usage: python3 scripts/langpages.py <built site folder> [<site URL>]
  The website build (.github/workflows/pages.yml) runs it on _site after the main page is ready. Without a site URL
  (a copy of the game somewhere else) the pages are made without hreflang links and sitemap entries.
"""
import html as h, json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
L10N = os.path.join(ROOT, 'ios', 'store', 'l10n')
VARIANTS = ['es-ES', 'pt-PT', 'zh-Hant']
RTL = {'ar', 'he', 'ur'}
# the App Store listing whose name and promotional text each page uses
STORE = {'es': 'es-MX', 'fr': 'fr-FR', 'de': 'de-DE', 'pt': 'pt-BR', 'nl': 'nl-NL', 'zh': 'zh-Hans', 'ar': 'ar-SA', 'mr': 'mr-IN',
         'ur': 'ur-PK', 'bn': 'bn-BD', 'gu': 'gu-IN', 'pa': 'pa-IN', 'ta': 'ta-IN', 'te': 'te-IN', 'kn': 'kn-IN', 'ml': 'ml-IN',
         'or': 'or-IN', 'sl': 'sl-SI', 'nb': 'no'}
# Google takes a language, a script or an ISO country (es-419, Latin America, isn't one and was ignored): the base
# Spanish and Portuguese pages are for every speaker the regional ones (es-ES, pt-PT) don't name
HREFLANG = {'zh': 'zh-Hans'}


def listing(tag):
    loc = STORE.get(tag, tag)
    f = os.path.join(L10N, loc + '.json')
    if not os.path.exists(f): return None
    return json.load(open(f, encoding='utf-8'))['listing']


def table(tag):
    """a language's strings, lang/<tag>.js: English text -> translation"""
    f = os.path.join(ROOT, 'lang', tag + '.js')
    if not os.path.exists(f): return {}
    s = open(f, encoding='utf-8').read()
    return json.loads(s[s.index('{', s.index('] = ')):s.rindex('}') + 1])


# the listing's bullet points (the same 13 in every language) the section uses: what the website has too, and what
# only the app adds. Not the last one: it speaks of price and purchases, which differ on the website
WEB_POINTS, APP_POINTS, POINTS = [0, 1, 2, 3, 4, 7], [9, 10, 5], 13


def about(tag, words, l, names, store_url, up):
    """the section under the game, in this language"""
    t = {**table(tag.split('-')[0]), **table(tag)}
    points = [p.lstrip('• ').strip() for p in l['description'].split('\n') if p.startswith('•')]
    if len(points) != POINTS: sys.exit(f'langpages.py: {tag}: {len(points)} bullet points in the listing, not {POINTS}: check WEB_POINTS and APP_POINTS')
    ul = lambda which: '<ul>' + ''.join(f'<li>{h.escape(points[i])}</li>' for i in which) + '</ul>'
    name = t.get('King Walk for iPhone and iPad', 'King Walk for iPhone and iPad')
    app = (f'<div class="about-app"><h3>{h.escape(name)}</h3>{ul(APP_POINTS)}'
           f'<p><a id="aboutApp" href="{store_url}">App Store \u203a</a></p></div>') if store_url else ''
    here = ' aria-current="page"'
    links = ' '.join(f'<a href="{up if k == "en" else up + k + "/"}" hreflang="{HREFLANG.get(k, k)}" lang="{k}"{here if k == tag else ""}>{h.escape(n)}</a>'
                     for k, n in names)
    # the three reading pages are in English (scripts/learn.js), so only the English page points to them
    learn = ('<p>More: <a href="learn/">How King Walk trains you</a> · <a href="learn/mate-in-2/">Mate in 2 puzzles</a> · '
             '<a href="learn/chess-forks/">Chess fork puzzles</a></p>') if tag == 'en' else ''
    return (f'<footer class="about" id="about"><section id="aboutText" lang="{tag}"><h2>{h.escape(words[0])}</h2>'
            f'<p>{h.escape(first_sentence(l))} {h.escape(words[1])}</p>{ul(WEB_POINTS)}{learn}{app}</section>'
            f'<nav aria-label="{h.escape(t.get("Language", "Language"), quote=True)}">{links}</nav></footer>\n')


def first_sentence(l):
    return l['description'].split('\n')[0].strip()


def store_link(site_dir):
    """the App Store page, once the app is on sale (config.js, written by the website build)"""
    try:
        cfg = json.loads(re.search(r'KING_WALK_CONFIG = (\{.*\});', open(os.path.join(site_dir, 'config.js'), encoding='utf-8').read()).group(1))
        return 'https://apps.apple.com/app/id' + h.escape(cfg['appStoreId'], quote=True) if cfg.get('appLive') and cfg.get('appStoreId') else ''
    except (OSError, ValueError, AttributeError): return ''


def structured(page, tag, url, desc):
    """the page's structured data (added by pages.yml), about this language's page"""
    def one(m):
        d = json.loads(m.group(2)); d.update(url=url, description=desc, inLanguage=tag)
        return m.group(1) + json.dumps(d, ensure_ascii=False).replace('</', '<\\/') + m.group(3)
    return re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', one, page, count=1, flags=re.S)


def meta(page, attr, key, value):
    """set <meta {attr}="{key}" content="..."> in page"""
    pat = re.compile(r'(<meta ' + attr + r'="' + re.escape(key) + r'" content=")[^"]*(">)')
    return pat.sub(lambda m: m.group(1) + h.escape(value, quote=True) + m.group(2), page, count=1)


def one_folder_down(page):
    """the page's own file references, from one folder down: attributes and CSS url()s, not links within the page
    (#…), absolute or data URLs, nor the strings inside scripts that build HTML (they use KW_ROOT)"""
    page = re.sub(r'\b(src|href)="(?![a-z][a-z0-9+.-]*:|#|/|\.\./|\'|\$|")([^"]+)"', r'\1="../\2"', page)
    return re.sub(r'url\((?![a-z][a-z0-9+.-]*:|["\'#/]|\.\./)', 'url(../', page)


def main():
    site_dir = sys.argv[1]
    site = (sys.argv[2] if len(sys.argv) > 2 else '').strip()
    if site and not site.endswith('/'): site += '/'
    page = open(os.path.join(site_dir, 'index.html'), encoding='utf-8').read()
    langs = json.loads(re.search(r'var LANGS = (\[[^\]]+\])', page).group(1))
    tags = [t for t in langs if t != 'en'] + VARIANTS
    words = json.load(open(os.path.join(ROOT, 'scripts', 'web-words.json'), encoding='utf-8'))
    names = dict(re.findall(r'"?([a-zA-Z-]+)"?: "([^"]+)"', re.search(r'const LANG_NAMES = \{(.*?)\};', page, re.S).group(1)))
    names = [(t, names[t]) for t in ['en'] + sorted(tags, key=lambda t: names[t].casefold())]
    store_url = store_link(site_dir)
    under = lambda p, tag, l, up: p.replace('<noscript>', about(tag, words[tag], l, names, store_url, up) + '<noscript>', 1)
    title = lambda p, tag: re.sub(r'<title>[^<]*</title>', lambda m: '<title>' + h.escape(words[tag][0]) + ' | King Walk</title>', p, count=1)
    alternates = ''
    if site:
        alternates = ''.join(f'<link rel="alternate" hreflang="{HREFLANG.get(t, t)}" href="{site}{t}/">\n' for t in tags)
        alternates = f'<link rel="alternate" hreflang="en" href="{site}">\n' + alternates + f'<link rel="alternate" hreflang="x-default" href="{site}">\n'
    made = []
    for tag in tags:
        l = listing(tag)
        if not l: print('no store listing for', tag, '- page skipped'); continue
        p = one_folder_down(page)
        p = p.replace('<html lang="en">', f'<html lang="{tag}"' + (' dir="rtl"' if tag.split('-')[0] in RTL else '') + '>', 1)
        p = p.replace('<head>', f'<head>\n<meta name="kw-lang" content="{tag}">\n<meta name="kw-root" content="../">', 1)
        name, desc = l['name'], words[tag][1] + ' ' + first_sentence(l)
        p = under(title(p, tag), tag, l, '../')
        p = meta(p, 'name', 'description', desc)
        for a, k, v in (('property', 'og:title', name), ('property', 'og:description', desc), ('name', 'twitter:title', name), ('name', 'twitter:description', desc)):
            p = meta(p, a, k, v)
        if site:
            p = meta(p, 'property', 'og:url', f'{site}{tag}/')
            p = structured(p, tag, f'{site}{tag}/', desc)
            p = p.replace('</head>', f'<link rel="canonical" href="{site}{tag}/">\n' + alternates + '</head>', 1)
        os.makedirs(os.path.join(site_dir, tag), exist_ok=True)
        open(os.path.join(site_dir, tag, 'index.html'), 'w', encoding='utf-8').write(p)
        made.append(tag)
    root = under(title(page, 'en'), 'en', json.load(open(os.path.join(ROOT, 'ios', 'store', 'listing.json'), encoding='utf-8'))['version'], './')
    if site: root = root.replace('</head>', f'<link rel="canonical" href="{site}">\n' + alternates + '</head>', 1)
    open(os.path.join(site_dir, 'index.html'), 'w', encoding='utf-8').write(root)
    if site:
        sm = os.path.join(site_dir, 'sitemap.xml')
        if os.path.exists(sm):
            links = alternates.replace('<link rel="alternate"', '    <xhtml:link rel="alternate"').replace('">', '"/>')
            xml = open(sm, encoding='utf-8').read()
            xml = xml.replace('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
                              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">', 1)
            entry = lambda url: f'  <url>\n    <loc>{url}</loc>\n{links}  </url>\n'
            xml = xml.replace(f'  <url><loc>{site}</loc></url>\n', entry(site) + ''.join(entry(f'{site}{t}/') for t in made), 1)
            open(sm, 'w', encoding='utf-8').write(xml)
    print(f'language pages: {len(made)} ({", ".join(made)})' + ('' if site else '; no site URL, so no hreflang links or sitemap entries'))


if __name__ == '__main__':
    main()
