// Starts the built app on a real Windows and drives it with the real mouse: node windows/scripts/smoke.cjs <app.exe>
const { spawn, execFileSync } = require('child_process'), assert = require('node:assert/strict'), readline = require('readline');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), pictures = [], notes = [], troubles = [];
const say = (t) => { notes.push(t); console.log(t); };
const until = async (what, f, ms = 30000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { const v = await f(); if (v) return v; } throw new Error('Waited in vain for: ' + what); };

const HAND = `
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace W -Name U -MemberDefinition '
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, int d, UIntPtr e);
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
[DllImport("user32.dll")] public static extern IntPtr LoadCursor(IntPtr h, IntPtr id);
[DllImport("user32.dll")] public static extern bool DrawIconEx(IntPtr dc, int x, int y, IntPtr i, int w, int h, uint s, IntPtr b, uint f);'
[void][W.U]::SetProcessDPIAware(); $z = [UIntPtr]::Zero
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $a = $line -split ' '; $r = 'ok'
  try { switch ($a[0]) {
    'move' { $r = [W.U]::SetCursorPos([int]$a[1], [int]$a[2]) }
    'mouse' { [W.U]::mouse_event([uint32]$a[1], 0, 0, [int]$a[2], $z) }
    'keys' { $k = $a[1..($a.Count - 1)]; foreach ($c in $k) { [W.U]::keybd_event([byte]$c, 0, 0, $z) }; Start-Sleep -Milliseconds 80; [array]::Reverse($k); foreach ($c in $k) { [W.U]::keybd_event([byte]$c, 0, 2, $z) } }
    'who' { $r = (Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'cat-cursor|webview' } | ForEach-Object { "$($_.ProcessId)<$($_.ParentProcessId) $($_.Name) $($_.CommandLine)" }) -join ' ;; '; $r += ' PORTS ' + ((Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -gt 9000 -and $_.LocalPort -lt 10000 } | ForEach-Object { "$($_.LocalPort)" }) -join ' ') + ' KEYS ' + ((Get-ChildItem 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.GetValue('name')) $($_.GetValue('pv'))" }) -join ', ') }
    'tray' { $h = [W.U]::FindWindow('tray_icon_app', $null); $r = "$h"; foreach ($m in 0x201, 0x202) { [void][W.U]::PostMessage($h, 6002, [IntPtr]::Zero, [IntPtr]$m) } }
    'arrow' { $b = New-Object Drawing.Bitmap 48, 48; $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [void][W.U]::DrawIconEx($dc, 0, 0, [W.U]::LoadCursor([IntPtr]::Zero, [IntPtr]32512), 0, 0, 0, [IntPtr]::Zero, 3); $g.ReleaseHdc($dc); $s = New-Object IO.MemoryStream; $b.Save($s, [Drawing.Imaging.ImageFormat]::Png); $r = [Convert]::ToBase64String($s.ToArray()) }
    'screen' { $v = [Windows.Forms.SystemInformation]::VirtualScreen; $b = New-Object Drawing.Bitmap $v.Width, $v.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($v.X, $v.Y, 0, 0, $v.Size); $s = New-Object IO.MemoryStream; $b.Save($s, [Drawing.Imaging.ImageFormat]::Jpeg); $r = [Convert]::ToBase64String($s.ToArray()) }
  } } catch { $r = "! $_" }
  [Console]::Out.WriteLine('=' + ($r -replace "[\\r\\n]", ' '))
}`;
const hand = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(HAND, 'utf16le').toString('base64')], { stdio: ['pipe', 'pipe', 'inherit'] }), waiting = [];
readline.createInterface({ input: hand.stdout }).on('line', (l) => { if (l[0] === '=') waiting.shift()(l.slice(1)); });
const act = (line) => new Promise((r, no) => { waiting.push((v) => (v.startsWith('! ') ? no(new Error(line + ': ' + v)) : r(v))); hand.stdin.write(line + '\n'); });

/** One page of the app, over the debugging port of WebView2. */
let gone = null;
async function page(name) {
  let all = 'no answer'; // the first page is served without its name
  const target = await until(name, async () => { const l = await fetch('http://127.0.0.1:9222/json').then((r) => r.json()).catch(() => null); if (l) all = l.map((t) => t.type + ' ' + t.url).join(', '); return l && l.find((t) => t.type === 'page' && (name === 'index.html' ? /localhost\/(index\.html)?$/ : new RegExp(name)).test(t.url)); }, 60000).catch((e) => { throw new Error(e.message + ' among ' + all + ', the app: ' + gone); });
  const socket = new WebSocket(target.webSocketDebuggerUrl), open = {}; let n = 0; await new Promise((r, no) => { socket.onopen = r; socket.onerror = no; });
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data); if (m.id) return open[m.id](m);
    if (m.method === 'Runtime.exceptionThrown') troubles.push(name + ': ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') troubles.push(name + ': ' + m.params.args.map((a) => a.description || a.value).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') troubles.push(name + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  const send = (method, params = {}) => new Promise((r) => { open[++n] = r; socket.send(JSON.stringify({ id: n, method, params })); });
  await send('Runtime.enable'); await send('Log.enable');
  return {
    run: async (expression) => { const { result } = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value; },
    shot: async (title) => { const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 55 }); if (result) pictures.push([title, result.data]); },
  };
}

(async () => {
  const before = await act('arrow'); let main, failed = 0;
  // Only on a machine of GitHub, which is thrown away afterwards: an app that runs as administrator is not told by the environment.
  const args = '--remote-debugging-port=9222 --disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding';
  if (process.env.GITHUB_ACTIONS) for (const root of ['HKLM', 'HKCU']) execFileSync('reg', ['add', root + '\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', 'cat-cursor.exe', '/t', 'REG_SZ', '/d', args, '/f'], { stdio: 'ignore' });
  const app = spawn(process.argv[2], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: args }, stdio: 'inherit' });
  app.on('exit', (code) => { gone = code ?? 'killed'; });
  const shot = async (n) => pictures.push([n, await act('screen')]);
  const check = async (what, f) => { if (failed && !main) return; try { const more = await f(); say('ok ' + what + (more ? ': ' + more : '')); } catch (e) { failed++; say('NOT ' + what + ': ' + (e.stack || e).split('\n').slice(0, 3).join(' ')); await shot('failed' + failed).catch(() => {}); } };
  const cat = "const c = document.getElementById('cat'); return [c.style.visibility, c.style.transform].join(' ');", arrow = (is) => until(is ? 'the new arrow' : 'the old arrow', async () => (await act('arrow') !== before) === is, 20000);

  await check('the page comes up', async () => { const m = await page('index.html'); await until('the animal', () => m.run('return Boolean(globalThis.CatShared && CatShared.data)')); main = m; await sleep(1500); return main.run("return JSON.stringify(await __TAURI__.core.invoke('sample', { grab: false }))"); });
  await check('it follows the pointer', async () => { await act('move 300 300'); await sleep(900); const one = await main.run(cat); await act('move 600 400'); await sleep(1500); const two = await main.run(cat); await shot('follow'); assert.match(one, /visible/); assert.notEqual(one, two); return two; });
  await check('clicks and the wheel', async () => { await act('mouse 2 0'); await sleep(60); await act('mouse 4 0'); await act('mouse 2048 -240'); await sleep(400); });
  await check('Ctrl+Alt+Shift+C hides and shows it', async () => { await act('keys 17 18 16 67'); await sleep(700); const gone = await main.run(cat); await act('keys 17 18 16 67'); await sleep(700); assert.match(gone, /hidden/); assert.match(await main.run(cat), /visible/); });

  const pets = () => main.run('return CatScene.pets.map((p) => ({ who: p.which, held: Boolean(p.frame && p.frame.held), state: p.frame && p.frame.state, x: p.frame && (p.frame.x + p.frame.body[2]) * devicePixelRatio, y: p.frame && (p.frame.y + p.frame.body[3]) * devicePixelRatio }))');
  await check('three roam', async () => { await main.run("CatShared.change({ manner: 'roam', animal: 'siamese', company: ['corgi', 'tiger'], furniture: ['tower', 'bowls'], size: 100 })"); await act('move 5 5'); await sleep(6000); await shot('roam'); const all = await pets(); assert.equal(all.filter((p) => p.state).length, 3, JSON.stringify(all)); return JSON.stringify(all); });
  await check('the real mouse picks one up', async () => {
    let held = false; for (let k = 0; k < 25 && !held; k++) {
      const p = (await pets())[0]; await act(`move ${Math.round(p.x)} ${Math.round(p.y)}`); await sleep(70); await act('mouse 2 0');
      for (let i = 1; i < 12; i++) { await act(`move ${Math.round(p.x + (p.x > 500 ? -i : i) * 14)} ${Math.round(p.y - i * 3)}`); await sleep(30); }
      held = (await pets()).some((q) => q.held); if (held) await shot('held'); await act('mouse 4 0'); await sleep(300);
    } assert(held, 'never'); await act('move 5 5');
  });

  await check('only along the taskbar', async () => {
    await main.run("CatShared.change({ shelf: true, furniture: ['tower', 'bowls', 'ball'] })"); await act('move 5 5'); await sleep(6000); await shot('taskbar'); const at = await main.run("return { pets: CatScene.pets.map((p) => p.frame.front), things: [...CatScene.standing.values()].map((q) => q.foot.y), high: innerHeight }"); await main.run('CatShared.change({ shelf: false })');
    assert([...at.pets, ...at.things].every((y) => y > at.high - 200), JSON.stringify(at)); return JSON.stringify(at);
  });

  await check('the arrow of Windows is replaced and comes back', async () => { await main.run("CatShared.change({ replace: true, pack: 'kitty' })"); await arrow(true); pictures.push(['arrow', await act('arrow')]); await main.run("CatShared.change({ replace: false })"); await arrow(false); });
  await check('opening at login', async () => {
    const entry = () => { try { return execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'Cat Cursor'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } }, login = (on) => main.run(`return __TAURI__.core.invoke('login', { on: ${on} })`);
    assert.equal(await login(true), true); const on = entry(); assert(on); assert.equal(await login(false), false); assert(!entry()); return on;
  });
  await check('the studio opens and its changes arrive', async () => { await main.run("await __TAURI__.core.invoke('studio')"); const studio = await page('studio.html'); await until('the studio', () => studio.run("return Boolean(globalThis.catStudio && document.querySelector('.choice'))")); await sleep(5000); await studio.shot('studio'); await studio.run('CatShared.change({ size: 60 })'); await sleep(500); assert.equal(await main.run('return CatShared.settings.size'), 60); });
  await check('the menu opens and its changes arrive', async () => {
    const tray = await act('tray'), menu = await page('menu.html').catch((e) => { throw new Error('tray ' + tray + ' ' + e.message); }); await sleep(4000); await menu.shot('menu'); await shot('all'); const size = await menu.run('return JSON.stringify([innerWidth, innerHeight, document.visibilityState, devicePixelRatio])');
    assert(await menu.run("return document.querySelector('footer').getBoundingClientRect().bottom <= innerHeight"), 'the buttons at the bottom are cut off');
    await menu.run("CatShared.change({ manner: 'follow' })"); await sleep(500); assert.equal(await main.run('return CatShared.settings.manner'), 'follow'); return size;
  });
  await check('it quits and gives the arrow back', async () => { await main.run("CatShared.change({ replace: true, pack: 'kitty' })"); await arrow(true); main.run("__TAURI__.core.invoke('quit')").catch(() => {}); await until('the end', () => gone !== null, 10000); assert.equal(gone, 0); await arrow(false); });
  await check('no errors in the pages', async () => assert.deepEqual(troubles.slice(0, 12), []));
  if (failed) { process.exitCode = 1; if (gone === null) say('who: ' + (await act('who')).slice(0, 5000)); }
  if (gone === null) app.kill();
  if (process.env.GITHUB_ACTIONS) { const one = (t) => t.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A'); console.log(`::${process.exitCode ? 'error' : 'notice'} title=smoke::` + one(notes.join('\n'))); }
  if (process.env.SMOKE_PICTURES) { const fs = require('fs'); fs.mkdirSync(process.env.SMOKE_PICTURES, { recursive: true }); for (const [n, b] of pictures) fs.writeFileSync(process.env.SMOKE_PICTURES + '/' + n + (b.startsWith('iVBOR') ? '.png' : '.jpg'), Buffer.from(b, 'base64')); }
  hand.stdin.end(); process.exit();
})();
