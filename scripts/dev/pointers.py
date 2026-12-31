#!/usr/bin/env python3
"""Packs the pointers of https://github.com/dttdrv/fletch into Resources/Pointers.

    git clone --depth 1 https://github.com/dttdrv/fletch /tmp/fletch
    scripts/dev/pointers.py /tmp/fletch

For each pack a file with its pointers and one with those that turn while something is loading, which take the most room by far. Both are
JSON, compressed the way NSData.decompressed(using:) reads. And an index with what the gallery shows, and NOTICES.txt with every licence.
"""
import base64, json, lzma, pathlib, re, shutil, subprocess, sys, zlib

# Only what may be passed on inside an app that is not under the GPL.
LICENSES = {'CC0-1.0', 'MIT', 'X11', 'CC-BY-3.0', 'CC-BY-4.0'}
WAITING = ['busy', 'wait']

fletch = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parents[2] / 'Resources/Pointers'
commit = subprocess.check_output(['git', '-C', str(fletch), 'rev-parse', 'HEAD'], text=True).strip()
shutil.rmtree(out, ignore_errors=True)
out.mkdir()


def picture(path):
    data = path.read_bytes()
    if path.suffix == '.svg':
        return re.sub(r'>\s+<', '><', data.decode()).strip()
    return 'base64:' + base64.b64encode(data).decode()


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


folders = {f.parent.name: f.parent for d in ('packs', 'community') for f in sorted((fletch / d).glob('*/pack.json'))}
# In the order of Fletch: by category, the packs that come with it, then the featured ones, then the others, both by name.
with_it, featured = ((fletch / f).read_text().split() for f in ('packs/ORDER', 'gallery/FEATURED'))


def place(name):
    pack = json.loads((folders[name] / 'pack.json').read_text())
    return (['playful', 'minimal', 'classic'].index(pack['category']), with_it.index(name) if name in with_it else len(with_it),
            name not in featured, pack['name'])


names = sorted(folders, key=place)
index, left_out, bodies = [], [], {}
for name in names:
    folder = folders[name]
    pack = json.loads((folder / 'pack.json').read_text())
    if pack['license'] not in LICENSES:
        left_out.append(name)
        continue
    entry = {k: pack[k] for k in ('id', 'name', 'category', 'author', 'license', 'source', 'color') if k in pack}
    index.append(entry)
    still, waiting = {}, {}
    for role, c in pack['cursors'].items():
        frames = [picture(folder / f) for f in c.get('frames') or [c['image']]]
        cursor = {'frames': frames, 'duration': c.get('frameDuration', 0), 'size': c['size'], 'hotspot': c['hotspot']}
        (waiting if role in WAITING else still)[role] = cursor
    # raw deflate opens fastest, for the gallery; xz finds how much the pictures of one turn have in common
    deflate = zlib.compressobj(9, zlib.DEFLATED, -15)
    (out / f'{name}.deflate').write_bytes(deflate.compress(packed({'shadow': pack.get('shadow'), 'cursors': still})) + deflate.flush())
    (out / f'{name}.xz').write_bytes(lzma.compress(packed(waiting), preset=9))
    notice = folder / 'LICENSE.txt'
    text = notice.read_text().strip() if notice.exists() else 'Drawn for Fletch. Given to the public domain under CC0 1.0.'
    bodies.setdefault(text, []).append(f"{pack['name']} by {pack['author']} ({pack['license']})")

(out / 'index.json').write_text(json.dumps(index, ensure_ascii=False, indent=1) + '\n')

# The same licence text is printed once, below the notes of the packs that it belongs to.
terms, notes = {}, []
for text, packs in bodies.items():
    m = re.search(r'^(Creative Commons Legal Code|Attribution 4\.0 International|\s*MIT License)\s*$', text, re.M)
    note, full = (text[:m.start()].strip(), text[m.start():].strip('\n')) if m else (text, '')
    label = f'Text {list(terms).index(full) + 1 if full in terms else len(terms) + 1}' if full else ''
    if full:
        terms.setdefault(full, label)
    notes.append('\n'.join(packs) + '\n' + '\n'.join('  ' + line for line in note.split('\n')) + (f'\n  Licence: {label} below.' if label else ''))
(out / 'NOTICES.txt').write_text(
    f'Pointer packs from Fletch, https://github.com/dttdrv/fletch, commit {commit}.\n'
    'Changed for Cat Cursor: the files of each pack are joined into two and compressed.\n\n'
    + '\n\n'.join(notes) + ''.join(f'\n\n\n===== {label} =====\n\n{text}' for text, label in terms.items()) + '\n')
print(len(index), 'packs;', len(left_out), 'left out because of their licence:', ' '.join(left_out))
subprocess.run([sys.executable, pathlib.Path(__file__).with_name('cats.py')], check=True)
