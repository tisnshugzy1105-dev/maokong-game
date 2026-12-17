// Shared helpers for the 3D mini-games: renderer, sound, HUD, input.
import * as THREE from './three.module.min.js';
import {RoomEnvironment} from './RoomEnvironment.js';
export {THREE};
export const $=id=>document.getElementById(id);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sq=v=>v*v;
export function rngOf(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- save ---------- */
export function store(key,def){
  let data=Object.assign({},def);
  try{Object.assign(data,JSON.parse(localStorage.getItem(key)||'{}'))}catch(e){}
  return{data,save(){try{localStorage.setItem(key,JSON.stringify(data))}catch(e){}}};
}
const muteStore=store('jieya-sound',{muted:false});

/* ---------- renderer ---------- */
export function setup(bg,{fov=35,shadows=true,exposure=1.05,env=.04}={}){
  const canvas=$('gl');
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}
  catch(e){const l=$('loading');if(l)l.textContent='这台设备暂时显示不了 3D，换个浏览器试试';window.__showErr&&window.__showErr('WebGL 创建失败：'+e.message);throw e}
  const l=$('loading');if(l)l.remove();
  window.__mkStarted=1;
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
  if(shadows){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap}
  const scene=new THREE.Scene();scene.background=new THREE.Color(bg);
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(new RoomEnvironment(),env).texture;
  const camera=new THREE.PerspectiveCamera(fov,1,.05,80);
  const onResize=[];
  function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();for(const f of onResize)f()}
  addEventListener('resize',resize);
  return{renderer,scene,camera,onResize,resize,canvas};
}
export function keyLight(scene,{pos=[-2.5,4,6],intensity=2,box=3}={}){
  scene.add(new THREE.HemisphereLight(0xfff4ec,0xb08878,.8));
  const k=new THREE.DirectionalLight(0xfff0e0,intensity);k.position.set(...pos);k.castShadow=true;k.shadow.mapSize.set(1024,1024);
  Object.assign(k.shadow.camera,{left:-box,right:box,top:box,bottom:-box,near:.5,far:30});k.shadow.bias=-.0006;k.shadow.normalBias=.02;
  scene.add(k);
  const r=new THREE.DirectionalLight(0xffe2d6,.7);r.position.set(3,-1,2);scene.add(r);
  return k;
}

/* ---------- sound ---------- */
let AC=null,master=null,noiseBuf=null;
export function audio(){
  if(AC){if(AC.state==='suspended')AC.resume();return AC}
  try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return null}
  master=AC.createGain();master.gain.value=muteStore.data.muted?0:.9;master.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);
  const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const o=AC.createOscillator(),g=AC.createGain();g.gain.value=0;o.connect(g).connect(master);o.start();o.stop(AC.currentTime+.02);
  return AC;
}
export function noiseLoop(type,f,q){
  // returns {set(vol,freq)} ; created lazily once audio exists
  let g=null,fl=null;
  const ensure=()=>{if(g||!AC)return;const n=AC.createBufferSource();n.buffer=noiseBuf;n.loop=true;fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;g=AC.createGain();g.gain.value=0;n.connect(fl).connect(g).connect(master);n.start()};
  return{set(v,freq){ensure();if(!g)return;g.gain.setTargetAtTime(v,AC.currentTime,.04);if(freq)fl.frequency.setTargetAtTime(freq,AC.currentTime,.05)}};
}
export function tone(type,f0,f1,dur,vol,delay=0){if(!AC)return;const t=AC.currentTime+delay;const o=AC.createOscillator(),g=AC.createGain();o.type=type;
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur*.8);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02)}
export function burst(vol,freq=1200,dur=.06,type='lowpass',delay=0){if(!AC)return;const t=AC.currentTime+delay;const n=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();n.buffer=noiseBuf;
  fl.type=type;fl.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);n.connect(fl).connect(g).connect(master);n.start(t,Math.random()*1.5);n.stop(t+dur+.02)}
export function crackle(n=6,vol=.3,spread=.12){for(let i=0;i<n;i++)burst(vol*(.4+Math.random()*.6),2000+Math.random()*4000,.012+Math.random()*.02,'highpass',Math.random()*spread)}
export const chime=()=>[523,659,784,1047,1319].forEach((f,i)=>tone('sine',f,f,.5,.2,i*.08));
export function buzz(ms){try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}}
export function soundButton(btn){
  const icon=()=>{btn.innerHTML=`<svg viewBox="0 0 24 24">${muteStore.data.muted?'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>':'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`};
  icon();btn.onclick=()=>{muteStore.data.muted=!muteStore.data.muted;muteStore.save();icon();audio();if(master)master.gain.value=muteStore.data.muted?0:.9};
}

/* ---------- HUD ---------- */
export function floatText(x,y,text,bad){const d=document.createElement('div');d.className='float'+(bad?' bad':'');d.textContent=text;
  d.style.left=x+'px';d.style.top=(y-34)+'px';document.body.appendChild(d);setTimeout(()=>d.remove(),1150)}
export function toScreen(v,obj,camera){const t=v.clone();if(obj)obj.localToWorld(t);t.project(camera);return[(t.x+1)/2*innerWidth,(1-t.y)/2*innerHeight]}
export function tray(el,tools,onPick){
  el.innerHTML=tools.map(([id,name,svg],i)=>`<button class="tool" data-t="${id}"><i>${i+1}</i><svg viewBox="0 0 24 24">${svg}</svg>${name}</button>`).join('');
  const set=t=>{for(const b of el.querySelectorAll('.tool'))b.classList.toggle('on',b.dataset.t===t);onPick(t)};
  el.addEventListener('click',e=>{const b=e.target.closest('.tool');if(b){audio();set(b.dataset.t);burst(.15,3000,.03)}});
  addEventListener('keydown',e=>{const n=+e.key;if(n>=1&&n<=tools.length)set(tools[n-1][0])});
  return set;
}

/* ---------- pointer input (one finger = tool, two fingers = rotate) ---------- */
export const touchLift=ev=>ev.pointerType==='touch'?Math.min(80,innerHeight*.09):0;
export function pointerInput(canvas,{down,move,up,rotate}){
  const pts=new Map();let rot=null;
  const cen=()=>{let x=0,y=0;for(const p of pts.values()){x+=p.x;y+=p.y}return{x:x/pts.size,y:y/pts.size}};
  canvas.addEventListener('pointerdown',ev=>{ev.preventDefault();try{canvas.setPointerCapture(ev.pointerId)}catch(e){}audio();
    pts.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if(rotate&&(pts.size>=2||ev.button===2)){up&&up();rot={c:cen()};rotate.start&&rotate.start();return}
    down&&down(ev.clientX,ev.clientY-touchLift(ev))});
  canvas.addEventListener('pointermove',ev=>{if(!pts.has(ev.pointerId))return;pts.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if(rot){const c=cen();rotate.move((c.x-rot.c.x)/innerWidth,(c.y-rot.c.y)/innerHeight);return}
    move&&move(ev.clientX,ev.clientY-touchLift(ev))});
  const end=ev=>{if(!pts.has(ev.pointerId))return;pts.delete(ev.pointerId);if(rot){if(!pts.size)rot=null;return}up&&up()};
  addEventListener('pointerup',end);addEventListener('pointercancel',end);
  canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  canvas.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
}
export function raycaster(camera){const r=new THREE.Raycaster(),n=new THREE.Vector2();
  return(cx,cy,objs,recursive=false)=>{n.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);r.setFromCamera(n,camera);return r.intersectObjects(objs,recursive)[0]||null}}

export function loop(fn){let last=performance.now();const f=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;fn(dt,now/1000);requestAnimationFrame(f)};requestAnimationFrame(f)}

export function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}

/* ---------- deformable heightfield skin with paint layers ---------- */
// opts: {w,h,segX,segY,y0,height(x,y),color(x,y,c),layers:['warm','red',...], ov:512, mat:{}}
export function makeSkin(o){
  const {w,h,segX,segY,y0=-h/2}=o,RW=segX+1;
  const geo=new THREE.PlaneGeometry(w,h,segX,segY);geo.translate(0,y0+h/2,0);
  const pos=geo.attributes.position,NV=pos.count;
  for(let i=0;i<NV;i++)pos.setZ(i,o.height(pos.getX(i),pos.getY(i)));
  geo.computeVertexNormals();
  const basePos=Float32Array.from(pos.array),baseNor=Float32Array.from(geo.attributes.normal.array),nrm=geo.attributes.normal.array;
  const col=new Float32Array(NV*3),c=new THREE.Color();
  for(let i=0;i<NV;i++){o.color(pos.getX(i),pos.getY(i),c);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  // paint layers: multiply layers then normal layers on top
  const OV=o.ov||512;const mkC=()=>{const cv=document.createElement('canvas');cv.width=cv.height=OV;return cv};
  const out=mkC(),outX=out.getContext('2d');const L={};
  for(const [name,mode] of o.layers||[]){const cv=mkC();L[name]={cv,x:cv.getContext('2d'),mode}}
  const tex=new THREE.CanvasTexture(out);tex.colorSpace=THREE.SRGBColorSpace;let dirty=true;
  const toC=(x,y)=>[(x+w/2)/w*OV,(1-(y-y0)/h)*OV];
  function blob(name,x,y,rad,rgb,a,op){const X=L[name].x;const[cx,cy]=toC(x,y),r=Math.max(1,rad/w*OV);
    X.globalCompositeOperation=op||'source-over';const g=X.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);
    X.fillStyle=g;X.beginPath();X.arc(cx,cy,r,0,7);X.fill();X.globalCompositeOperation='source-over';dirty=true}
  function stroke(name,pts,width,css){const X=L[name].x;X.strokeStyle=css;X.lineWidth=width/w*OV;X.lineCap='round';X.lineJoin='round';X.beginPath();
    pts.forEach(([x,y],i)=>{const[cx,cy]=toC(x,y);i?X.lineTo(cx,cy):X.moveTo(cx,cy)});X.stroke();dirty=true}
  function compose(){outX.globalCompositeOperation='source-over';outX.fillStyle='#fff';outX.fillRect(0,0,OV,OV);
    for(const k in L){outX.globalCompositeOperation=L[k].mode;outX.drawImage(L[k].cv,0,0)}outX.globalCompositeOperation='source-over';tex.needsUpdate=true;dirty=false}
  function erase(name,pts,width){const X=L[name].x;X.globalCompositeOperation='destination-out';stroke(name,pts,width,'rgba(0,0,0,1)');X.globalCompositeOperation='source-over'}
  function clear(name){L[name].x.clearRect(0,0,OV,OV);dirty=true}
  function clearLayers(){for(const k in L)L[k].x.clearRect(0,0,OV,OV);dirty=true}
  const mat=new THREE.MeshPhysicalMaterial(Object.assign({vertexColors:true,map:tex,roughness:.5,clearcoat:.2,clearcoatRoughness:.4,sheen:.5,sheenColor:new THREE.Color('#ffc4b0'),sheenRoughness:.6,envMapIntensity:.55},o.mat||{}));
  const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;
  // displacement
  const disp=new Float32Array(NV),mark=new Uint8Array(NV);let prevT=[],curT=[];
  function forVerts(x,y,rad,cb){const cs=w/segX,rs=h/segY,gx=Math.round((x+w/2)/cs),gy=Math.round((y0+h-y)/rs),sx=Math.ceil(rad/cs),sy=Math.ceil(rad/rs);
    for(let yy=Math.max(0,gy-sy);yy<=Math.min(segY,gy+sy);yy++)for(let xx=Math.max(0,gx-sx);xx<=Math.min(segX,gx+sx);xx++){
      const k=yy*RW+xx,d=Math.hypot(basePos[k*3]-x,basePos[k*3+1]-y);if(d<rad)cb(k,d)}}
  function addD(k,v){if(!mark[k]){mark[k]=1;curT.push(k)}disp[k]+=v}
  function push(x,y,rad,f){forVerts(x,y,rad,(k,d)=>addD(k,f(d)))}
  function vNormal(k){const a=pos.array,xx=k%RW,yy=(k-xx)/RW;
    const l=yy*RW+Math.max(0,xx-1),r=yy*RW+Math.min(segX,xx+1),u=Math.max(0,yy-1)*RW+xx,d=Math.min(segY,yy+1)*RW+xx;
    const ax=a[r*3]-a[l*3],ay=a[r*3+1]-a[l*3+1],az=a[r*3+2]-a[l*3+2],bx=a[u*3]-a[d*3],by=a[u*3+1]-a[d*3+1],bz=a[u*3+2]-a[d*3+2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const n=Math.hypot(nx,ny,nz)||1;nrm[k*3]=nx/n;nrm[k*3+1]=ny/n;nrm[k*3+2]=nz/n}
  function flush(){
    if(dirty)compose();
    if(!prevT.length&&!curT.length)return;const a=pos.array;
    for(const k of prevT)if(!mark[k]){for(let j=0;j<3;j++){a[k*3+j]=basePos[k*3+j];nrm[k*3+j]=baseNor[k*3+j]}}
    for(const k of curT){const v=disp[k];for(let j=0;j<3;j++)a[k*3+j]=basePos[k*3+j]+baseNor[k*3+j]*v}
    for(const k of curT)vNormal(k);
    for(const k of curT){disp[k]=0;mark[k]=0}
    prevT=curT;curT=[];pos.needsUpdate=true;geo.attributes.normal.needsUpdate=true}
  function normalAt(x,y){const e=.004,hx=(o.height(x+e,y)-o.height(x-e,y))/(2*e),hy=(o.height(x,y+e)-o.height(x,y-e))/(2*e);return new THREE.Vector3(-hx,-hy,1).normalize()}
  return{mesh,mat,geo,blob,stroke,erase,clear,clearLayers,push,flush,normalAt,height:o.height,forVerts};
}
export function bumpTex(seed=5,rep=9,dots=700){
  return canvasTex(512,512,(c,s)=>{c.fillStyle='#808080';c.fillRect(0,0,s,s);const R=rngOf(seed);
    for(let i=0;i<9000;i++){const v=110+R()*40|0;c.fillStyle=`rgba(${v},${v},${v},.35)`;c.fillRect(R()*s,R()*s,2,2)}
    for(let i=0;i<dots;i++){c.fillStyle='rgba(40,40,40,.5)';c.beginPath();c.arc(R()*s,R()*s,.8+R()*1.1,0,7);c.fill()}},false);
}
export function wrapRepeat(t,r){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(r,r);return t}
export function ringUI(){const el=$('ring'),arc=$('ringArc');
  return{show(p,x,y,t=0){el.style.transform=`translate(${x}px,${y}px)`;el.style.opacity=1;
    const col=p<.22?'#B49A90':p<.7?'#4FB08F':p<.86?'#F0B43C':((t*12)%2<1?'#E0604F':'#FF8A7A');arc.setAttribute('stroke',col);arc.setAttribute('stroke-dasharray',`${(clamp(p,0,1)*201).toFixed(1)} 999`)},
    hide(){el.style.opacity=0}}}
