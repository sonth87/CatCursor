// What the animals do in a world with things and loose toys, without drawing them, as a diary and in per cent of the time:
// node scripts/dev/life.cjs marmalade,husky 5 3 "tower:300,480 rope:800,500" ; env TEMPER=playful,shy HOUR=18 COUNT=1 (only the totals)
process.env.PACK_SEED = process.argv[4] || '3'; process.env.PACK_MINUTES = '0'; const R = __dirname + '/../../Tests/WebKit/'; const { page, frame } = require(R + 'TestPack.cjs'); require(R + 'World.js');
const ids = process.argv[2].split(','), pack = ids.map((id, i) => page(id, i)), min = +process.argv[3] || 3, world = globalThis.World(1), L = 1e5, T = 1e5, LOOSE = ['ball', 'bone', 'disc', 'pearl', 'mousie', 'rope'], tempers = (process.env.TEMPER || '').split(',');
for (const q of (process.argv[5] || '').split(' ').filter(Boolean)) { const [n, xy] = q.split(':'), [x, y] = xy.split(',').map(Number); if (LOOSE.includes(n)) world.put(n, L + x, T + y); else world.stand[n] = [L + x, T + y]; }
const was = pack.map(() => ''), out = pack.map(() => []), sum = pack.map(() => ({})), time = {}; pack.forEach((p) => { p.S.hour = +process.env.HOUR || 18; });
for (let i = 0; i < min * 3600; i++) {
  try { frame(pack, { temper: (p) => tempers[p.number] || tempers[0] || '', more: world.more(), pointer: [760, 200] }); } catch (e) { pack.forEach((p, j) => console.log(ids[j], out[j].slice(-25).join(' · '))); console.log('FAILED at', (i / 60).toFixed(1), e.stack.slice(0, 1800)); process.exit(1); }
  for (const p of pack) { if (p.touch) world.hear(p.number, p.touch); p.touch = null; } world.tick(1 / 60);
  pack.forEach((p, j) => { const T = p.S.task, k = T ? T.name + (T.k && !T.flow && typeof T.k === 'string' ? '/' + T.k + (T.w ? '-' + T.w : '') : '') + (T.f ? ':' + T.f : '') : '-', n = T ? T.name : '-'; sum[j][n] = (sum[j][n] || 0) + 1 / 60; if (k !== was[j] && T) { out[j].push((i / 60).toFixed(0) + ' ' + k + (T.asleep ? ' z' : '')); was[j] = k; } });
}
pack.forEach((p, j) => { if (!process.env.COUNT) console.log('\n' + ids[j] + ': ' + out[j].join(' · ')); console.log('  % ' + ids[j] + ' ' + Object.entries(sum[j]).sort((a, b) => b[1] - a[1]).map(([n, v]) => n + ' ' + (v / min / 0.6).toFixed(1)).join(', ') + ' | energy ' + p.S.energy.toFixed(2)); });
