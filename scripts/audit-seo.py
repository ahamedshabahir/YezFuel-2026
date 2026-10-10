"""Audit the generated site after npm run build: python3 scripts/audit-seo.py."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote
import json
import xml.etree.ElementTree as ET

ROOT = Path('dist')
PUBLIC = ['/']
PRIVATE = ['/404', '/style-guide', '/example-components']

class Page(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.tags, self.ids, self.headings, self.schemas, self.title = [], [], [], [], ''
        self.capture = None
        self.feed(file.read_text())
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if attrs.get('id'): self.ids.append(attrs['id'])
        if tag in ['h1','h2','h3','h4','h5','h6']: self.headings.append(int(tag[1]))
        if tag == 'title': self.capture = 'title'
        if tag == 'script' and attrs.get('type') == 'application/ld+json':
            self.capture = 'schema'
            self.schemas.append('')
    def handle_endtag(self, tag):
        if tag in ['title', 'script']: self.capture = None
    def handle_data(self, data):
        if self.capture == 'title': self.title += data
        if self.capture == 'schema': self.schemas[-1] += data
    def meta(self, key):
        return [a.get('content','') for t,a in self.tags if t == 'meta' and (a.get('name') == key or a.get('property') == key)]

def file_for(path):
    path = unquote(path).lstrip('/')
    if Path(path).suffix: return ROOT / path
    return ROOT / path / 'index.html'

pages = {route: Page(file_for(route)) for route in PUBLIC}
titles, descriptions, report = set(), set(), []
for route,p in pages.items():
    def check(condition, message):
        assert condition, f'{route}: {message}'
    check(p.title and p.title not in titles, 'missing or repeated title')
    titles.add(p.title)
    description = p.meta('description')
    check(len(description) == 1 and description[0] and description[0] not in descriptions, 'missing or repeated description')
    descriptions.add(description[0])
    check(p.headings.count(1) == 1, 'expected one H1')
    previous = 0
    for level in p.headings:
        check(level <= previous + 1, f'heading skips H{previous} to H{level}')
        previous = level
    check(len(p.ids) == len(set(p.ids)), 'duplicate element IDs')
    check(sum(t == 'main' for t,a in p.tags) == 1, 'expected one main landmark')
    check(any(t == 'html' and a.get('lang') == 'en' for t,a in p.tags), 'missing language')
    canonical = [a['href'] for t,a in p.tags if t == 'link' and a.get('rel') == 'canonical']
    check(len(canonical) == 1 and urlparse(canonical[0]).path == route, 'incorrect canonical')
    origin = urlparse(canonical[0]).netloc
    check(urlparse(canonical[0]).scheme == 'https', 'canonical must use HTTPS')
    check(p.meta('og:url') == canonical, 'social URL differs from canonical')
    check('noindex' not in str(p.meta('robots')), 'public page is noindex')
    for key in ['og:title','og:description','og:image','og:image:alt','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt']:
        check(len(p.meta(key)) == 1 and p.meta(key)[0], f'missing {key}')
    check(file_for(urlparse(p.meta('og:image')[0]).path).exists(), 'missing social image')
    check(len(p.schemas) == 1, 'missing or duplicate schema graph')
    graph = json.loads(p.schemas[0])['@graph']
    types = [node['@type'] for node in graph]
    check(all(t in types for t in ['Organization','WebSite']), 'missing organization/website schema')
    if route != '/': check('BreadcrumbList' in types, 'missing breadcrumbs schema')
    if route.count('/') == 3: check('Service' in types, 'missing service schema')
    check(len({n['@id'] for n in graph}) == len(graph), 'duplicate schema IDs')
    for tag,attrs in p.tags:
        if tag == 'img':
            check('alt' in attrs, 'image missing alt attribute')
            src = attrs.get('src','')
            if src.startswith('/'): check(file_for(src).exists(), f'missing image {src}')
        for key in ['aria-labelledby','aria-describedby']:
            for ref in attrs.get(key,'').split(): check(ref in p.ids, f'broken {key}: {ref}')
        if tag == 'a':
            href = attrs.get('href','')
            parsed = urlparse(href)
            if parsed.scheme not in ['', 'https', 'http'] or parsed.netloc not in ['',origin]: continue
            target = parsed.path or route
            check(file_for(target).exists(), f'broken internal link {href}')
            if parsed.fragment:
                other = pages.get(target) or Page(file_for(target))
                check(unquote(parsed.fragment) in other.ids, f'broken anchor {href}')
    report.append({'route':route,'title':p.title,'description':description[0],'schema':types,'images':sum(t=='img' for t,a in p.tags)})

ns = {'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
urls = []
for path in ROOT.glob('sitemap-*.xml'):
    tree=ET.parse(path)
    urls += [e.text for e in tree.findall('.//s:url/s:loc',ns)]
assert {urlparse(url).path for url in urls} == set(PUBLIC), 'sitemap does not match public routes'
assert 'Sitemap:' in (ROOT/'robots.txt').read_text(), 'robots missing sitemap'
for route in PRIVATE:
    file = ROOT/'404.html' if route == '/404' else file_for(route)
    assert 'noindex' in str(Page(file).meta('robots')), f'{route} not excluded from search'
for asset in ['favicon.svg','favicon.ico','favicon-32.png','apple-touch-icon.png','site.webmanifest']:
    assert (ROOT/asset).exists(), f'missing icon {asset}'
print(json.dumps(report,indent=2))
print(f'PASS: {len(pages)} public pages; metadata, schema, headings, alt attributes, links, ARIA references, icons, robots and sitemap.')
