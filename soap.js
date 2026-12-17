import {THREE,$,clamp,lerp,sq,rngOf,setup,keyLight,audio,tone,burst,crackle,chime,buzz,soundButton,floatText,toScreen,tray,pointerInput,raycaster,loop,canvasTex} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#E9DDF6',{fov:34});
keyLight(scene,{pos:[-3,6,5],box:3,intensity:2.2});
const world=new THREE.Group();scene.add(world);

/* ---------- board ---------- */
{const wood=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#d9b48a';c.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){c.strokeStyle=`rgba(140,90,50,${.05+Math.random()*.12})`;c.lineWidth=1+Math.random()*3;c.beginPath();const y=Math.random()*h;c.moveTo(0,y);
    for(let x=0;x<=w;x+=32)c.lineTo(x,y+Math.sin(x*.02+i)*6);c.stroke()}});
 const b=new THREE.Mesh(new THREE.BoxGeometry(5,.18,3.2),new THREE.MeshStandardMaterial({map:wood,roughness:.75}));b.position.y=-.09;b.receiveShadow=true;world.add(b);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:'#d8c8ea',roughness:.9}));f.rotation.x=-Math.PI/2;f.position.y=-.18;f.receiveShadow=true;world.add(f)}

/* ---------- soap block ---------- */
const H=1,D=1.15,X0=-1.3;
const PALS=[['#F6B5C9','#FFF0F4','#B9A3F0'],['#9FDCCB','#F4FFF8','#FFD27A'],['#FFC9A0','#FFF6EC','#F59AA0'],['#B7D7FF','#FFFFFF','#9BE0E0'],['#E8C7F7','#FDF6FF','#F7A8D8']];
let len=1.9,pal=0,slices=[],cut=null,count=0,mats=null;
const block=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),[]);block.castShadow=block.receiveShadow=true;world.add(block);
function makeMats(p){
  const [a,b,c]=PALS[p];
  const side=canvasTex(256,256,(x,w,h)=>{const bands=[[0,.18,c],[.18,.27,b],[.27,.62,a],[.62,.7,b],[.7,1,a]];
    for(const[t0,t1,col]of bands){x.fillStyle=col;x.fillRect(0,t0*h,w,(t1-t0)*h)}
    for(let i=0;i<900;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.12})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}});
  const top=canvasTex(256,256,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=3;
    for(let i=0;i<6;i++){x.beginPath();x.moveTo(0,i*48+20);for(let s=0;s<=w;s+=16)x.lineTo(s,i*48+20+Math.sin(s*.05+i)*10);x.stroke()}});
  const m=t=>new THREE.MeshPhysicalMaterial({map:t,roughness:.42,sheen:.2,sheenColor:new THREE.Color('#ffffff'),clearcoat:.15});
  const ms=m(side),mt=m(top),mb=new THREE.MeshStandardMaterial({color:a,roughness:.6});
  return[ms,ms,mt,mb,ms,ms];
}
function newSoap(){
  pal=(pal+1)%PALS.length;mats=makeMats(pal);block.material=mats;len=1.9;count=0;
  for(const s of slices)world.remove(s.m);slices=[];layout();hud();setHint('从肥皂右边，往下划一刀');
}
function layout(){block.scale.set(len,H,D);block.position.set(X0+len/2,H/2,0);knife.position.x=X0+len}
const crumbsGeo=new THREE.BoxGeometry(.04,.04,.04);

/* ---------- knife ---------- */
const knife=new THREE.Group();
{const steel=new THREE.MeshStandardMaterial({color:'#e4e8ec',metalness:1,roughness:.18});
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.012,.55,1.6),steel);blade.position.y=.27;knife.add(blade);
 const edge=new THREE.Mesh(new THREE.BoxGeometry(.004,.04,1.6),new THREE.MeshStandardMaterial({color:'#ffffff',metalness:1,roughness:.05}));knife.add(edge);
 const handle=new THREE.Mesh(new THREE.BoxGeometry(.06,.16,.7),new THREE.MeshStandardMaterial({color:'#3b2b25',roughness:.5}));handle.position.set(0,.47,1.1);knife.add(handle);
 knife.traverse(o=>{if(o.isMesh)o.castShadow=true})}
knife.position.set(X0+len,H+.05,0);world.add(knife);

/* ---------- slicing ---------- */
const hit=raycaster(camera);
const plane=new THREE.Plane(new THREE.Vector3(0,0,1),-D/2);
function screenToY(cx,cy){ // y on the front face for a screen point
  const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(cx/innerWidth*2-1,-(cy/innerHeight)*2+1),camera);
  const p=new THREE.Vector3();return r.ray.intersectPlane(plane,p)?p:null}
let lastT=0;
pointerInput(canvas,{
  down(cx,cy){
    if(len<.05){setHint('切完啦，点右上角换一块');return}
    cut={y0:cy,lastY:cy,lastT:performance.now(),speed:0,prog:0};burst(.15,3000,.03);
  },
  move(cx,cy){
    if(!cut)return;
    const now=performance.now(),dt=Math.max(8,now-cut.lastT)/1000;
    const dy=cy-cut.lastY;cut.speed=lerp(cut.speed,Math.max(0,dy)/dt,.3);cut.lastY=cy;cut.lastT=now;
    const p=screenToY(cx,cy);
    const prog=p?clamp((H-p.y)/H,0,1):cut.prog;
    if(prog>cut.prog){
      // soap scraping sound while the blade goes down
      if(Math.random()<.7)burst(.06+Math.min(.2,cut.speed/6000),600+Math.random()*900,.05,'bandpass');
      if(Math.random()<.35)crackle(2,.15,.03);
      cut.prog=prog;
    }
    if(cut.prog>=.97)finishCut();
  },
  up(){cut=null}
});
function finishCut(){
  const fast=cut.speed>1500;
  const t=clamp(.03+cut.speed/30000,.03,fast?.14:.09);
  cut=null;if(len<=0)return;
  const tt=Math.min(t,len);len-=tt;layout();
  // slice geometry with height segments so it can curl
  const g=new THREE.BoxGeometry(tt,H,D,1,24,1);
  const m=new THREE.Mesh(g,mats);m.castShadow=true;
  m.position.set(X0+len+tt/2,H/2,0);world.add(m);
  slices.push({m,g,base:Float32Array.from(g.attributes.position.array),t:0,z:(Math.random()-.5)*.35,slide:0,curl:tt<.06?1:tt<.09?.45:0,thick:tt,x:X0+len,ang:0,fallen:false,vy:0});
  count++;
  // crunchy cut + thud
  crackle(fast?14:8,.35,.08);burst(.25,500,.1);tone('sine',140,70,.12,.2,.12);buzz(10);
  if(fast){for(let i=0;i<10;i++)crumb(X0+len+.05,Math.random()*.6+.1)}
  if(count%10===0)floatText(innerWidth*.6,innerHeight*.4,`${count} 片`);
  if(len<.05){len=0;layout();block.visible=false;chime();floatText(innerWidth/2,innerHeight*.35,'切完一整块！');setHint('切完啦，点右上角换一块新的')}
  else setHint(fast?'切太快会碎，慢慢往下划，片会卷起来':'慢一点切，片更薄更会卷');
  hud();
}
const crumbs=[];
function crumb(x,y){const c=new THREE.Mesh(crumbsGeo,mats[0]);c.position.set(x,y,(Math.random()-.5)*D);c.castShadow=true;world.add(c);
  crumbs.push({m:c,v:new THREE.Vector3(.5+Math.random(),Math.random()*1.5,(Math.random()-.5)),t:0})}

/* ---------- loop ---------- */
function frame(dt){
  // knife follows the cut
  knife.position.x=X0+len+.005;
  const targetY=cut?H*(1-cut.prog)+.002:H+.08;knife.position.y=lerp(knife.position.y,targetY,.35);
  block.visible=len>0.001;
  for(const s of slices){
    if(s.t>6)continue;s.t+=dt;
    const a=s.g.attributes.position.array,b=s.base;
    // curl: bend the slice outward around its bottom edge
    const k=s.curl*clamp(s.t/.5,0,1);
    for(let i=0;i<a.length;i+=3){const h=b[i+1]+H/2,u=b[i];
      if(k>0){const R=H/(k*4.2)+.02,th=h/R;a[i]=R*(1-Math.cos(th))+u*Math.cos(th);a[i+1]=R*Math.sin(th)-u*Math.sin(th)-H/2}
      else{a[i]=b[i];a[i+1]=b[i+1]}a[i+2]=b[i+2]}
    s.g.attributes.position.needsUpdate=true;if(k>0&&s.t<.6)s.g.computeVertexNormals();
    const rest=Math.PI/2*(s.curl>.5?.3:s.curl>0?.7:.97);
    if(!s.fallen){s.vy+=dt*7;s.ang=Math.min(rest,s.ang+s.vy*dt);if(s.ang>=rest){s.fallen=true;burst(.1,800,.05)}}
    else if(s.slide<.3){const d=Math.min(.3-s.slide,dt*.8);s.slide+=d;s.x+=d}
    const vx=-s.thick/2,vy=H/2,ca=Math.cos(s.ang),sa=Math.sin(s.ang);
    s.m.position.set(s.x+s.thick+vx*ca+vy*sa,-vx*sa+vy*ca,s.z||0);
    s.m.rotation.z=-s.ang;
  }
  if(slices.length>36){const s=slices.shift();world.remove(s.m);s.g.dispose()}
  for(const c of crumbs){c.t+=dt;c.v.y-=6*dt;c.m.position.addScaledVector(c.v,dt);if(c.m.position.y<.02){c.m.position.y=.02;c.v.set(0,0,0)}}
  renderer.render(scene,camera);
}
function setHint(t){$('hint').textContent=t}
function hud(){$('aN').textContent=count;$('bN').textContent=Math.round(len/1.9*100)}

onResize.push(()=>{const th=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const d=Math.max(1.2/th,1.65/(th*camera.aspect));
  camera.position.set(.7,d*.42,d*.9);camera.lookAt(.25,.4,0)});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();block.visible=true;newSoap()};
pal=-1;newSoap();
const TOOLS=[['knife','切片','<path d="M4 20L18 6l2 2L8 20z"/><path d="M14 4l6 6"/>']];
tray($('tray'),TOOLS,()=>setHint('从肥皂右边，往下划一刀'));
loop(frame);
