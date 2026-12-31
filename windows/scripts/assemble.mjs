// Puts the page of the Windows app together in windows/dist: its own files plus the drawing code of the Mac app, unchanged.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const windows = join(dirname(fileURLToPath(import.meta.url)), '..'), root = join(windows, '..'), dist = join(windows, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(windows, 'ui'), dist, { recursive: true });
const engine = join(root, 'ThirdParty', 'CatCursor');
const sums = Object.fromEntries(readFileSync(join(engine, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/).map((l) => l.trim().split(/\s+\*?/).reverse()));
for (const f of ['pose', 'rig', 'clips', 'controller']) {
  const code = readFileSync(join(engine, f + '.js'));
  if (createHash('sha256').update(code).digest('hex') !== sums[f + '.js']) throw new Error(f + '.js is not the original');
  writeFileSync(join(dist, f + '.js'), code);
}
// in the order of overlay.html of the Mac app
const ours = ['critters', 'menagerie', 'companions', 'octopus', 'habits', 'wardrobe', 'vehicles', 'titanic', 'drive', 'trails', 'overlay', 'home', 'yard', 'lands', 'dens', 'postures', 'moves', 'kinmoves', 'instincts', 'playground', 'pairs', 'pastimes', 'haunts', 'shelf', 'roam'];
for (const f of ours) cpSync(join(root, 'Resources', f + '.js'), join(dist, f + '.js'));
const mac = [...readFileSync(join(root, 'Resources', 'overlay.html'), 'utf8').matchAll(/src="([^"]+)\.js"/g)].map((m) => m[1]);
if (mac.join() !== ['pose', 'rig', 'clips', 'controller', ...ours].join()) throw new Error('the Mac app loads other scripts: ' + mac);
const tags = mac.map((f) => '<script src="' + f + '.js"></script>').join('');
for (const f of readdirSync(dist).filter((f) => f.endsWith('.html'))) { const page = join(dist, f); writeFileSync(page, readFileSync(page, 'utf8').replace('<!--engine-->', () => tags)); }

// The pointers. Those that turn while something is busy are packed in a way no browser can open, so they are packed anew.
const from = join(root, 'Resources', 'Pointers'), to = join(dist, 'pointers');
mkdirSync(to);
for (const f of ['index.json', 'NOTICES.txt']) cpSync(join(from, f), join(to, f));
for (const f of readdirSync(from).filter((f) => f.endsWith('.deflate'))) cpSync(join(from, f), join(to, f));
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-c', `
import glob, lzma, os, sys, zlib
for f in glob.glob(os.path.join(sys.argv[1], '*.xz')):
    squeeze = zlib.compressobj(9, zlib.DEFLATED, -15)
    with open(f, 'rb') as a, open(os.path.join(sys.argv[2], os.path.basename(f)[:-3] + '-wait.deflate'), 'wb') as b:
        b.write(squeeze.compress(lzma.decompress(a.read())) + squeeze.flush())
`, from, to], { stdio: 'inherit' });

const known = join(dist, 'data', 'animals.json'), data = JSON.parse(readFileSync(known, 'utf8'));
writeFileSync(known, JSON.stringify({ ...data, version: readFileSync(join(root, 'VERSION'), 'utf8').trim() }));
console.log('windows/dist is ready');
