#!/usr/bin/env python3
"""Packs the pointers of https://github.com/dttdrv/fletch into Resources/Pointers.

    git clone --depth 1 https://github.com/dttdrv/fletch /tmp/fletch
    scripts/dev/pointers.py /tmp/fletch

One JSON file for each pack, an index with what the gallery shows, and NOTICES.txt with every licence.
"""
import base64, json, pathlib, re, shutil, subprocess, sys

# Only what may be passed on inside an app that is not under the GPL.
LICENSES = {'CC0-1.0', 'MIT', 'X11', 'CC-BY-3.0', 'CC-BY-4.0'}
ROLES = ['arrow', 'text', 'link', 'grab', 'grabbing', 'crosshair', 'not-allowed',
         'resize-x', 'resize-y', 'resize-nwse', 'resize-nesw']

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


folders = {f.parent.name: f.parent for d in ('packs', 'community') for f in sorted((fletch / d).glob('*/pack.json'))}
first = [n for f in ('gallery/FEATURED', 'packs/ORDER') for n in (fletch / f).read_text().split()]
names = [n for n in dict.fromkeys(first + sorted(folders)) if n in folders]
index, left_out, bodies = [], [], {}
for name in names:
    folder = folders[name]
    pack = json.loads((folder / 'pack.json').read_text())
    if pack['license'] not in LICENSES:
        left_out.append(name)
        continue
    entry = {k: pack[k] for k in ('id', 'name', 'category', 'author', 'license', 'source', 'color') if k in pack}
    index.append(entry)
    cursors = {}
    for role in ROLES:
        c = pack['cursors'].get(role)
        if c:
            frames = [picture(folder / f) for f in c.get('frames') or [c['image']]]
            cursors[role] = {'frames': frames, 'duration': c.get('frameDuration', 0), 'size': c['size'], 'hotspot': c['hotspot']}
    body = {'shadow': pack.get('shadow'), 'cursors': cursors}
    (out / f'{name}.json').write_text(json.dumps(body, ensure_ascii=False, separators=(',', ':')) + '\n')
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
    'Changed for Cat Cursor: some of the cursors of each pack are left out and the files are joined into one per pack.\n\n'
    + '\n\n'.join(notes) + ''.join(f'\n\n\n===== {label} =====\n\n{text}' for text, label in terms.items()) + '\n')
print(len(index), 'packs;', len(left_out), 'left out because of their licence:', ' '.join(left_out))
