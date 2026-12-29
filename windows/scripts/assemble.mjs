// Puts the page of the Windows app together in windows/dist: its own files plus the drawing code of the Mac app, unchanged.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
for (const f of ['critters', 'menagerie', 'companions', 'octopus', 'habits', 'wardrobe', 'vehicles', 'titanic', 'drive', 'trails', 'overlay']) cpSync(join(root, 'Resources', f + '.js'), join(dist, f + '.js'));
console.log('windows/dist is ready');
