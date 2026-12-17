import {THREE,$,clamp,lerp,sq,rngOf,setup,keyLight,audio,tone,burst,chime,buzz,soundButton,floatText,toScreen,tray,pointerInput,raycaster,loop,makeSkin,bumpTex,wrapRepeat,ringUI} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#E8D2C0');
keyLight(scene,{pos:[-2,4,6],box:2.6});
const world=new THREE.Group();scene.add(world);
const ring=ringUI();

/* ---------- chin surface ---------- */
function H(x,y){
  let z=1.1-.28*x*x-.05*y*y;
  z+=.22*Math.exp(-(x*x/.45+sq(y+.55)/.35));
  z+=.2*Math.exp(-(sq(x/.85)+sq((y-1.05)/.16)));
  z-=.07*Math.exp(-(sq(x/.9)+sq((y-.82)/.1)));
  return z;
}
const SKIN=new THREE.Color('#E2B191'),STUB=new THREE.Color('#C7A694'),LIP=new THREE.Color('#C9706A');
const skin=makeSkin({w:5,h:4.6,segX:200,segY:190,y0:-3.05,height:H,
  color:(x,y,c)=>{c.copy(SKIN);c.lerp(STUB,.45*clamp((.7-y)/.4,0,1)*Math.exp(-sq(x/2)));c.lerp(LIP,clamp(1.3*Math.exp(-(sq(x/.85)+sq((y-1.07)/.13))),0,.9))},
  layers:[['warm','multiply'],['red','multiply'],['ingrown','multiply']],
  mat:{bumpMap:wrapRepeat(bumpTex(7,8,500),8),bumpScale:.8}});
world.add(skin.mesh);
scene.fog=new THREE.Fog('#E8D2C0',1,2);

/* ---------- hairs ---------- */
const MAXH=200;
const shaftGeo=new THREE.CylinderGeometry(1,1,1,6,1);shaftGeo.translate(0,.5,0);
const hairMat=new THREE.MeshStandardMaterial({color:'#1b1511',roughness:.45});
const inst=new THREE.InstancedMesh(shaftGeo,hairMat,MAXH);inst.castShadow=true;world.add(inst);
const UP=new THREE.Vector3(0,1,0),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),s3=new THREE.Vector3();
let hairs=[],ingrown=[],plucked=0,broken=0,longest=0,seed=1,flies=[],doneShown=false;

function makeHair(P,n,R,len){
  let t=new THREE.Vector3(0,-1,0);t.addScaledVector(n,-t.dot(n)).normalize();
  t.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(n,(R()-.5)*1.1));
  const dir=t.multiplyScalar(.72).addScaledVector(n,.7).normalize();
  return{i:hairs.length,P,n,dir,len,r:.007+R()*.005,root:.09+R()*.08,soft:0,state:0,stub:false};
}
function grow(){
  const R=rngOf(seed++*977);
  hairs=[];ingrown=[];plucked=0;broken=0;longest=0;doneShown=false;
  for(const f of flies)world.remove(f.m);flies=[];
  skin.clearLayers();
  let tries=0;
  while(hairs.length<120&&tries<20000){tries++;
    const x=lerp(-1.7,1.7,R()),y=lerp(-1.8,.68,R());
    const n=skin.normalAt(x,y);if(n.z<.4)continue;
    const P=new THREE.Vector3(x,y,H(x,y));
    if(hairs.some(h=>h.P.distanceTo(P)<.085))continue;
    hairs.push(makeHair(P,n,R,.05+R()*.16));
  }
  for(let k=0;k<6;k++){const x=lerp(-1.3,1.3,R()),y=lerp(-1.5,.4,R());const a=R()*Math.PI;
    const pts=[];for(let j=0;j<6;j++){const s=(j/5-.5)*.28;pts.push([x+Math.cos(a)*s+Math.sin(j*.9)*.02,y+Math.sin(a)*s+Math.cos(j*.9)*.02])}
    ingrown.push({pts,x,y,prog:0})}
  drawIngrown();
  for(const h of hairs)setInst(h);inst.count=hairs.length;inst.instanceMatrix.needsUpdate=true;
  hud();setHint('先用热毛巾敷一敷，胡子更好拔');
}
function drawIngrown(){skin.clear('ingrown');
  for(const g of ingrown){skin.stroke('ingrown',g.pts,.05,'rgba(200,120,110,.25)');skin.stroke('ingrown',g.pts,.022,'rgba(70,55,50,.8)')}
}
function setInst(h){
  if(h.state!==0){m4.makeScale(0,0,0)}
  else{q.setFromUnitVectors(UP,h.dir);m4.compose(h.P,q,s3.set(h.r,h.len,h.r))}
  inst.setMatrixAt(h.i,m4);
}

/* ---------- grabbed hair mesh ---------- */
const bulbMat=new THREE.MeshPhysicalMaterial({color:'#f4eee2',roughness:.25,transmission:.3,transparent:true,opacity:.92});
const rootMat=new THREE.MeshStandardMaterial({color:'#5a463c',roughness:.5});
function hairMesh(h){
  const g=new THREE.Group();
  const shaft=new THREE.Mesh(shaftGeo,hairMat);shaft.scale.set(h.r,h.len,h.r);g.add(shaft);
  const root=new THREE.Mesh(shaftGeo,rootMat);root.scale.set(h.r*.9,h.root,h.r*.9);root.position.y=-h.root;g.add(root);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),bulbMat);bulb.scale.set(h.r*2.1,h.r*3.2,h.r*2.1);bulb.position.y=-h.root;g.add(bulb);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});
  g.quaternion.setFromUnitVectors(UP,h.dir);g.position.copy(h.P);world.add(g);return g;
}

/* ---------- tools ---------- */
const metal=new THREE.MeshStandardMaterial({color:'#dfe4e8',metalness:1,roughness:.22});
const tweezer=new THREE.Group();
for(const s of[-1,1]){const b=new THREE.Mesh(new THREE.BoxGeometry(.025,.01,1.2),metal);b.position.set(s*.022,0,.6);b.rotation.y=s*.035;tweezer.add(b)}
tweezer.visible=false;world.add(tweezer);
const needle=new THREE.Group();
{const n=new THREE.Mesh(new THREE.CylinderGeometry(.006,.012,1,10),metal);n.rotation.x=Math.PI/2;n.position.z=.5;needle.add(n);
 const h=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.4,14),new THREE.MeshStandardMaterial({color:'#5fb8a0',roughness:.5}));h.rotation.x=Math.PI/2;h.position.z=1.1;needle.add(h)}
needle.visible=false;world.add(needle);
const towel=new THREE.Mesh(new THREE.BoxGeometry(.8,.55,.14,6,4,1),new THREE.MeshStandardMaterial({color:'#fbf7f2',roughness:1}));
towel.visible=false;world.add(towel);
const TOOLS=[
  ['towel','热毛巾','<path d="M5 7h14v10H5z"/><path d="M5 11h14"/><path d="M9 3c-1 1 1 2 0 3M13 3c-1 1 1 2 0 3"/>'],
  ['tweezer','镊子','<path d="M9 3l2 18M15 3l-2 18"/><path d="M9 3h6"/>'],
  ['needle','挑针','<path d="M5 19L17 7"/><path d="M17 7l3-3"/><circle cx="6" cy="18" r="1.5"/>'],
];
const HINT={towel:'在下巴上来回敷，胡子会变软',tweezer:'夹住一根，顺着它长的方向拉；方向反了会断',needle:'沿着皮肤下面的弯弯黑线来回挑，把倒长的毛挑出来'};
let tool='tweezer';
const pick=tray($('tray'),TOOLS,t=>{tool=t;setHint(HINT[t])});
function setHint(t){$('hint').textContent=t}
function hud(){$('aN').textContent=plucked;$('bN').textContent=broken}
function place(obj,x,y,lift=0){const n=skin.normalAt(x,y);obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);obj.position.set(x,y,H(x,y)).addScaledVector(n,lift);obj.visible=true}

/* ---------- input ---------- */
const hit=raycaster(camera);
let act=null,yaw=0,pitch=0,tYaw=0,tPitch=0,rot0=null;
function local(cx,cy){const h=hit(cx,cy,[skin.mesh]);return h?world.worldToLocal(h.point.clone()):null}
pointerInput(canvas,{
  down(cx,cy){
    const lp=local(cx,cy);if(!lp)return;
    if(tool==='tweezer'){
      let best=null,bd=.13;
      for(const h of hairs){if(h.state)continue;const tip=h.P.clone().addScaledVector(h.dir,h.len);
        const d=Math.min(Math.hypot(h.P.x-lp.x,h.P.y-lp.y),Math.hypot(tip.x-lp.x,tip.y-lp.y));if(d<bd){bd=d;best=h}}
      if(!best){setHint('要夹在一根胡子上');return}
      best.state=1;setInst(best);inst.instanceMatrix.needsUpdate=true;
      act={t:'pull',h:best,mesh:hairMesh(best),x0:cx,y0:cy,lx:cx,ly:cy,lt:performance.now(),speed:0,ten:0,e:0};
      burst(.25,4000,.03);return;
    }
    act={t:tool,lp,prev:lp.clone()};
  },
  move(cx,cy){
    if(!act)return;
    if(act.t==='pull'){
      const now=performance.now(),dt=Math.max(8,now-act.lt)/1000;act.speed=lerp(act.speed,Math.hypot(cx-act.lx,cy-act.ly)/dt,.3);act.lx=cx;act.ly=cy;act.lt=now;
      if(act.out){act.cx=cx;act.cy=cy;return}
      const h=act.h,[bx,by]=toScreen(h.P,world,camera),[tx,ty]=toScreen(h.P.clone().addScaledVector(h.dir,.3),world,camera);
      let sx=tx-bx,sy=ty-by;const sl=Math.hypot(sx,sy)||1;sx/=sl;sy/=sl;
      const dx=cx-act.x0,dy=cy-act.y0,dist=Math.hypot(dx,dy);
      const align=dist>4?(dx*sx+dy*sy)/dist:1;
      const thr=150*(1-.45*h.soft)*(h.r/.011)*(h.stub?1.4:1);
      act.ten=Math.max(0,dist*align)/thr;
      if(dist>70&&align<.15){snap(h,'方向反了，胡子断在里面了');return}
      if(act.ten>=1){extract(cx,cy)}
      return;
    }
    const lp=local(cx,cy);if(lp)act.lp=lp;
  },
  up(){
    if(act&&act.t==='pull'&&!act.out){world.remove(act.mesh);act.h.state=0;setInst(act.h);inst.instanceMatrix.needsUpdate=true}
    if(act&&act.out){act.fly=true;return}
    act=null;
  },
  rotate:{start(){rot0=[tYaw,tPitch]},move(dx,dy){tYaw=clamp(rot0[0]+dx*2,-.7,.7);tPitch=clamp(rot0[1]+dy*1.4,-.4,.4)}}
});
function snap(h,msg){
  world.remove(act.mesh);act=null;broken++;
  h.state=0;h.stub=true;h.len=.025;setInst(h);inst.instanceMatrix.needsUpdate=true;
  skin.blob('red',h.P.x,h.P.y,.1,'230,90,80',.4);
  burst(.5,5000,.02,'highpass');tone('square',900,300,.05,.08);
  const[x,y]=toScreen(h.P,world,camera);floatText(x,y,'断了！',true);buzz(30);setHint(msg);hud();
}
function extract(cx,cy){
  const h=act.h;act.out=true;act.outT=0;act.cx=cx;act.cy=cy;
  plucked++;if(h.root>longest)longest=h.root;
  tone('sine',260,900,.09,.4);burst(.3,1500,.05);buzz(15);
  if(act.speed>2600){skin.blob('red',h.P.x,h.P.y,.12,'230,90,80',.3);setHint('猛一拽会红，慢慢用力更舒服')}
  else skin.blob('red',h.P.x,h.P.y,.05,'230,110,100',.15);
  const[x,y]=toScreen(h.P,world,camera);
  if(h.root>.14||plucked%10===0)floatText(x,y,h.root>.14?'连根拔起！':`${plucked} 根`);
  h.state=2;hud();
}

/* ---------- loop ---------- */
function frame(dt,t){
  let ten=null;
  tweezer.visible=needle.visible=towel.visible=false;
  if(act){
    if(act.t==='pull'){
      const h=act.h;
      if(!act.out){
        // skin tents up around the root while pulling
        skin.push(h.P.x,h.P.y,.12,d=>act.ten*.07*Math.exp(-sq(d/.045)));
        act.e=act.ten*.012;act.mesh.position.copy(h.P).addScaledVector(h.dir,act.e+act.ten*.06*h.dir.dot(h.n));
        ten=act.ten;
      }else{
        act.outT+=dt;const k=Math.min(1,act.outT/.12);
        act.mesh.position.copy(h.P).addScaledVector(h.dir,lerp(0,h.root+.03,k)+.06);
        if(act.fly||act.outT>.9){flies.push({m:act.mesh,v:new THREE.Vector3(1.2,1.6,1),av:(Math.random()-.5)*8,t:0});act=null}
      }
      if(act){const tip=act.mesh.position.clone().addScaledVector(act.h.dir,act.h.len*.8);tweezer.visible=true;
        tweezer.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),act.h.dir.clone().multiplyScalar(-1).add(new THREE.Vector3(0,0,1.4)).normalize());tweezer.position.copy(tip)}
    }else{
      const lp=act.lp,mv=Math.hypot(lp.x-act.prev.x,lp.y-act.prev.y);act.prev=lp.clone();
      if(act.t==='towel'){
        for(const h of hairs)if(Math.hypot(h.P.x-lp.x,h.P.y-lp.y)<.42)h.soft=Math.min(1,h.soft+dt*(1+mv*8));
        skin.blob('warm',lp.x,lp.y,.45,'255,205,190',Math.min(.06,.02+mv*.25));place(towel,lp.x,lp.y,.08);
      }else if(act.t==='needle'){
        place(needle,lp.x,lp.y,0);
        for(const g of ingrown){const near=g.pts.some(([x,y])=>Math.hypot(x-lp.x,y-lp.y)<.08);if(!near)continue;
          g.prog+=mv*3;skin.push(lp.x,lp.y,.06,d=>-.012*Math.exp(-sq(d/.03)));
          if(g.prog>=1){liftIngrown(g)}}
      }
    }
  }
  if(ten!==null){const[x,y]=toScreen(act.h.P,world,camera);ring.show(ten,x,y,t)}else ring.hide();
  for(const f of flies){f.t+=dt;f.v.y-=3*dt;f.m.position.addScaledVector(f.v,dt);f.m.rotation.z+=f.av*dt;f.m.traverse(o=>{if(o.material&&o.material.transparent)o.material.opacity=clamp(1-f.t,0,1)})}
  flies=flies.filter(f=>{if(f.t>1.2){world.remove(f.m);return false}return true});
  if(!doneShown&&hairs.length&&hairs.every(h=>h.state===2)&&!ingrown.length){doneShown=true;chime();floatText(innerWidth/2,innerHeight*.35,'下巴光溜溜！');setHint(`全部拔完，最长的根 ${(longest*10).toFixed(1)} mm。点右上角再长一茬`)}
  yaw=lerp(yaw,tYaw,.12);pitch=lerp(pitch,tPitch,.12);world.rotation.set(pitch,yaw,0);
  skin.flush();
  renderer.render(scene,camera);
}
function liftIngrown(g){
  ingrown.splice(ingrown.indexOf(g),1);drawIngrown();
  const[x,y]=g.pts[g.pts.length-1];const n=skin.normalAt(x,y);const R=rngOf(Math.random()*1e9);
  const h=makeHair(new THREE.Vector3(x,y,H(x,y)),n,R,.14);hairs.push(h);setInst(h);inst.count=hairs.length;inst.instanceMatrix.needsUpdate=true;
  tone('sine',500,1200,.1,.25);const[sx,sy]=toScreen(h.P,world,camera);floatText(sx,sy,'挑出来了！');setHint('挑出来的毛换镊子拔掉');
}

/* ---------- camera ---------- */
const TARGET=new THREE.Vector3(0,-.5,1);
onResize.push(()=>{const th=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const d=Math.max(1.45/th,1.55/(th*camera.aspect));
  camera.position.set(0,TARGET.y-d*.18,TARGET.z+d);camera.lookAt(TARGET);scene.fog.near=d-.5;scene.fog.far=d+4});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();grow()};
pick('tweezer');grow();
loop(frame);
