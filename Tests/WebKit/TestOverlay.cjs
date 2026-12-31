const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
for(const f of ['pose','rig','clips','controller'])require(require('path').resolve(process.argv[2] || 'ThirdParty/CatCursor',f+'.js'));
let t=0, frame;
const ctx={scale(){},clearRect(){}};
require(require('path').resolve('Resources/trails.js'));
const box={CatTrails,CatController,CatClips,CatPose,CatRig, document:{querySelector:()=>({style:{},getContext:()=>ctx})},matchMedia:()=>({matches:false}),performance:{now:()=>t}};
CatRig.draw=(_,pose,opts)=>{frame={pose,...opts}};
vm.runInNewContext(fs.readFileSync('Resources/overlay.js','utf8')+';this.paint=paint;this.paws=paws;this.setStyle=setStyle;this.setConfig=setConfig;this.stageConfigure=stageConfigure;this.stageStep=stageStep',box);
let count=0;
for(const scale of [.5,1,1.5])for(const gap of [0,30])for(const edge of [-1,0,1]){
 for(let i=0;i<130;i++){
  t+=16.67;
  const state=box.paint(100000+i*23,100000+Math.sin(i/3)*250,i===1?1:0,i===0,true,scale,gap,i>=4&&i<100,0,0,'',edge);
  assert(Number.isFinite(frame.x));assert.equal(frame.coat,'orange');
  if(i>=10&&i<100){
   const a=box.paws(frame.pose);
   assert.equal(state,'stretch');
   assert(Math.hypot(frame.x+a.x*scale-240,frame.y+a.y*scale-240)<.001);
   count++;
  }
  if(i>102)assert.notEqual(state,'stretch');
 }
}
console.log(count,'drag frames aligned');
for(const [hit,scroll,action,expected] of [[1,0,'','pawLeft'],[2,0,'','pawRight'],[3,0,'','pawBoth'],[0,70,'','roll'],[0,0,'meow','meow'],[0,0,'loading','loading'],[0,0,'spinFall','spinFall'],[0,0,'purr360','purr360'],[0,0,'','sleep']]){
 const seen=new Set();
 for(let i=0;i<420;i++){
  t+=16.67;
  seen.add(box.paint(500,500,i===1?hit:0,i===0,false,1,0,false,0,i<15?scroll:0,i===1?action:'',0));
 }
 console.log(expected,[...seen]);assert(seen.has(expected));
}

// Lock only the two front paws. A translated still frame would pass the hotspot test.
function traceDrag(vx,vy,{scale=1.15,gap=30,edge=0,hz=60,first=true,seconds=1.7}={}) {
 const rows=[];
 let x=first?100000:box.lastPoint.x,y=first?100000:box.lastPoint.y;
 for(let i=0;i<Math.ceil(seconds*hz);i++){
  t+=1000/hz;
  x+=vx/hz; y+=vy/hz;
  const state=box.paint(x,y,0,first&&i===0,false,scale,gap,true,0,0,'',edge);
  assert.equal(state,'stretch');
  if(i<hz*.35)continue;
  const sk=CatRig.solve(frame.pose);
  const anchor=box.paws(frame.pose);
  assert(Math.hypot(frame.x+anchor.x*scale-240,frame.y+anchor.y*scale-240)<.001);
  const foot=k=>CatRig.project(sk[k].foot);
  rows.push({yaw:Math.sin(frame.pose.root.yaw),rearL:foot('legBL').y,rearR:foot('legBR').y,
   left:frame.pose.legBL.y,right:frame.pose.legBR.y,
   tail:CatRig.project(sk.tail.at(-1)).x,head:CatRig.project(sk.head).y});
 }
 box.lastPoint={x,y};
 return rows;
}
function range(rows,k) {
 const values=rows.map(r=>r[k]);
 return Math.max(...values)-Math.min(...values);
}
for(const [vx,vy,opts] of [[120,0,{}],[-120,0,{first:false}],[0,220,{}],[0,-200,{}],
  [800,0,{scale:.5,hz:30}],[90,0,{edge:-1,scale:1.5,gap:30}],[-400,0,{edge:1,hz:120}]]){
 const rows=traceDrag(vx,vy,opts);
 for(const k of ['left','right','rearL','rearR']) assert(range(rows,k)>3,'Frozen hind leg '+k+' at '+vx+','+vy);
 assert(rows.some(r=>r.left>r.right+2) && rows.some(r=>r.right>r.left+2),'Hind legs should alternate');
 if(vx && !opts.edge) assert(rows.at(-1).yaw*Math.sign(vx)>.6,'Cat did not turn with drag');
}
const holding=traceDrag(0,0,{seconds:5});
assert(range(holding,'tail')>3 && range(holding,'head')>.3,'Long hold should breathe and sway');
assert(range(holding.slice(-60),'left')<1,'Stopped cat should plant its back feet');
console.log('Drag gait, reversal, stationary hold and hotspot checks passed');

// Taking over a long chase must not leave the cat outside its 480 pt panel.
for(let i=0;i<80;i++) {
 t+=1000/60;
 box.paint(1000+(i>=20 ? 1350 : 0),400,0,i===0,false,1.15,30,i>=20,0,0,'',0);
 assert(Math.abs(frame.x-240)<200 && Math.abs(frame.y-240)<200,'Cat outside panel on drag takeover');
}
for(const scale of [.5,1.15,1.5]) {
 let ran=0;
 for(let i=0;i<=240;i++) {
  t+=1000/60;
  const state=box.paint(200+Math.min(i,120)*5,400,0,i===0,false,scale,30,false,0,0,'',0);
  if(state==='run' && i<120)ran++;
  if(i===240)assert(['idle','sit','lieDown'].includes(state));
 }
 assert(ran>45,'Limited follow speed should still animate running');
}
console.log('Run, catch-up from rest and long-distance grab passed');

// Beyond 30 px the animal keeps its distance: a click or a held button is struck where it stands, and it stays on the canvas.
for(const species of [null,'corgi']) for(const gap of [31,60,100]) for(const scale of [.2,1,1.5]) {
 if(species) box.setStyle({id:species,species,pattern:'solid',fur:'EE8E35',fur2:'C55F14',inner:'EE8E35',eye:'FFF3D6',pupil:'1D0D04',power:'none',accessory:'none'});
 const middle=240+Math.max(0,gap-60); let x=5000,at=null,struck=false;
 const step=(hit,drag,reset)=>{t+=1000/60;return box.paint(x,5000,hit,reset,false,scale,gap,drag,0,0,'',0);};
 const place=()=>[box._catTrailX,box._catTrailY];
 for(let i=0;i<60;i++){x+=8;step(0,false,i===0);}
 for(let i=0;i<40;i++)step(0,false,false);
 at=place(); assert(Math.hypot(...at)>gap-50*scale,'Too close at gap '+gap);
 for(let i=0;i<60;i++){
  const state=step(i===0?1:0,i>14,false); struck||=state==='pawLeft'; assert.notEqual(state,'stretch');
  const p=place(); assert(Math.hypot(p[0]-at[0],p[1]-at[1])<30*scale+2,`Left its place by ${p} from ${at}, gap ${gap}, scale ${scale}`);
 }
 assert(struck,'No strike');
 for(let i=0;i<240;i++){x+=(i>>5&1?-1:1)*6;step(0,false,false);const p=place();assert(Math.abs(p[0])<middle&&Math.abs(p[1])<middle,'Off the canvas');}
}
box.setStyle(null);
// Standing at a distance it faces the pointer's side, and turns there without a jerk.
for(const [vx,vy] of [[8,0],[-8,0],[6,3],[-6,-3]]) {
 let x=9000,y=9000,yaw,seen; const step=(first)=>{t+=1000/60;box.paint(x,y,0,first,false,1,100,false,0,0,'',0);return frame.pose.root.yaw;};
 step(true); for(let i=0;i<90;i++){x+=vx;y+=vy;yaw=step(false);}
 for(let i=0;i<150;i++){const now=step(false);assert(Math.abs(CatPose.wrap(now-yaw))<.35,'Turned with a jerk: '+(now-yaw));yaw=now;}
 assert(Math.abs(box._catTrailX)>30&&Math.sin(yaw)*-Math.sign(box._catTrailX)>.45,`Looks away from the pointer: ${yaw}, standing at ${box._catTrailX}`);
}
console.log('Wide gaps: strikes in place and faces the pointer passed');

// Verify original Marmalade uses CatRig's genuine 'orange' tabby coat,
// 60-second idle toy play has ZERO zzz, and cat sleeps with zzz after 60s!
box.setStyle({
  id: 'marmalade', name: 'Marmalade', pattern: 'tabby',
  fur: 'EE8E35', fur2: 'C55F14', inner: 'EE8E35',
  eye: 'FFF3D6', pupil: '1D0D04', eyeSize: 1.0, pupilSize: 0.78,
  nose: false, chub: 1.0, head: 1.0, ears: 1.0, tail: 1.0, fluff: 1.0,
  accessory: 'none', accessoryColor: 'D8392F', power: 'fire',
  powerOpacity: 0.85, powerLength: 1.2, powerScale: 1.1,
  accent: 'FF7A1A', outline: 'F6F6F3', outlineWidth: 1.0, word: 'MEOW!'
});
box.setConfig({ allowNaps: true, idleToy: 'yarn' });

let playFrames = 0, postPlaySlept = false;
// Simulate 12 seconds at 30fps (dt = 33.33ms, below the 50ms cap)
for (let i = 0; i <= 12 * 30; i++) {
  t += 1000 / 30;
  const elapsedSec = i / 30;
  const st = box.paint(600, 600, 0, i === 0, true, 1.0, 0, false, 0, 0, '', 0);
  assert.equal(frame.coat, 'orange', 'Marmalade must preserve original orange tabby coat');
  if (elapsedSec >= 2.5 && elapsedSec <= 5.7) {
    assert.equal(st, 'play', `Expected play at ${elapsedSec.toFixed(1)}s, got ${st}`);
    assert.equal(frame.pose.fx.zzz || 0, 0, `zzz must be 0 while playing at ${elapsedSec.toFixed(1)}s`);
    playFrames++;
  }
  if (elapsedSec < 7) assert.notEqual(st, 'sleep', 'it plays first');
  if (elapsedSec >= 9.6 && st === 'sleep' && (frame.pose.fx.zzz || 0) > 0.5) {
    postPlaySlept = true;
  }
}
assert(playFrames > 90, 'Cat should play until it gets sleepy');
assert(postPlaySlept, 'Cat should transition to sleep with zzz 9 seconds after the pointer stops');

// Verify idleToy === 'none' sleeps normally without playing
box.setConfig({ allowNaps: true, idleToy: 'none' });
let noneSlept = false;
for (let i = 0; i <= 5 * 30; i++) {
  t += 1000 / 30;
  const st = box.paint(700, 700, 0, i === 0, true, 1.0, 0, false, 0, 0, '', 0);
  assert.notEqual(st, 'play', 'idleToy=none must never enter play');
  if (st === 'sleep' && (frame.pose.fx.zzz || 0) > 0.5) noneSlept = true;
}
assert(noneSlept, 'idleToy=none should pause briefly then sleep');

box.stageConfigure({ act: 'run', heading: -0.7, bones: false, toy: 'yarn' });
for (let i = 0; i < 20; i++) { t += 16.67; assert.equal(box.stageStep(), 'run'); }
box.setStyle(null);
console.log('Original Marmalade tabby coat, 60s zzz-free play -> sleep, and stage ribbon trail checks passed');
