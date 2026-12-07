import os, re, json, glob, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)

def plural_ru(n, one, few, many):
    n10, n100 = n % 10, n % 100
    if n10 == 1 and n100 != 11: return one
    if 2 <= n10 <= 4 and not (12 <= n100 <= 14): return few
    return many

def count_kb(fn, key):
    html = open(fn, encoding='utf-8').read()
    m = re.search(r'<script[^>]*id="data"[^>]*>(.*?)</script>', html, re.S)
    return len(json.loads(m.group(1))[key]) if m else 0

t = open('template.html', encoding='utf-8').read()
head = t[:t.index('<script>')]
css = open('extra.css', encoding='utf-8').read() + '\n' + open('vmap.css', encoding='utf-8').read()
anchor = '  @media (max-width: 900px) {\n    .cwrap'
assert anchor in head, 'CSS anchor missing in template.html'
head = head.replace(anchor, css + '\n' + anchor, 1)
assert '__ICON__' in head, '__ICON__ missing in template.html'
head = head.replace('__ICON__', open(os.path.join(HERE, 'icon.txt'), encoding='utf-8').read())

n_brands = count_kb('kb-brands.html', 'brands')
n_stones = count_kb('kb-vstavki.html', 'stones')

js = '\n'.join(open(f, encoding='utf-8').read() for f in ('modules.js', 'news.js', 'linker.js', 'vmap.js', 'kbent.js'))
js = js.replace('__BRANDS_CARDS_TEXT__', f"{n_brands} {plural_ru(n_brands, 'карточка', 'карточки', 'карточек')}")
js = js.replace('__STONES_CARDS_TEXT__', f"{n_stones} {plural_ru(n_stones, 'карточка', 'карточки', 'карточек')}")
for f in sorted(glob.glob('courses/*.js')):
    js += '\n' + open(f, encoding='utf-8').read()
js += '\n' + open('engine.js', encoding='utf-8').read()
js = js.replace('__V1C__', hashlib.md5(open('1c.html', 'rb').read()).hexdigest()[:8])
js = js.replace('__VPACK__', hashlib.md5(open('packaging.html', 'rb').read()).hexdigest()[:8])
js = js.replace('__VANKI__', hashlib.md5(open('anki-brands.html', 'rb').read()).hexdigest()[:8])
js = js.replace('__VSBP__', hashlib.md5(open('sbp.html', 'rb').read()).hexdigest()[:8])
js = js.replace('__VSEC__', hashlib.md5(open('security.html', 'rb').read()).hexdigest()[:8])
js = js.replace('__VKS__', hashlib.md5(open('kbsearch.json', 'rb').read()).hexdigest()[:8])
open('index.html', 'w', encoding='utf-8').write(head + '<script src="config.js"></script>\n<script>\n' + js + '\n</script>\n</body>\n</html>\n')
open(os.path.join(HERE, '..', '.build-check.js'), 'w', encoding='utf-8').write(js)
