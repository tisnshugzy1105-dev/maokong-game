import {THREE,$,clamp,lerp,sq,rngOf,setup,audio,tone,burst,crackle,chime,buzz,soundButton,floatText,toScreen,tray,pointerInput,raycaster,loop,noiseLoop,store} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#2a1a16',{fov:42,shadows:false,exposure:1.1});
scene.add(new THREE.HemisphereLight(0xffe8dc,0x3a1c14,.35));
const lamp=new THREE.PointLight(0xfff1dc,9,0,1.1);scene.add(lamp);
const world=new THREE.Group();scene.add(world);

/* ---------- ear canal: a bent, bumpy tube seen from the opening ---------- */
const LEN=3,Z0=1.5,Z1=-1.5;
const bend=z=>.32*sq((Z0-z)/LEN);
const rad=(z,a)=>lerp(.64,.3,(Z0-z)/LEN)*(1+.07*Math.sin(a*3+z*2.2)+.04*Math.sin(a*7-z*5)+.03*Math.cos(a*2-z*9));
const canalGeo=new THREE.CylinderGeometry(1,1,LEN,96,90,true);canalGeo.rotateX(Math.PI/2);
{const p=canalGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(y,x),r=rad(z,a);p.setXYZ(i,bend(z)+Math.cos(a)*r,Math.sin(a)*r,z)}canalGeo.computeVertexNormals()}
// skin texture: base + wax dust layer
const TW=1024,TH=512;
const baseC=document.createElement('canvas');baseC.width=TW;baseC.height=TH;
{const c=baseC.getContext('2d'),g=c.createLinearGradient(0,0,0,TH);g.addColorStop(0,'#d88a76');g.addColorStop(.6,'#e9a994');g.addColorStop(1,'#f1bca8');c.fillStyle=g;c.fillRect(0,0,TW,TH);
 const R=rngOf(7);for(let i=0;i<40;i++){c.strokeStyle=`rgba(190,70,70,${.08+R()*.12})`;c.lineWidth=1+R()*1.5;c.beginPath();let x=R()*TW,y=R()*TH;c.moveTo(x,y);for(let k=0;k<6;k++){x+=(R()-.5)*60;y+=(R()-.5)*40;c.lineTo(x,y)}c.stroke()}
 for(let i=0;i<500;i++){c.strokeStyle=`rgba(120,80,60,${.15+R()*.25})`;c.lineWidth=1;const x=R()*TW,y=TH*.55+R()*TH*.45;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(R()-.5)*8,y-6,x+(R()-.5)*14,y-12-R()*10);c.stroke()}}
const dustC=document.createElement('canvas');dustC.width=TW;dustC.height=TH;const dX=dustC.getContext('2d');
const outC=document.createElement('canvas');outC.width=TW;outC.height=TH;const oX=outC.getContext('2d');
const skinTex=new THREE.CanvasTexture(outC);skinTex.colorSpace=THREE.SRGBColorSpace;skinTex.wrapS=THREE.RepeatWrapping;
let texDirty=true;
function compose(){oX.drawImage(baseC,0,0);oX.drawImage(dustC,0,0);skinTex.needsUpdate=true;texDirty=false}
const canalMat=new THREE.MeshPhysicalMaterial({map:skinTex,side:THREE.BackSide,roughness:.42,clearcoat:.35,clearcoatRoughness:.35,sheen:.6,sheenColor:new THREE.Color('#ffc9b4'),envMapIntensity:.3});
const canal=new THREE.Mesh(canalGeo,canalMat);world.add(canal);
// ear drum + outer ear rim
{const d=new THREE.Mesh(new THREE.CircleGeometry(.42,48),new THREE.MeshPhysicalMaterial({color:'#e8b0a0',roughness:.5,clearcoat:.2,transmission:.2,thickness:.1}));d.position.set(bend(Z1),0,Z1+.02);world.add(d);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(.84,.22,24,96),new THREE.MeshPhysicalMaterial({color:'#c98670',roughness:.5,sheen:.6,sheenColor:new THREE.Color('#ffd0bf')}));rim.position.set(0,0,Z0+.05);rim.scale.set(1,1.15,.7);world.add(rim)}

function drawDust(R){dX.clearRect(0,0,TW,TH);
  for(let i=0;i<900;i++){const x=R()*TW,y=TH*(.1+R()*.85),r=1+R()*3.5;dX.fillStyle=`rgba(${200+R()*40|0},${150+R()*40|0},${70+R()*30|0},${.55+R()*.4})`;dX.beginPath();dX.ellipse(x,y,r*1.6,r,R()*3,0,7);dX.fill()}
  for(let i=0;i<60;i++){const x=R()*TW,y=TH*(.2+R()*.75);const g=dX.createRadialGradient(x,y,0,x,y,18+R()*30);g.addColorStop(0,'rgba(214,170,90,.55)');g.addColorStop(1,'rgba(214,170,90,0)');dX.fillStyle=g;dX.fillRect(x-50,y-50,100,100)}
  texDirty=true}
function dustLeft(){const d=dX.getImageData(0,0,TW,TH).data;let s=0;for(let i=3;i<d.length;i+=64)s+=d[i];return s}
let dust0=1;

/* ---------- wax pieces ---------- */
const pieces=[];const tq=new THREE.Quaternion(),zA=new THREE.Vector3(0,0,1);
function makePiece(R,kind,z,a){
  const big=kind==='lump'?.12+R()*.06:.14+R()*.1;
  const g=new THREE.SphereGeometry(1,28,16),p=g.attributes.position;
  const seed=R()*10;
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),zz=p.getZ(i);const n=1+.18*Math.sin(x*4+seed)*Math.cos(y*5-seed)+.1*Math.sin(zz*7+x*3);
    x*=big*1.15*n;y*=big*(kind==='lump'?1:.75)*n;zz=zz*(kind==='lump'?big*.6:big*.3)*n;if(zz<0)zz*=.3;p.setXYZ(i,x,y,zz)}
  g.computeVertexNormals();
  const col=kind==='lump'?new THREE.Color().setHSL(.07,.45,.17+R()*.08):new THREE.Color().setHSL(.11+R()*.02,.62,.5+R()*.12);
  const m=new THREE.Mesh(g,new THREE.MeshPhysicalMaterial({color:col,roughness:kind==='lump'?.65:.35,clearcoat:kind==='lump'?.2:.6,sheen:.4,sheenColor:new THREE.Color('#fff1c0'),envMapIntensity:.4}));
  const r=rad(z,a)*.97,P=new THREE.Vector3(bend(z)+Math.cos(a)*r,Math.sin(a)*r,z),n=new THREE.Vector3(-Math.cos(a),-Math.sin(a),0);
  const piv=new THREE.Group();piv.position.copy(P);piv.quaternion.setFromUnitVectors(zA,n);piv.rotateZ(R()*6.28);
  m.position.y=big*.9;const hinge=new THREE.Group();hinge.position.y=-big*.9;hinge.add(m);piv.add(hinge);world.add(piv);
  m.userData.piece={kind,piv,hinge,m,big,prog:0,out:0,v:null,warned:false};pieces.push(m.userData.piece);
}
const save=store('jieya-ear',{best:0});
let level=0,taken=0,doneShown=false;
function newEar(){
  for(const p of pieces)world.remove(p.piv);pieces.length=0;level++;doneShown=false;
  const R=rngOf(Math.random()*1e9|0);const n=8+Math.min(10,level*2);
  for(let i=0;i<n;i++){const z=lerp(1.15,-1.2,Math.pow(R(),.8)),a=R()*6.28;makePiece(R,R()<.3?'lump':'flake',z,a)}
  drawDust(R);compose();dust0=dustLeft();hud();
}

/* ---------- tools (tip at origin, handle toward +z) ---------- */
const steel=new THREE.MeshStandardMaterial({color:'#e6e9ec',metalness:1,roughness:.18});
const scoop=new THREE.Group();
{const s=new THREE.Mesh(new THREE.CylinderGeometry(.012,.016,3,10),steel);s.rotation.x=Math.PI/2;s.position.set(0,.02,1.5);scoop.add(s);
 const b=new THREE.Mesh(new THREE.SphereGeometry(.05,16,10,0,Math.PI*2,0,Math.PI/2),steel);b.scale.set(1,1.3,.5);b.rotation.x=Math.PI/2.4;scoop.add(b)}
const tweez=new THREE.Group();
{for(const sgn of[-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.03,.008,3),steel);arm.position.set(sgn*.04,0,1.5);arm.rotation.y=sgn*.02;arm.userData.sgn=sgn;tweez.add(arm)}}
const swab=new THREE.Group();
{const s=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,3,10),new THREE.MeshStandardMaterial({color:'#f4f4f4',roughness:.4}));s.rotation.x=Math.PI/2;s.position.z=1.55;swab.add(s);
 const c=new THREE.Mesh(new THREE.SphereGeometry(.06,16,12),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1}));c.scale.set(1,1,1.7);swab.add(c);swab.userData.cot=c.material}
for(const t of[scoop,tweez,swab]){t.visible=false;scene.add(t)}
const TOOLS=[
  ['scoop','耳勺','<path d="M5 19L17 7"/><path d="M17 7c1-2 3-2 3 0s-2 2-3 0z"/>'],
  ['tweez','镊子','<path d="M4 20l13-15"/><path d="M8 20l11-13"/>'],
  ['swab','棉签','<path d="M6 18L16 8"/><ellipse cx="18" cy="6" rx="2.2" ry="3.2" transform="rotate(45 18 6)"/>'],
];
const HINTS={scoop:'按住黄色耳屎慢慢刮，刮松了就掏出来',tweez:'夹住深色硬块，来回拽，拽松就拔出来',swab:'在耳道壁上擦，把细碎的粉末擦干净'};
let tool='scoop';
const setTool=tray($('tray'),TOOLS,t=>{tool=t;setHint(HINTS[t])});
function setHint(t){$('hint').textContent=t}
function hud(){const left=pieces.filter(p=>!p.out).length;$('aN').textContent=taken;$('bN').textContent=left}

/* ---------- input ---------- */
const hit=raycaster(camera);
let act=null,spin=0,tSpin=0,rot0=0;
const swabSound=noiseLoop('lowpass',900,1);
function pieceMeshes(){return pieces.filter(p=>!p.out).map(p=>p.m)}
pointerInput(canvas,{
  down(cx,cy){
    const h=hit(cx,cy,[...pieceMeshes(),canal]);
    if(tool!=='swab'&&h&&h.object!==canal){act={piece:h.object.userData.piece,x:cx,y:cy,pt:h.point.clone()};tone('triangle',900,700,.03,.05);return}
    if(tool==='swab'&&h){act={swab:true,pt:h.point.clone(),uv:h.uv&&h.uv.clone(),x:cx,y:cy};return}
    act={pan:true,x:cx,s0:tSpin};
  },
  move(cx,cy){if(!act)return;
    if(act.pan){tSpin=act.s0+(cx-act.x)/innerWidth*3;return}
    if(act.swab){const h=hit(cx,cy,[canal]);if(h){const mv=Math.hypot(cx-act.x,cy-act.y);act.x=cx;act.y=cy;act.pt.copy(h.point);if(h.uv){wipe(h.uv,act.uv);act.uv=h.uv.clone()}swabSound.set(Math.min(.25,mv*.01),700+mv*20)}return}
    const p=act.piece;if(!p||p.out)return;
    const d=Math.hypot(cx-act.x,cy-act.y);act.x=cx;act.y=cy;if(d<.5)return;
    const right=(tool==='tweez')===(p.kind==='lump');
    const need=p.kind==='lump'?420:300;
    let gain=d/need*(right?1:p.kind==='lump'?.35:.75);
    if(!right&&p.kind==='lump'&&p.prog>.28){gain=0;if(!p.warned){p.warned=true;floatText(cx,cy,'太硬了，换镊子夹',true);buzz(20);tone('square',220,180,.08,.05)}}
    p.prog=Math.min(1,p.prog+gain);
    if(gain>0){if(Math.random()<.5)crackle(p.kind==='lump'?2:1,p.kind==='lump'?.22:.14,.05);if(Math.random()<.25)burst(.08,2500+Math.random()*3000,.04,'bandpass');buzz(4)}
    if(p.prog>=1)pull(p,cx,cy);
  },
  up(){act=null;swabSound.set(0)},
  rotate:{start(){rot0=tSpin},move(dx){tSpin=rot0+dx*3}}
});
function wipe(uv,prev){dX.globalCompositeOperation='destination-out';dX.lineCap='round';dX.lineWidth=46;dX.strokeStyle='rgba(0,0,0,.85)';
  const p0=prev||uv;let ax=p0.x*TW,bx=uv.x*TW;if(Math.abs(bx-ax)>TW/2){ax=bx}
  dX.beginPath();dX.moveTo(ax,(1-p0.y)*TH);dX.lineTo(bx,(1-uv.y)*TH);dX.stroke();dX.globalCompositeOperation='source-over';texDirty=true;wiped=1;
  swab.userData.cot.color.lerp(new THREE.Color('#e6c27a'),.004)}
function pull(p,cx,cy){
  p.out=1;taken++;const wp=new THREE.Vector3();p.m.getWorldPosition(wp);
  world.attach(p.m);p.v=camera.position.clone().sub(wp).normalize().multiplyScalar(2.2).add(new THREE.Vector3((Math.random()-.5)*.6,-.9,0));
  tone('sine',520,220,.12,.12);burst(.25,800,.08);crackle(5,.25,.1);buzz(15);
  floatText(cx,cy,p.big>.18?'好大一块！':p.kind==='lump'?'硬块拔出！':'+1');act=null;hud();
  if(pieces.every(q=>q.out)&&!doneShown){doneShown=true;setTimeout(()=>{chime();floatText(innerWidth/2,innerHeight*.35,'掏干净啦！');setHint('舒服～点右上角换一只耳朵')},600);
    if(taken>save.data.best){save.data.best=taken;save.save()}}
}

/* ---------- frame ---------- */
const tmp=new THREE.Vector3();
let dustT=0,wiped=0;
function placeTool(t,pt,wiggle){t.visible=true;t.position.copy(pt);t.lookAt(camera.position.clone().add(new THREE.Vector3(.5,-.6,0)));if(wiggle)t.rotateZ(wiggle)}
function frame(dt,tm){
  scoop.visible=tweez.visible=swab.visible=false;
  if(act&&act.piece&&!act.piece.out){const p=act.piece;p.m.getWorldPosition(tmp);placeTool(tool==='tweez'?tweez:tool==='swab'?swab:scoop,tmp,Math.sin(tm*30)*.02*p.prog);
    for(const a of tweez.children)a.position.x=a.userData.sgn*(.012+(1-Math.min(1,p.prog*4))*.02)}
  if(act&&act.swab)placeTool(swab,act.pt,0);
  for(const p of pieces){
    if(!p.out){const target=p.prog*.9+(act&&act.piece===p?Math.sin(tm*25)*.04*p.prog:0);p.hinge.rotation.x=lerp(p.hinge.rotation.x,target,.25)}
    else if(p.v){p.v.y-=3*dt;p.m.position.addScaledVector(p.v,dt);p.m.rotation.x+=dt*4;p.m.rotation.y+=dt*3;if(p.m.position.z>camera.position.z+1){world.remove(p.m);p.v=null}}
  }
  if(texDirty)compose();
  dustT+=dt;if(dustT>.8&&wiped){dustT=0;wiped=0;const f=dustLeft()/dust0;if(f<.12&&!drawDust.done){drawDust.done=1;floatText(innerWidth/2,innerHeight*.5,'粉末擦干净了');chime()}}
  spin=lerp(spin,tSpin,.12);world.rotation.z=spin;
  lamp.position.copy(camera.position).add(new THREE.Vector3(.2,.25,0));
  renderer.render(scene,camera);
}
onResize.push(()=>{const hf=Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect);
  const d=Z0+Math.max(.95/Math.tan(hf),1.05/Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  camera.position.set(-.05,.05,d);camera.lookAt(.12,0,-1)});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();drawDust.done=0;swab.userData.cot.color.set('#fff');newEar()};
newEar();setHint(HINTS.scoop);
window.__ear={pieces,camera,toScreen:(v)=>toScreen(v,null,camera)};
loop(frame);
