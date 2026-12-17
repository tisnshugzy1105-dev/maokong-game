import {THREE,$,clamp,lerp,sq,rngOf,setup,keyLight,audio,tone,burst,crackle,chime,buzz,soundButton,floatText,toScreen,tray,pointerInput,raycaster,loop,noiseLoop,makeSkin} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#EADBD0',{fov:32});
keyLight(scene,{pos:[-2,2,6],box:2.6,intensity:2.1});
const world=new THREE.Group();scene.add(world);

/* ---------- scalp ---------- */
const W=4.4,RAD=1.9;
function height(x,y){const r=Math.hypot(x/1.05,y);if(r>=RAD)return -.02-.2*clamp((r-RAD)*3,0,1);return .38*(1-sq(r/RAD))+.012*Math.sin(x*6+y*3)*Math.cos(y*5)}
const BG=new THREE.Color('#EADBD0');
const skin=makeSkin({w:W,h:W,segX:200,segY:200,height,color:(x,y,c)=>{const r=Math.hypot(x/1.05,y);c.set('#ffffff').lerp(BG,clamp((r-RAD+.15)/.4,0,1))},
  layers:[['skin','source-over'],['dust','source-over'],['fresh','multiply']],ov:1024,mat:{roughness:.55,clearcoat:.15,sheen:.4}});
skin.mesh.castShadow=false;world.add(skin.mesh);
// plain floor beyond
{const f=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:BG,roughness:1}));f.position.z=-.2;world.add(f)}
const OV=1024,toC=(x,y)=>[(x+W/2)/W*OV,(1-(y+W/2)/W)*OV];
function dustSpecks(R,n){for(let i=0;i<n;i++){const a=R()*6.28,r=Math.sqrt(R())*RAD*.95,x=Math.cos(a)*r,y=Math.sin(a)*r;skin.blob('dust',x,y,.012+R()*.018,'252,248,235',.95)}}

/* ---------- hair stubble ---------- */
const HN=650,hairGeo=new THREE.CylinderGeometry(.0055,.0035,1,5);hairGeo.translate(0,.5,0);hairGeo.rotateX(Math.PI/2);
const hairs=new THREE.InstancedMesh(hairGeo,new THREE.MeshStandardMaterial({color:'#2a1f1a',roughness:.45}),HN);hairs.castShadow=true;world.add(hairs);
function placeHairs(R){const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
  for(let i=0;i<HN;i++){const a=R()*6.28,r=Math.sqrt(R())*RAD*.97,x=Math.cos(a)*r*1.05,y=Math.sin(a)*r;
    if(Math.abs(x)<.05&&R()<.9){i--;continue} // a parting
    p.set(x,y,height(x,y)-.01);const n=skin.normalAt(x,y);e.set(-.9+(R()-.5)*.5+(-n.y),.4*Math.sign(x)+(R()-.5)*.5+n.x,0);q.setFromEuler(e);
    const l=.035+R()*.07;s.set(1,1,l);m.compose(p,q,s);hairs.setMatrixAt(i,m)}hairs.instanceMatrix.needsUpdate=true}

/* ---------- flakes ---------- */
const flakes=[];
function flakeTex(R){return(()=>{const c=document.createElement('canvas');c.width=192;c.height=96;const X=c.getContext('2d');
  const g=X.createLinearGradient(0,0,192,96);g.addColorStop(0,'#fbf3dc');g.addColorStop(1,'#efdcae');X.fillStyle=g;
  X.beginPath();const N=26;for(let i=0;i<N;i++){const a=i/N*6.283,rr=1-.25*R()-.08*Math.sin(a*5);const x=96+Math.cos(a)*90*rr,y=48+Math.sin(a)*44*rr;i?X.lineTo(x,y):X.moveTo(x,y)}X.closePath();X.fill();X.strokeStyle='rgba(190,160,110,.9)';X.lineWidth=5;X.stroke();
  for(let i=0;i<120;i++){X.fillStyle=`rgba(${190+R()*50|0},${160+R()*50|0},${110+R()*40|0},.35)`;X.beginPath();X.arc(20+R()*152,12+R()*72,1+R()*4,0,7);X.fill()}
  for(let i=0;i<18;i++){X.strokeStyle='rgba(160,130,90,.35)';X.lineWidth=1;X.beginPath();const x=20+R()*150,y=10+R()*76;X.moveTo(x,y);X.lineTo(x+(R()-.5)*40,y+(R()-.5)*20);X.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})()}
function makeFlake(R,cx,cy){
  const L=.36+R()*.4,Wd=L*(.45+R()*.25),ang=R()*6.28;
  const geo=new THREE.PlaneGeometry(L,Wd,32,8),p=geo.attributes.position,n=p.count;
  const lx=new Float32Array(n),ly=new Float32Array(n);const ca=Math.cos(ang),sa=Math.sin(ang);
  for(let i=0;i<n;i++){const x=p.getX(i),y=p.getY(i);lx[i]=cx+x*ca-y*sa;ly[i]=cy+x*sa+y*ca}
  const mat=new THREE.MeshPhysicalMaterial({map:flakeTex(R),alphaTest:.5,side:THREE.DoubleSide,roughness:.75,sheen:.3,sheenColor:new THREE.Color('#fff8e0')});
  const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;world.add(m);
  const f={m,geo,lx,ly,cx,cy,L,prog:0,axis:null,s0:0,out:false,v:null};m.userData.f=f;flakes.push(f);
  skin.blob('fresh',cx,cy,L*.55,'250,190,180',.55);
  shapeFlake(f);return f}
function shapeFlake(f){const p=f.geo.attributes.position,n=p.count,a=f.axis||new THREE.Vector2(1,0),px=-a.y,py=a.x;
  if(!f.axis){for(let i=0;i<n;i++)p.setXYZ(i,f.lx[i],f.ly[i],height(f.lx[i],f.ly[i])+.016)}
  else{const h=f.prog*(f.span+.02),r0=.05+f.L*.06;
    for(let i=0;i<n;i++){const dx=f.lx[i]-f.cx,dy=f.ly[i]-f.cy,u=dx*a.x+dy*a.y-f.s0,v=dx*px+dy*py;let uu=u,z=0;
      if(u<h){const s=h-u,phi=s/r0,rc=r0+.01*phi;uu=h-rc*Math.sin(phi);z=rc*(1-Math.cos(phi))}
      const x=f.cx+a.x*(uu+f.s0)+px*v,y=f.cy+a.y*(uu+f.s0)+py*v;p.setXYZ(i,x,y,height(x,y)+.012+z)}}
  p.needsUpdate=true;f.geo.computeVertexNormals();f.geo.computeBoundingSphere()}
function setAxis(f,dx,dy){const l=Math.hypot(dx,dy)||1;f.axis=new THREE.Vector2(dx/l,dy/l);let mn=9,mx=-9;
  for(let i=0;i<f.lx.length;i++){const u=(f.lx[i]-f.cx)*f.axis.x+(f.ly[i]-f.cy)*f.axis.y;mn=Math.min(mn,u);mx=Math.max(mx,u)}f.s0=mn;f.span=mx-mn}

let level=0,peeled=0,doneShown=false;
function newHead(){
  for(const f of flakes)world.remove(f.m);flakes.length=0;level++;doneShown=false;
  const R=rngOf(Math.random()*1e9|0);
  skin.clearLayers();
  // skin base: many soft blobs
  skin.blob('skin',0,0,W*1.2,'222,168,148',1);skin.blob('skin',0,0,W*1.2,'222,168,148',1);skin.blob('skin',0,0,W*1.2,'222,168,148',1);
  for(let i=0;i<160;i++)skin.blob('skin',(R()-.5)*W,(R()-.5)*W,.1+R()*.3,R()<.5?'226,160,148':'248,222,204',.25);
  for(let i=0;i<2600;i++)skin.blob('skin',(R()-.5)*W,(R()-.5)*W,.007+R()*.006,'80,52,40',.55);
  dustSpecks(R,900);
  const n=8+Math.min(10,level*2);let tries=0;
  while(flakes.length<n&&tries++<400){const a=R()*6.28,r=Math.sqrt(R())*RAD*.78,x=Math.cos(a)*r,y=Math.sin(a)*r;if(flakes.some(f=>Math.hypot(f.cx-x,f.cy-y)<.42))continue;makeFlake(R,x,y)}
  placeHairs(R);hud();
}

/* ---------- tools ---------- */
const nail=new THREE.Group();
{const tip=new THREE.Mesh(new THREE.SphereGeometry(.09,20,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhysicalMaterial({color:'#f4c7b8',roughness:.3,clearcoat:.8}));tip.scale.set(1,.5,.25);tip.rotation.x=-Math.PI/2;nail.add(tip);
 const fin=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.7,6,16),new THREE.MeshPhysicalMaterial({color:'#e8b39a',roughness:.55,sheen:.5}));fin.position.set(0,-.45,.18);fin.rotation.x=.35;nail.add(fin);
 nail.traverse(o=>{if(o.isMesh)o.castShadow=true})}
const comb=new THREE.Group();
{const m=new THREE.MeshStandardMaterial({color:'#2f2f36',roughness:.35});const sp=new THREE.Mesh(new THREE.BoxGeometry(.9,.12,.04),m);sp.position.z=.2;comb.add(sp);
 for(let i=0;i<18;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(.018,.018,.2),m);t.position.set(-.42+i*.05,0,.08);comb.add(t)}comb.traverse(o=>{if(o.isMesh)o.castShadow=true})}
for(const t of[nail,comb]){t.visible=false;world.add(t)}
const TOOLS=[
  ['nail','指甲揭','<path d="M8 21v-9a4 4 0 0 1 8 0v9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0"/>'],
  ['comb','梳子','<path d="M3 9h18"/><path d="M5 9v8M8 9v8M11 9v8M14 9v8M17 9v8M20 9v8"/>'],
];
const HINTS={nail:'按住一片头皮屑往外拉，一点点卷起来揭掉',comb:'来回梳，把细碎的头皮屑梳掉，还能把边梳翘'};
let tool='nail';
tray($('tray'),TOOLS,t=>{tool=t;setHint(HINTS[t])});
function setHint(t){$('hint').textContent=t}
function hud(){$('aN').textContent=peeled;$('bN').textContent=flakes.filter(f=>!f.out).length}

/* ---------- input ---------- */
const hit=raycaster(camera);
let act=null,yaw=0,tYaw=0,rot0=0;
const peelSound=noiseLoop('highpass',2600,.7),combSound=noiseLoop('bandpass',3200,1.5);
function local(cx,cy){const h=hit(cx,cy,[skin.mesh]);return h?world.worldToLocal(h.point.clone()):null}
pointerInput(canvas,{
  down(cx,cy){
    if(tool==='nail'){const h=hit(cx,cy,flakes.filter(f=>!f.out).map(f=>f.m));if(h){const p=world.worldToLocal(h.point.clone());act={f:h.object.userData.f,start:p,last:p};tone('triangle',700,600,.03,.05);return}}
    const p=local(cx,cy);if(p)act={comb:tool==='comb',start:p,last:p,pts:[]};
  },
  move(cx,cy){if(!act)return;const p=local(cx,cy);if(!p)return;const dx=p.x-act.last.x,dy=p.y-act.last.y,d=Math.hypot(dx,dy);
    if(act.f){const f=act.f;act.last=p;act.cur=p;
      if(!f.axis){const tx=p.x-act.start.x,ty=p.y-act.start.y;if(Math.hypot(tx,ty)<.03)return;setAxis(f,tx,ty)}
      const along=Math.max(0,dx*f.axis.x+dy*f.axis.y)+d*.15,gain=along/(f.span*1.15);
      if(gain>0){f.prog=Math.min(1,f.prog+gain);shapeFlake(f);peelSound.set(Math.min(.35,d*6),2200+Math.random()*1500);if(Math.random()<.5)crackle(2,.16,.04);buzz(3)}
      if(f.prog>=1)detach(f,cx,cy);return}
    act.last=p;act.cur=p;
    if(act.comb){if(d<.002)return;const a=Math.atan2(dy,dx),px=-Math.sin(a),py=Math.cos(a);
      for(let k=-8;k<=8;k++){const ox=px*k*.05,oy=py*k*.05;skin.erase('dust',[[p.x-dx+ox,p.y-dy+oy],[p.x+ox,p.y+oy]],.022)}
combSound.set(Math.min(.3,d*5),2600+Math.random()*1200);
      for(const f of flakes)if(!f.out&&Math.hypot(f.cx-p.x,f.cy-p.y)<f.L*.6){if(!f.axis)setAxis(f,dx,dy);if(f.prog<.3){f.prog=Math.min(.3,f.prog+d*.15);shapeFlake(f)}}}
  },
  up(){act=null;peelSound.set(0);combSound.set(0)},
  rotate:{start(){rot0=tYaw},move(dx){tYaw=clamp(rot0+dx*2,-.6,.6)}}
});
function detach(f,cx,cy){f.out=true;peeled++;act=null;peelSound.set(0);
  f.v=new THREE.Vector3((Math.random()-.5)*.8,-.6,2.6);f.spin=(Math.random()-.5)*6;
  tone('sine',600,300,.1,.1);burst(.3,3500,.07,'highpass');crackle(4,.2,.08);buzz(12);
  floatText(cx,cy,f.L>.58?'好大一片！':'+1');hud();
  if(flakes.every(q=>q.out)&&!doneShown){doneShown=true;setTimeout(()=>{chime();floatText(innerWidth/2,innerHeight*.35,'揭干净啦！');setHint('清爽～点右上角换一块头皮')},500)}}

/* ---------- frame ---------- */
function frame(dt,t){
  nail.visible=comb.visible=false;
  if(act&&act.cur){const p=act.cur,z=height(p.x,p.y);
    if(act.f){nail.visible=true;nail.position.set(p.x,p.y,z+.05+act.f.prog*.12);nail.rotation.set(-.3,0,act.f.axis?Math.atan2(act.f.axis.y,act.f.axis.x)-Math.PI/2:0)}
    else if(act.comb){comb.visible=true;comb.position.set(p.x,p.y,z);const dx=p.x-act.start.x,dy=p.y-act.start.y;if(Math.hypot(dx,dy)>.01)comb.rotation.z=Math.atan2(dy,dx)+Math.PI/2}}
  for(const f of flakes)if(f.out&&f.v){f.v.z-=4*dt;f.m.position.addScaledVector(f.v,dt);f.m.rotation.z+=f.spin*dt;if(f.m.position.z<-3){world.remove(f.m);f.v=null}}
  skin.flush();
  yaw=lerp(yaw,tYaw,.12);world.rotation.y=yaw;
  renderer.render(scene,camera);
}
onResize.push(()=>{const th=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const d=Math.max(1.75/th,2.05/(th*camera.aspect));
  camera.position.set(0,-d*.32,d);camera.lookAt(0,-.05,0)});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();newHead()};
window.__scalp={flakes,camera,world,toScreen:(v)=>toScreen(v,world,camera)};
newHead();setHint(HINTS.nail);
loop(frame);
