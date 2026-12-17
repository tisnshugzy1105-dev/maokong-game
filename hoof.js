import {THREE,$,clamp,lerp,sq,rngOf,setup,keyLight,audio,tone,burst,crackle,chime,buzz,soundButton,floatText,tray,pointerInput,raycaster,loop,noiseLoop,bumpTex,wrapRepeat} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#E6D9C4',{fov:32});
keyLight(scene,{pos:[-2,3,6],box:2.4,intensity:2.3});
const world=new THREE.Group();scene.add(world);

/* ---------- hoof sole: two claws seen from below ---------- */
const W=3.2,HH=3.4,SX=170,SY=180,RW=SX+1;
const CL=[[-.56,0,.5,.98],[.56,0,.5,.98]];
function inClaw(x,y){for(const[cx,cy,rx,ry]of CL){const d=sq((x-cx)/rx)+sq((y-cy)/ry);if(d<1)return 1-d}return -1}
function claw(x,y){let m=-9;for(const[cx,cy,rx,ry]of CL){m=Math.max(m,1-(sq((x-cx)/rx)+sq((y-cy)/ry)))}return m}
function base(x,y){const k=claw(x,y);if(k<0)return lerp(.05,-.25,clamp(-k*5,0,1));return .34*Math.sqrt(k)+.05}
const geo=new THREE.PlaneGeometry(W,HH,SX,SY),pos=geo.attributes.position,NV=pos.count;
const T=new Float32Array(NV),B=new Float32Array(NV),inside=new Uint8Array(NV);
const noise=(x,y)=>.5+.25*Math.sin(x*7.1+y*3.3)+.15*Math.sin(x*13-y*9)+.1*Math.cos(y*17+x*2);
let R0=rngOf(3);
function initHoof(){
  R0=rngOf(Math.random()*1e9|0);const off=R0()*10;
  for(let i=0;i<NV;i++){const x=pos.getX(i),y=pos.getY(i);B[i]=base(x,y);const k=inClaw(x,y);inside[i]=k>0?1:0;
    T[i]=k>0?clamp(.22+.2*noise(x+off,y)+.12*(1-k),0,.6):0;pos.setZ(i,B[i]+T[i]*.35)}
  geo.computeVertexNormals();colorAll();pos.needsUpdate=true;
}
const BGC=new THREE.Color('#E6D9C4'),C_CLEAN=new THREE.Color('#EEDFC4'),C_PINK=new THREE.Color('#E9C3A8'),C_TAN=new THREE.Color('#B48C5E'),C_DIRT=new THREE.Color('#3E3324'),C_MOSS=new THREE.Color('#5d5a3a'),C_SKIN=new THREE.Color('#5a4636'),C_WALL=new THREE.Color('#2f2820');
const col=new Float32Array(NV*3);geo.setAttribute('color',new THREE.BufferAttribute(col,3));
const tc=new THREE.Color();
function colorOf(i){const x=pos.getX(i),y=pos.getY(i);
  if(!inside[i]){const r=Math.hypot(x/1.15,y/1.25);return tc.copy(C_SKIN).lerp(BGC,clamp((r-1)/.35,0,1))}
  const k=inClaw(x,y),t=T[i];
  if(k<.12)return tc.copy(C_WALL).lerp(C_TAN,.3);
  tc.copy(C_CLEAN).lerp(C_PINK,clamp(k*1.2-.3,0,.6));
  if(t>.06)tc.lerp(C_TAN,clamp((t-.06)/.1,0,1));
  if(t>.17){const mix=tc.clone();mix.copy(C_DIRT).lerp(C_MOSS,clamp((noise(x*3.1+1,y*2.7)-.5)*3,0,1)*.4);tc.lerp(mix,clamp((t-.17)/.08,0,1))}
  return tc}
function colorAll(){for(let i=0;i<NV;i++){const c=colorOf(i);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}geo.attributes.color.needsUpdate=true}
const mat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.7,clearcoat:.1,bumpMap:wrapRepeat(bumpTex(11,6,200),6),bumpScale:1.2,envMapIntensity:.5});
const hoof=new THREE.Mesh(geo,mat);hoof.receiveShadow=true;hoof.castShadow=true;world.add(hoof);
scene.fog=new THREE.Fog('#E6D9C4',1,2);
const nrm=geo.attributes.normal.array;
function vNormal(k){const a=pos.array,xx=k%RW,yy=(k-xx)/RW;
  const l=yy*RW+Math.max(0,xx-1),r=yy*RW+Math.min(SX,xx+1),u=Math.max(0,yy-1)*RW+xx,d=Math.min(SY,yy+1)*RW+xx;
  const ax=a[r*3]-a[l*3],ay=a[r*3+1]-a[l*3+1],az=a[r*3+2]-a[l*3+2],bx=a[u*3]-a[d*3],by=a[u*3+1]-a[d*3+1],bz=a[u*3+2]-a[d*3+2];
  let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const n=Math.hypot(nx,ny,nz)||1;nrm[k*3]=nx/n;nrm[k*3+1]=ny/n;nrm[k*3+2]=nz/n}
function forVerts(x,y,rad,cb){const cs=W/SX,rs=HH/SY,gx=Math.round((x+W/2)/cs),gy=Math.round((HH/2-y)/rs),sx=Math.ceil(rad/cs),sy=Math.ceil(rad/rs);
  for(let yy=Math.max(0,gy-sy);yy<=Math.min(SY,gy+sy);yy++)for(let xx=Math.max(0,gx-sx);xx<=Math.min(SX,gx+sx);xx++){const k=yy*RW+xx,d=Math.hypot(pos.getX(k)-x,pos.getY(k)-y);if(d<rad)cb(k,d)}}
function shave(x,y,rad,amt,floor){
  let removed=0,dirty=0;const touched=[];
  forVerts(x,y,rad,(k,d)=>{if(!inside[k])return;const f=1-sq(d/rad);const take=Math.min(Math.max(0,T[k]-floor),amt*f);if(take<=0)return;
    if(T[k]>.17)dirty+=take;T[k]-=take;removed+=take;pos.setZ(k,B[k]+T[k]*.35);touched.push(k)});
  for(const k of touched){vNormal(k);const c=colorOf(k);col[k*3]=c.r;col[k*3+1]=c.g;col[k*3+2]=c.b}
  if(touched.length){pos.needsUpdate=true;geo.attributes.normal.needsUpdate=true;geo.attributes.color.needsUpdate=true}
  return{removed,dirty};
}
function cleanPct(){let n=0,c=0;for(let i=0;i<NV;i++)if(inside[i]&&inClaw(pos.getX(i),pos.getY(i))>.12){n++;if(T[i]<.17)c++}return n?c/n:0}

/* ---------- chips ---------- */
const chips=[];
function chip(x,y,dirty,dir){
  if(chips.length>60){const c=chips.shift();world.remove(c.m)}
  const g=new THREE.TorusGeometry(.06+Math.random()*.05,.022,6,20,Math.PI*(1.2+Math.random()*.9));
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:dirty?(Math.random()<.5?C_DIRT:C_MOSS):C_TAN,roughness:.8}));
  m.scale.set(1,1,.35+Math.random()*.4);m.castShadow=true;m.position.set(x,y,base(x,y)+.2);world.add(m);
  chips.push({m,v:new THREE.Vector3(dir.x*.5+(Math.random()-.5)*.6,dir.y*.3+(Math.random()-.5)*.4,1.4+Math.random()),av:new THREE.Vector3(Math.random()*8,Math.random()*8,Math.random()*8),t:0});
}

/* ---------- tools ---------- */
const steel=new THREE.MeshStandardMaterial({color:'#e2e6ea',metalness:1,roughness:.2});
const knife=new THREE.Group();
{const blade=new THREE.Mesh(new THREE.TorusGeometry(.12,.014,8,24,Math.PI*1.2),steel);blade.rotation.x=Math.PI/2;knife.add(blade);
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.7,10),steel);shaft.position.set(0,-.1,.4);shaft.rotation.x=.9;knife.add(shaft);
 const h=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.7,16),new THREE.MeshStandardMaterial({color:'#7a4a2a',roughness:.6}));h.position.set(0,-.4,.95);h.rotation.x=.9;knife.add(h);
 knife.traverse(o=>{if(o.isMesh)o.castShadow=true})}
knife.visible=false;world.add(knife);
const grinder=new THREE.Group();
{const disc=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.05,32),new THREE.MeshStandardMaterial({color:'#6d6a66',roughness:.9}));disc.rotation.x=Math.PI/2;disc.position.z=.05;grinder.add(disc);
 const body=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,.8,20),new THREE.MeshStandardMaterial({color:'#2f7f6a',roughness:.4}));body.rotation.x=Math.PI/2;body.position.z=.5;grinder.add(body);
 grinder.userData.disc=disc}
grinder.visible=false;world.add(grinder);
const TOOLS=[
  ['knife','修蹄刀','<path d="M6 18c4-2 8-6 10-12"/><path d="M16 6c2 0 3 1 3 3"/><path d="M4 20l3-3"/>'],
  ['grind','打磨','<circle cx="10" cy="14" r="6"/><circle cx="10" cy="14" r="1.5"/><path d="M14 10l6-6"/>'],
];
let tool='knife';
tray($('tray'),TOOLS,t=>{tool=t;setHint(t==='knife'?'顺着一个方向刮，一层层削掉脏壳':'按住来回磨，把表面磨平磨亮')});
function setHint(t){$('hint').textContent=t}
const grindSound=noiseLoop('bandpass',1400,2);
let chipsN=0;
function hud(){$('aN').textContent=Math.round(cleanPct()*100);$('bN').textContent=chipsN}

/* ---------- input ---------- */
const hit=raycaster(camera);
let act=null,yaw=0,tYaw=0,rot0=0,doneShown=false;
function local(cx,cy){const h=hit(cx,cy,[hoof]);return h?world.worldToLocal(h.point.clone()):null}
pointerInput(canvas,{
  down(cx,cy){const lp=local(cx,cy);if(!lp)return;act={lp,prev:lp.clone(),acc:0}},
  move(cx,cy){if(!act)return;const lp=local(cx,cy);if(lp)act.lp=lp},
  up(){act=null;grindSound.set(0)},
  rotate:{start(){rot0=tYaw},move(dx){tYaw=clamp(rot0+dx*2,-.6,.6)}}
});
function place(obj,x,y,lift){obj.visible=true;obj.position.set(x,y,base(x,y)+.35*.3+lift)}

function frame(dt,t){
  knife.visible=grinder.visible=false;
  if(act){
    const lp=act.lp,mv=Math.hypot(lp.x-act.prev.x,lp.y-act.prev.y),dir=new THREE.Vector2(lp.x-act.prev.x,lp.y-act.prev.y);act.prev=lp.clone();
    if(tool==='knife'){
      place(knife,lp.x,lp.y,.02);if(mv>1e-4)knife.rotation.z=Math.atan2(dir.y,dir.x)-Math.PI/2;
      if(mv>.003){const steps=Math.ceil(mv/.025);let r={removed:0,dirty:0};for(let s=1;s<=steps;s++){const q=shave(lerp(lp.x-dir.x,lp.x,s/steps),lerp(lp.y-dir.y,lp.y,s/steps),.13,mv/steps*.9,.02);r.removed+=q.removed;r.dirty+=q.dirty}act.acc+=r.removed;
        if(r.removed>0){if(Math.random()<.6)burst(.12+Math.min(.25,mv*3),900+Math.random()*900,.05,'bandpass');if(Math.random()<.3)crackle(2,.12,.03)}
        if(act.acc>.6){act.acc=0;chip(lp.x,lp.y,r.dirty>r.removed*.4,dir.normalize());chipsN++;tone('sine',300,180,.06,.08)}}
    }else{
      place(grinder,lp.x,lp.y,.02);grinder.userData.disc.rotation.y+=dt*40;
      const r=shave(lp.x,lp.y,.26,dt*.05+mv*.08,0.0);grindSound.set(.18,1200+Math.random()*400);
      if(r.removed>0&&Math.random()<.5)chip(lp.x+(Math.random()-.5)*.2,lp.y+(Math.random()-.5)*.2,false,new THREE.Vector2(Math.random()-.5,-1)),chips[chips.length-1].m.scale.multiplyScalar(.35);
      mat.clearcoat=Math.min(.6,mat.clearcoat+dt*.01);
    }
    if(Math.random()<dt*6)hud();
  }
  for(const c of chips){c.t+=dt;if(c.t<2){c.v.z-=5*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=c.av.x*dt;c.m.rotation.y+=c.av.y*dt;if(c.m.position.z<-.24){c.m.position.z=-.24;c.v.set(0,0,0);c.av.set(0,0,0)}}}
  if(!doneShown&&cleanPct()>.97){doneShown=true;chime();floatText(innerWidth/2,innerHeight*.35,'干干净净！');setHint('修好啦！点右上角换一只脏蹄子')}
  yaw=lerp(yaw,tYaw,.12);world.rotation.y=yaw;
  renderer.render(scene,camera);
}
onResize.push(()=>{const th=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const d=Math.max(1.45/th,1.45/(th*camera.aspect));
  camera.position.set(0,-d*.25,d);camera.lookAt(0,0,0);scene.fog.near=d-.3;scene.fog.far=d+3});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();for(const c of chips)world.remove(c.m);chips.length=0;chipsN=0;doneShown=false;mat.clearcoat=.1;initHoof();hud();setHint('顺着一个方向刮，一层层削掉脏壳')};
initHoof();hud();
loop(frame);
