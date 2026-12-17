import {THREE,$,clamp,lerp,sq,rngOf,setup,keyLight,audio,tone,burst,crackle,chime,buzz,soundButton,floatText,toScreen,tray,pointerInput,raycaster,loop,makeSkin,ringUI} from './kit.js';

const {scene,camera,renderer,onResize,resize,canvas}=setup('#CFE7F5',{fov:32});
keyLight(scene,{pos:[-2,-1,6],box:2.4,intensity:2.2});
const world=new THREE.Group();scene.add(world);

/* ---------- slime surface ---------- */
const RAD=1.45;
const lump=(x,y)=>.025*Math.sin(x*5.3+y*2.1)*Math.cos(y*4.7-x*1.3);
function dome(x,y){const r=Math.hypot(x,y);if(r>=RAD)return r>2.06?-.04:0;return .6*Math.pow(1-sq(r/RAD),.8)+lump(x,y)*(1-r/RAD)}
const PALETTES=[['#8FD3F4','#5FB4E8'],['#F7A8C9','#E77BA8'],['#B9E69A','#86CC63'],['#FFD27A','#F5A94A'],['#C8B5F5','#9C85E8']];
let pal=0;
function colorAt(x,y,c){const r=Math.hypot(x,y);const[a,b]=PALETTES[pal];
  if(r>=RAD)return c.set('#F7F4F0');c.set(a).lerp(new THREE.Color(b),clamp(r/RAD,0,1)*.7)}
const slime=makeSkin({w:4.6,h:4.6,segX:220,segY:220,height:dome,color:colorAt,
  layers:[],ov:64,
  mat:{roughness:.12,clearcoat:1,clearcoatRoughness:.08,sheen:.3,sheenColor:new THREE.Color('#ffffff'),envMapIntensity:1.1}});
world.add(slime.mesh);
function recolor(){const g=slime.geo,p=g.attributes.position,c=new THREE.Color(),col=g.attributes.color;
  for(let i=0;i<p.count;i++){colorAt(p.getX(i),p.getY(i),c);col.setXYZ(i,c.r,c.g,c.b)}col.needsUpdate=true}
// plate rim
{const pts=[];for(let i=0;i<=12;i++){const a=i/12*Math.PI;pts.push(new THREE.Vector2(1.95+.08*Math.sin(a),.08*(1-Math.cos(a))))}
 const rim=new THREE.Mesh(new THREE.LatheGeometry(pts,96),new THREE.MeshPhysicalMaterial({color:'#fbf8f4',roughness:.25,clearcoat:.6}));
 rim.rotation.x=Math.PI/2;rim.receiveShadow=true;rim.castShadow=true;world.add(rim)}

{const f=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:'#A9D2EA',roughness:.85}));f.position.z=-.002;f.receiveShadow=true;world.add(f)}
/* ---------- shell (crunchy crust): same surface, drawn on top with an alpha mask ---------- */
const SC=768,shellC=document.createElement('canvas');shellC.width=shellC.height=SC;const sx=shellC.getContext('2d');
const shellTex=new THREE.CanvasTexture(shellC);
const toC=(x,y)=>[(x+2.3)/4.6*SC,(1-(y+2.3)/4.6)*SC];
const shellMat=new THREE.MeshPhysicalMaterial({color:'#fffdf8',roughness:.35,clearcoat:.8,clearcoatRoughness:.2,transparent:true,alphaMap:shellTex,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const shellMesh=new THREE.Mesh(slime.geo,shellMat);world.add(shellMesh);
const SH=48,shellGrid=new Float32Array(SH*SH); // 1 = intact
let shellLeft=0,presses=0;
function glaze(){
  sx.fillStyle='#000';sx.fillRect(0,0,SC,SC);
  const[cx,cy]=toC(0,0);sx.fillStyle='#e6e6e6';sx.beginPath();sx.arc(cx,cy,RAD*.985/4.6*SC,0,7);sx.fill();
  for(let i=0;i<1400;i++){const a=Math.random()*7,r=Math.sqrt(Math.random())*RAD*.95;const[x,y]=toC(Math.cos(a)*r,Math.sin(a)*r);const v=200+Math.random()*55|0;sx.fillStyle=`rgb(${v},${v},${v})`;sx.fillRect(x,y,2,2)}
  shellTex.needsUpdate=true;
  for(let i=0;i<SH*SH;i++){const x=(i%SH)/(SH-1)*2*RAD-RAD,y=Math.floor(i/SH)/(SH-1)*2*RAD-RAD;shellGrid[i]=Math.hypot(x,y)<RAD*.97?1:0}
  shellLeft=shellGrid.reduce((a,b)=>a+b,0);
  burst(.3,6000,.25,'highpass');tone('sine',900,1400,.2,.08);hud();
}
const total=()=>shellGrid.reduce((a,b)=>a+b,0);
let shellTotal=1;
function crush(x,y,rad){ // returns how much new crust broke
  let n=0;const cell=2*RAD/(SH-1);
  for(let j=0;j<SH;j++)for(let i=0;i<SH;i++){const k=j*SH+i;if(!shellGrid[k])continue;const gx=i*cell-RAD,gy=j*cell-RAD;
    if(Math.hypot(gx-x,gy-y)<rad){shellGrid[k]=0;n++}}
  if(n){
    // broken patch with a jagged edge
    sx.fillStyle='#000';sx.beginPath();const k0=14;
    for(let i=0;i<=k0;i++){const a=i/k0*Math.PI*2,rr=rad*(.75+Math.random()*.45);const[px,py]=toC(x+Math.cos(a)*rr,y+Math.sin(a)*rr);i?sx.lineTo(px,py):sx.moveTo(px,py)}sx.fill();
    // cracks running out into the crust
    sx.strokeStyle='#000';sx.lineWidth=1.6;sx.lineCap='round';
    const k=4+Math.random()*4|0;
    for(let i=0;i<k;i++){let a=Math.random()*7,px=x+Math.cos(a)*rad*.9,py=y+Math.sin(a)*rad*.9;sx.beginPath();sx.moveTo(...toC(px,py));
      for(let s=0;s<6;s++){a+=(Math.random()-.5)*.9;px+=Math.cos(a)*.06;py+=Math.sin(a)*.06;sx.lineTo(...toC(px,py))}sx.stroke()}
    shellTex.needsUpdate=true;
  }
  return n;
}

/* ---------- shards ---------- */
const shardGeo=new THREE.BufferGeometry();
shardGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, .06,.01,0, .02,.05,0, 0,0,-.008, .06,.01,-.008, .02,.05,-.008],3));
shardGeo.setIndex([0,1,2, 3,5,4, 0,3,1, 1,3,4, 1,4,2, 2,4,5, 2,5,0, 0,5,3]);shardGeo.computeVertexNormals();
const shardMat=new THREE.MeshPhysicalMaterial({color:'#ffffff',roughness:.2,clearcoat:1,transparent:true,opacity:.92});
const shards=[];
for(let i=0;i<60;i++){const m=new THREE.Mesh(shardGeo,shardMat);m.visible=false;m.castShadow=true;world.add(m);shards.push({m,t:9,v:new THREE.Vector3(),av:new THREE.Vector3()})}
let shardI=0;
function spawnShards(x,y,n){
  for(let i=0;i<n;i++){const s=shards[shardI++%shards.length];const a=Math.random()*7,r=Math.random()*.25;
    s.m.position.set(x+Math.cos(a)*r,y+Math.sin(a)*r,dome(x,y)+.02);s.m.visible=true;s.t=0;
    s.v.set(Math.cos(a)*(.6+Math.random()),Math.sin(a)*(.6+Math.random()),1+Math.random()*1.5);
    s.av.set(Math.random()*12-6,Math.random()*12-6,Math.random()*12-6);s.m.scale.setScalar(.6+Math.random()*.9)}
}

/* ---------- springs (wobble after release) ---------- */
let waves=[];

/* ---------- tools ---------- */
const TOOLS=[
  ['press','按','<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5"/><path d="M11 11V5a1.5 1.5 0 0 1 3 0v6"/><path d="M14 11V7a1.5 1.5 0 0 1 3 0v6c0 4-2 7-6 7s-6-3-7-6l-1-3a1.5 1.5 0 0 1 3-1l1 2"/>'],
  ['pull','拉','<path d="M12 20V6"/><path d="M8 10l4-4 4 4"/><path d="M5 20c2-3 12-3 14 0"/>'],
  ['glaze','淋壳','<path d="M7 4h10l-2 5H9z"/><path d="M12 9v4"/><path d="M8 17c0 2 8 2 8 0s-2-3-4-4c-2 1-4 2-4 4z"/>'],
  ['color','换色','<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>'],
];
let tool='press';
const pick=tray($('tray'),TOOLS,t=>{
  if(t==='glaze'){glaze();setHint('新的一层脆壳，按下去听响');pick(tool);return}
  if(t==='color'){pal=(pal+1)%PALETTES.length;recolor();burst(.2,2500,.04);pick(tool);return}
  tool=t;setHint(t==='press'?'按下去，壳会咔嚓碎掉；多指一起按更爽':'按住往上拖，把粘粘拉起来');
});
function setHint(t){$('hint').textContent=t}
function hud(){$('aN').textContent=Math.round(100*(1-total()/shellTotal));$('bN').textContent=presses}

/* ---------- input ---------- */
const hit=raycaster(camera);
let act=null,yaw=0,tYaw=0,rot0=0;
function local(cx,cy){const h=hit(cx,cy,[slime.mesh]);return h?world.worldToLocal(h.point.clone()):null}
pointerInput(canvas,{
  down(cx,cy){const lp=local(cx,cy);if(!lp||Math.hypot(lp.x,lp.y)>RAD+.05)return;
    presses++;hud();
    if(tool==='press'){act={t:'press',x:lp.x,y:lp.y,p:0,cy}}
    else act={t:'pull',x:lp.x,y:lp.y,h:0,cy,c0:cy};
  },
  move(cx,cy){if(!act)return;
    if(act.t==='press'){const lp=local(cx,cy);if(lp&&Math.hypot(lp.x-act.x,lp.y-act.y)>.04){act.x=lerp(act.x,lp.x,.5);act.y=lerp(act.y,lp.y,.5)}}
    else{act.h=clamp((act.c0-cy)/(innerHeight*.35),0,1.3)}
  },
  up(){if(!act)return;
    if(act.t==='press')waves.push({x:act.x,y:act.y,amp:-.18*act.p,t:0,w:.35});
    else{waves.push({x:act.x,y:act.y,amp:act.h*.55,t:0,w:.3});if(act.h>.3){tone('sine',220,90,.2,.25);burst(.25,500,.15)}}
    act=null},
  rotate:{start(){rot0=tYaw},move(dx){tYaw=rot0+dx*3}}
});

/* ---------- loop ---------- */
let lastCrush=0;
function frame(dt,t){
  if(act){
    if(act.t==='press'){
      act.p=Math.min(1,act.p+dt*5);
      const r=.18+.12*act.p;
      slime.push(act.x,act.y,.6,d=>act.p*(-.2*Math.exp(-sq(d/r))+.045*Math.exp(-sq((d-r*1.5)/.12))));
      if(t-lastCrush>.04){lastCrush=t;const n=crush(act.x,act.y,r*1.05);
        if(n){crackle(Math.min(14,2+n),.35,.08);spawnShards(act.x,act.y,Math.min(8,1+n/3|0));buzz(8);hud();
          if(total()===0){chime();floatText(innerWidth/2,innerHeight*.35,'全碎啦！');setHint('壳全碎了！点「淋壳」再来一层')}}
        else if(act.p<1&&act.p>.2&&!act.squish){act.squish=1;tone('sine',140,60,.25,.2);burst(.15,350,.2)}}
    }else{
      const h=act.h;slime.push(act.x,act.y,.7,d=>h*1.05*Math.exp(-sq(d/(.16+.1*(1-h*.5))))-h*.06*Math.exp(-sq((d-.35)/.15)));
      if(h>.05&&Math.random()<dt*20)burst(.04+h*.05,300+h*400,.08);
    }
  }
  for(const w of waves){w.t+=dt;const a=w.amp*Math.exp(-w.t*3.2)*Math.cos(w.t*16);slime.push(w.x,w.y,w.w*2.2,d=>a*Math.exp(-sq(d/w.w)))}
  waves=waves.filter(w=>w.t<1.6);
  for(const s of shards){if(s.t>3)continue;s.t+=dt;s.v.z-=6*dt;s.m.position.addScaledVector(s.v,dt);s.m.rotation.x+=s.av.x*dt;s.m.rotation.y+=s.av.y*dt;
    const floor=dome(s.m.position.x,s.m.position.y)+.005;if(s.m.position.z<floor){s.m.position.z=floor;s.v.multiplyScalar(.3);s.v.z=Math.abs(s.v.z)*.2;s.av.multiplyScalar(.3)}
    if(s.t>2.4)s.m.visible=false}
  yaw=lerp(yaw,tYaw,.12);world.rotation.z=yaw;
  slime.flush();
  renderer.render(scene,camera);
}

/* ---------- camera ---------- */
onResize.push(()=>{const th=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const d=Math.max(2.1/th,2.15/(th*camera.aspect));
  camera.position.set(0,-d*.62,d*.78);camera.lookAt(0,-.15,.1)});
resize();
soundButton($('soundBtn'));
$('resetBtn').onclick=()=>{audio();glaze();presses=0;hud()};
glaze();shellTotal=total();pick('press');hud();
loop(frame);
