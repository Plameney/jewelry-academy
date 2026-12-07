import os, shutil, json, hashlib, glob, re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'portal')
DST = os.path.join(HERE, '..', 'docs')

if os.path.exists(DST):
  shutil.rmtree(DST)
os.makedirs(DST, exist_ok=True)

# Копируем только реально используемые в курсах и Anki иллюстрации (img/*.jpg) для ленивой загрузки
used_imgs = set()
for cf in glob.glob(os.path.join(SRC, 'courses', '*.js')):
  txt = open(cf, encoding='utf-8').read()
  used_imgs.update(re.findall(r"""['"]B:([^'"]+)['"]""", txt))
  for pre, body in re.findall(r"""GAL\(\s*['"]([a-z]+)['"]\s*,\s*(\[\[.*?\]\])""", txt, re.S):
    for n in re.findall(r'\[(\d+),', body):
      used_imgs.add(pre + n.zfill(3))
  for pre, n in re.findall(r"""IMG\(\s*['"]([a-z]+)['"]\s*,\s*(\d+)""", txt):
    used_imgs.add(pre + n.zfill(3))

anki_html_path = os.path.join(SRC, 'anki-brands.html')
if os.path.exists(anki_html_path):
  used_imgs.update(re.findall(r'img/(b_[^"\'\\]+)\.jpg', open(anki_html_path, encoding='utf-8').read()))

os.makedirs(os.path.join(DST, 'img'), exist_ok=True)
copied_imgs = 0
for key in sorted(used_imgs):
  src_img = os.path.join(SRC, 'img', key + '.jpg')
  if os.path.exists(src_img):
    shutil.copy2(src_img, os.path.join(DST, 'img', key + '.jpg'))
    copied_imgs += 1
print('img', copied_imgs, 'files')

if os.path.isdir(os.path.join(SRC, 'brand-photos')):
  shutil.copytree(os.path.join(SRC, 'brand-photos'), os.path.join(DST, 'brand-photos'))
if os.path.isdir(os.path.join(SRC, 'media')):
  shutil.copytree(os.path.join(SRC, 'media'), os.path.join(DST, 'media'))

open(os.path.join(DST, '.nojekyll'), 'w', encoding='utf-8').write('')
shutil.copy2(os.path.join(HERE, 'config.js'), os.path.join(DST, 'config.js'))
shutil.copy2(os.path.join(SRC, 'kbsearch.json'), os.path.join(DST, 'kbsearch.json'))
print('kbsearch.json', os.path.getsize(os.path.join(DST, 'kbsearch.json')) // 1024, 'KB')

html_files = [
  'index.html', 'kb-brands.html', 'kb-vstavki.html',
  'checklist.html', 'map.html', '1c.html',
  'packaging.html', 'sbp.html', 'security.html', 'anki-brands.html'
]
for doc_path in sorted(glob.glob(os.path.join(SRC, 'doc-1c-*.html'))):
  html_files.append(os.path.basename(doc_path))

for name in html_files:
  src_p = os.path.join(SRC, name)
  dst_p = os.path.join(DST, name)
  shutil.copy2(src_p, dst_p)
  print(name, os.path.getsize(dst_p) // 1024, 'KB')

# PWA: manifest, иконки и Service Worker
shutil.copy2(os.path.join(HERE, 'manifest.json'), os.path.join(DST, 'manifest.json'))
if os.path.isdir(os.path.join(HERE, 'icons')):
  shutil.copytree(os.path.join(HERE, 'icons'), os.path.join(DST, 'icons'))

core_urls = [
  './', 'index.html', 'kb-brands.html', 'kb-vstavki.html', 'kbsearch.json',
  'checklist.html', 'map.html', '1c.html', 'packaging.html', 'sbp.html',
  'security.html', 'anki-brands.html', 'config.js', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
]
for folder in ('brand-photos', 'media'):
  fpath = os.path.join(DST, folder)
  if os.path.isdir(fpath):
    for root, _, files in os.walk(fpath):
      for fn in sorted(files):
        if fn.startswith('.'):
          continue
        rel = os.path.relpath(os.path.join(root, fn), DST).replace(os.sep, '/')
        core_urls.append(rel)

img_urls = []
if os.path.isdir(os.path.join(DST, 'img')):
  for fn in sorted(os.listdir(os.path.join(DST, 'img'))):
    if not fn.startswith('.'):
      img_urls.append('img/' + fn)

doc_urls = sorted(os.path.basename(p) for p in glob.glob(os.path.join(DST, 'doc-1c-*.html')))

sw_tpl = open(os.path.join(HERE, 'sw.js'), encoding='utf-8').read()

h_ver = hashlib.sha256()
h_ver.update(sw_tpl.encode('utf-8'))
for rel in core_urls:
  p = os.path.join(DST, 'index.html' if rel == './' else rel)
  if os.path.isfile(p):
    h_ver.update(rel.encode('utf-8'))
    h_ver.update(str(os.path.getsize(p)).encode('utf-8'))
    if rel in ('index.html', 'kb-brands.html', 'kb-vstavki.html', 'sbp.html', 'security.html', 'anki-brands.html', 'kbsearch.json', 'config.js', 'manifest.json'):
      h_ver.update(open(p, 'rb').read())
ver = h_ver.hexdigest()[:10]

sw_out = (sw_tpl
  .replace('__VERSION__', ver)
  .replace('__CORE__', json.dumps(core_urls, ensure_ascii=False))
  .replace('__IMGS__', json.dumps(img_urls, ensure_ascii=False))
  .replace('__DOCS__', json.dumps(doc_urls, ensure_ascii=False)))
open(os.path.join(DST, 'sw.js'), 'w', encoding='utf-8').write(sw_out)
print('sw.js', ver, 'core:', len(core_urls), 'imgs:', len(img_urls), 'docs:', len(doc_urls))
