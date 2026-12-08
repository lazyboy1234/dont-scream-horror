import * as T from './vendor/three.module.js';

const TAU = 2 * Math.PI;
export const routeX = (z) => Math.sin((z + 7) * .043) * 5 + Math.sin(z * .113) * 1.25;
export const groundY = (x,z) => Math.sin(x*.15+z*.08)*.23 + Math.cos(z*.22)*.13 + Math.sin(x*.31-z*.11)*.09;
export const BATTERIES = [
  { x:routeX(-22)+3.4,z:-22,name:'Ranger’s tent' },
  { x:routeX(-51)-3.6,z:-51,name:'Pump shed' },
  { x:routeX(-80)+3.7,z:-80,name:'Survey station' },
];
export const TOWER = {x:routeX(-106),z:-106,name:'Radio tower'};
export const SPAWN = {x:routeX(2),z:2};
export const DEBUG_TREE = {x:routeX(-8)-1.6,z:-8,r:.68};

function seed(start) {
  return () => {
    start = (Math.imul(1664525,start) + 1013904223) | 0;
    return (start >>> 0) / 4294967296;
  };
}

function texture(size, paint, repeat = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'),size);
  const result = new T.CanvasTexture(canvas);
  result.colorSpace = T.SRGBColorSpace;
  result.wrapS = result.wrapT = T.RepeatWrapping;
  result.repeat.set(repeat,repeat);
  result.anisotropy = 4;
  return result;
}

function litter() {
  const random = seed(45);
  return texture(256,(c,s)=>{
    c.fillStyle='#504a3a'; c.fillRect(0,0,s,s);
    for(let i=0;i<13600;i++){
      const n=random();
      c.strokeStyle=['#231e19','#72725e','#59604b','#896952','#403a2e','#b9a179'][Math.floor(n*6)];
      c.lineWidth = .3+random();
      const x=random()*s,y=random()*s;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+(random()-.4)*8,y+(random()-.55)*9);c.stroke();
    }
  },52);
}

function bark() {
  const random = seed(774);
  return texture(256,(c,s)=>{
    c.fillStyle='#686050';c.fillRect(0,0,s,s);
    for(let i=0;i<420;i++){
      c.strokeStyle=['#2d2923','#4a4337','#797363','#72635a','#aaa08c'][i%5];
      c.lineWidth=.5+random()*3;
      const x=random()*s,y=random()*s;
      c.beginPath();c.moveTo(x,y-120);
      c.bezierCurveTo(x+8,y-65,x-9,y-20,x+3,y+110);c.stroke();
    }
    for(let i=0;i<100;i++){
      const x=random()*s,y=random()*s;
      c.strokeStyle='#847761';c.lineWidth=.4;
      c.beginPath();c.moveTo(x-8,y);c.lineTo(x+9,y+1);c.stroke();
    }
  });
}

function rind() {
  const random = seed(5594);
  return texture(256,(c,s)=>{
    c.fillStyle='#aeaca4';c.fillRect(0,0,s,s);
    for(let i=0;i<6200;i++){
      c.fillStyle=['#857e72','#958e81','#c1bbb0','#62605c','#dddacc'][i%5];
      c.globalAlpha=.15+random()*.46;
      c.fillRect(random()*s,random()*s,.4+random()*2.8,.4+random()*4.5);
    }
    c.globalAlpha=.46;
    for(let i=0;i<160;i++){
      c.strokeStyle=i%2?'#77766d':'#d3d5c9';
      const x=random()*s,y=random()*s;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+random()*8,y+8,x-4,y+14+random()*18);c.stroke();
    }
  });
}

function makePineGeometry() {
  const pos=[], uvs=[];
  const random=seed(52);
  for(let level=0;level<9;level++){
    const y=(level/9)*7.8+2.45;
    const branches = 9-level%3;
    const radius = 1.95 - level*.195;
    for(let i=0;i<branches;i++){
      const angle=i*TAU/branches+level*2.43+(random()-.5)*.31;
      const c=Math.cos(angle),s=Math.sin(angle);
      const reach=radius*(.68+random()*.55);
      const offset=random()*.26;
      const point=(r,w,h)=>[r*c-w*s,y+h+offset,r*s+w*c];
      const put=(a,b,d)=>{
        pos.push(...a,...b,...d);
        uvs.push(.5,1,0,0,1,0);
      };
      put(point(0,0,1.2),point(reach,-reach*.20,-.16),point(reach,reach*.18,.02));
      for(let tip=0;tip<4;tip++){
        const r = reach*(.22+tip*.19), width=reach*(.31-tip*.043);
        put(point(r-.24,0,.22),point(r+.36,-width,-.22-random()*.17),point(r+.19,0,-.17));
        put(point(r-.24,0,.21),point(r+.37,width,-.22-random()*.17),point(r+.19,0,-.17));
      }
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geom.computeVertexNormals();
  return geom;
}

function needles() {
  const rnd=seed(424);
  return texture(128,(c,s)=>{
    for(let i=0;i<2800;i++){
      const start=rnd(), y=s*start;
      const vein=Math.sin(start*44+Math.sin(start*13)*1.6);
      const x=s*(.5+(rnd()-.5)*(.28+start*.84)*(0.66+.34*vein));
      if(Math.abs(x-s*.5)>(.13+start*.33)*s || (i%3===0 && vein>.4))continue;
      const k=i%5;
      c.strokeStyle=['#829b7f','#969c84','#404e45','#53685a','#728674'][k];
      c.lineWidth=k===3?1.28:.72;c.globalAlpha=.62+rnd()*.38;
      c.beginPath(); c.moveTo(x,y);
      c.lineTo(x+(x>s*.5?1:-1)*(2+rnd()*10),y+2+rnd()*11);c.stroke();
    }
  });
}

function mistTexture() {
  const rnd=seed(38);
  return texture(128,(c,s)=>{
    for(let i=0;i<32;i++){
      const x=16+rnd()*(s-32),y=23+rnd()*(s-46),r=10+rnd()*32;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'#ffffff32');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,s,s);
    }
    c.globalCompositeOperation='destination-in';
    const mask=c.createRadialGradient(64,64,19,64,64,63);
    mask.addColorStop(0,'#fff');mask.addColorStop(1,'#ffffff00');
    c.fillStyle=mask;c.fillRect(0,0,s,s);
  });
}

function sky() {
  const geometry = new T.SphereGeometry(180,18,14);
  return new T.Mesh(geometry, new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      varying vec3 ray;
      void main(){
        vec3 v=normalize(ray);
        vec3 moon=normalize(vec3(-.34,.31,-1.));
        float q=max(0.,dot(v,moon));
        float horizon=exp(-abs(v.y+.075)*6.);
        float disk=smoothstep(.99957,.99967,q);
        vec3 col=mix(vec3(.004,.012,.019),vec3(.015,.035,.043),horizon);
        col+=vec3(.019,.066,.087)*pow(q,13.)+vec3(.06,.115,.137)*pow(q,38.);
        col=mix(col,vec3(.56,.71,.72),disk*.84);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
}

export function makeWorld() {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x18343f,.037);
  const skyMesh = sky();
  skyMesh.renderOrder=-10;
  scene.add(skyMesh,new T.HemisphereLight(0xb0d7eb,0x253023,.56));
  const moon = new T.DirectionalLight(0x7bbad1,1.58);
  moon.position.set(-32,27,-42);
  scene.add(moon);

  const trail = new T.PlaneGeometry(136,172,112,144);
  trail.rotateX(-Math.PI/2);
  trail.translate(0,0,-51);
  const pos=trail.getAttribute('position');
  const colors=[];
  const colorA = new T.Color(0xb2a592), colorB = new T.Color(0x5f6660);
  const rnd=seed(501);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,groundY(x,z));
    const border=Math.abs(x-routeX(z))+Math.sin(z*2.1)*.42+rnd()*.63;
    const shade=colorA.clone().lerp(colorB,T.MathUtils.smoothstep(border,1.1,3.55));
    shade.multiplyScalar(.76+rnd()*.37);
    colors.push(shade.r,shade.g,shade.b);
  }
  trail.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  trail.computeVertexNormals();
  const soil=litter();
  scene.add(new T.Mesh(trail,new T.MeshStandardMaterial({map:soil,bumpMap:soil,bumpScale:.046,roughness:1,vertexColors:true})));
  const stand = new T.CylinderGeometry(.19,.52,10.4,9,3);
  stand.translate(0,5.2,0);
  const treeCandidates=[DEBUG_TREE];
  const layout=seed(568);
  for(let i=0;i<1070;i++){
    const x=(layout()-.5)*116,z=-137+layout()*161,r=.25+layout()*.32;
    if(Math.abs(x-routeX(z))<2.8+layout()*1.6) continue;
    if([...BATTERIES,TOWER,SPAWN].some(p=>Math.hypot(x-p.x,z-p.z)<(p===TOWER?7.4:4.7))) continue;
    if(treeCandidates.some(p=>Math.hypot(x-p.x,z-p.z)<1.8)) continue;
    treeCandidates.push({x,z,r});
  }
  for(let z=-12;z>=-101;z-=3.8){
    const x=routeX(z)+(Math.round(z)%2===0?1:-1)*(2.85+layout()*1.45);
    if([...BATTERIES,TOWER].some(p=>Math.hypot(x-p.x,z-p.z)<4.6))continue;
    if(!treeCandidates.some(p=>Math.hypot(x-p.x,z-p.z)<1.62)) treeCandidates.push({x,z,r:.42});
  }
  const trunkMap=bark();
  const trunk = new T.InstancedMesh(stand,new T.MeshStandardMaterial({map:trunkMap,bumpMap:trunkMap,bumpScale:.11,color:0xa99a8a,roughness:1}),treeCandidates.length);
  const crown = new T.InstancedMesh(makePineGeometry(),new T.MeshStandardMaterial({
    map:needles(),color:0x677f77,alphaTest:.40,side:T.DoubleSide,roughness:.96,
  }),treeCandidates.length);
  const dummy=new T.Object3D();
  const c=new T.Color();
  treeCandidates.forEach((tree,i)=>{
    dummy.position.set(tree.x,groundY(tree.x,tree.z),tree.z);
    const width=tree.r/.48;
    const tall=.78+layout()*.85;
    dummy.scale.set(width,tall,width);
    dummy.rotation.set((layout()-.5)*.056,layout()*TAU,(layout()-.5)*.069);
    dummy.updateMatrix();
    trunk.setMatrixAt(i,dummy.matrix);
    dummy.scale.multiply(new T.Vector3(1.26,1.03,1.26));dummy.updateMatrix();
    crown.setMatrixAt(i,dummy.matrix);
    const dark=.41+layout()*.59;
    c.setRGB(dark,dark*(.87+layout()*.16),dark*.92);
    trunk.setColorAt(i,c);c.multiplyScalar(.70+layout()*.34);crown.setColorAt(i,c);
  });
  scene.add(trunk,crown);

  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(.5,0),
    new T.MeshStandardMaterial({color:0x6d7771,map:trunkMap,roughness:.97}),490);
  for(let i=0;i<rocks.count;i++){
    const z=-125+layout()*138,x=routeX(z)+(layout()-.5)*70;
    const near=Math.abs(x-routeX(z))<2.5;
    const size=near?.04+layout()*.16:.13+layout()*.70;
    dummy.position.set(x,groundY(x,z)+size*.12,z);
    dummy.rotation.set(layout()*2,layout()*TAU,layout()*2);
    dummy.scale.set(size*(.8+layout()*1.8),size*(.55+layout()*.72),size*1.38);
    dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
    c.setScalar(.39+layout()*.59);rocks.setColorAt(i,c);
  }
  scene.add(rocks);

  const grassGeo=new T.BufferGeometry();
  const grassVertices=[];
  for(let i=0;i<26;i++){
    const x=(layout()-.5)*.67,z=(layout()-.5)*.67,h=.17+layout()*.47,s=.013+layout()*.024;
    grassVertices.push(x-s,0,z,x+s,0,z+.015,x+(layout()-.5)*.27,h,z+(layout()-.5)*.28);
  }
  grassGeo.setAttribute('position',new T.Float32BufferAttribute(grassVertices,3));
  grassGeo.computeVertexNormals();
  const grasses = new T.InstancedMesh(grassGeo,new T.MeshStandardMaterial({color:0x535b41,side:T.DoubleSide,roughness:1}),920);
  for(let i=0;i<grasses.count;i++){
    const z=-125+layout()*145;
    const side=layout()>.5?1:-1;
    const x=routeX(z)+side*(1.5+Math.pow(layout(),1.9)*39);
    dummy.position.set(x,groundY(x,z)-.015,z);
    dummy.rotation.set(0,layout()*TAU,0);
    dummy.scale.setScalar(.43+layout()*1.33);
    dummy.updateMatrix();grasses.setMatrixAt(i,dummy.matrix);
    c.setScalar(.44+layout()*.48);grasses.setColorAt(i,c);
  }
  scene.add(grasses);

  const hazeMap=mistTexture();
  const mist = [];
  for(let i=0;i<22;i++){
    const z=-126+i*6.4;
    const x=routeX(z)+(layout()-.5)*15;
    const material=new T.SpriteMaterial({map:hazeMap,color:0x75abbf,opacity:.13+layout()*.16,depthWrite:false,transparent:true});
    const vapour=new T.Sprite(material);
    vapour.position.set(x,.47+layout()*.45,z);
    vapour.scale.set(18+layout()*14,1.6+layout()*1.55,1);
    vapour.center.y=.34;
    scene.add(vapour);mist.push({vapour,x,phase:layout()*TAU});
  }

  const wood = new T.MeshStandardMaterial({color:0x7b6955,map:trunkMap,roughness:.97});
  const dark = new T.MeshStandardMaterial({color:0x262f32,roughness:.76,metalness:.42});
  const fabric = new T.MeshStandardMaterial({map:trunkMap,color:0x8b8d63,roughness:.96,side:T.DoubleSide});
  const red = new T.MeshStandardMaterial({color:0x692f22,roughness:.75});
  const amber = new T.MeshStandardMaterial({color:0xfdbb70,emissive:0xff9632,emissiveIntensity:2.7,roughness:.33});
  const green = new T.MeshStandardMaterial({color:0x9fecae,emissive:0x38df6a,emissiveIntensity:1.6});
  const boxes = [];
  const stage = new T.Group();scene.add(stage);
  const batteryModels=[];
  const glow=texture(128,(cx,s)=>{
    const g=cx.createRadialGradient(s/2,s/2,1,s/2,s/2,s*.49);
    g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffff95');g.addColorStop(.5,'#ffffff25');g.addColorStop(1,'#fff0');
    cx.fillStyle=g;cx.fillRect(0,0,s,s);
  });

  function box(w,h,d,parent,material,x,y,z){ return mesh(new T.BoxGeometry(w,h,d),material,parent,x,y,z); }
  function beam(a,b,r,parent,material){
    const delta=b.clone().sub(a);
    const object=mesh(new T.CylinderGeometry(r,r,delta.length(),7),material,parent,0,0,0);
    object.position.copy(a).lerp(b,.5);
    object.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
    return object;
  }
  function sign(parent, title, subtitle, x,y,z,width=2.7) {
    const pic=texture(512,(ctx,s)=>{
      ctx.fillStyle='#231f17';ctx.fillRect(0,0,s,s);
      ctx.strokeStyle='#ba996766';ctx.lineWidth=11;ctx.strokeRect(11,11,s-22,s-22);
      ctx.fillStyle='#e9d7a8';ctx.font='700 49px -apple-system, sans-serif';
      ctx.textAlign='center';ctx.fillText(title,s/2,249,s-56);
      ctx.font='600 31px -apple-system, sans-serif';
      ctx.fillStyle='#bcb391';ctx.fillText(subtitle,s/2,322,s-48);
    });
    const signFace=new T.MeshStandardMaterial({map:pic,roughness:.88,emissiveMap:pic,emissive:0x655033,emissiveIntensity:.29});
    box(width,width*.36,.08,parent,signFace,x,y,z);
  }
  function lamp(parent,x,y,z,material=amber,color=0xf5a156) {
    const housing=box(.26,.19,.23,parent,dark,x,y,z);
    box(.15,.13,.091,housing,material,0,-.024,.119);
    const flare=new T.Sprite(new T.SpriteMaterial({
      map:glow,color,opacity:.81,depthWrite:false,blending:T.AdditiveBlending,
    }));
    flare.position.set(x,y-.025,z+.12);flare.scale.setScalar(.75);parent.add(flare);
  }

  for(const [i,point] of BATTERIES.entries()){
    const site = new T.Group();
    site.position.set(point.x,groundY(point.x,point.z),point.z);
    stage.add(site);
    box(1.1,.48,.72,site,wood,0,.25,0);
    for(const [x,z] of [[-.46,-.29],[.46,-.29],[-.46,.29],[.46,.29]]) box(.19,.2,.18,site,dark,x,.52,z);
    boxes.push({x:point.x,z:point.z,w:.61,d:.40});

    const object=new T.Group();site.add(object);
    mesh(new T.CylinderGeometry(.071,.071,.31,16),amber,object,0,.1,0).rotation.z=Math.PI*.5;
    mesh(new T.CylinderGeometry(.075,.075,.048,12),dark,object,.12,.1,0).rotation.z=Math.PI*.5;
    mesh(new T.CylinderGeometry(.042,.042,.022,12),red,object,-.162,.1,0).rotation.z=Math.PI*.5;
    const smallGlow=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffaf52,depthWrite:false,opacity:.74,blending:T.AdditiveBlending}));
    smallGlow.scale.set(.56,.42,1);smallGlow.position.y=.1;object.add(smallGlow);
    batteryModels.push({object,x:point.x,z:point.z,phase:i*2.49});
    lamp(site,.45,1.48,-.32);
    box(.072,1.58,.079,site,wood,.45,.75,-.36);
    sign(site,['RANGER CAMP','PUMP HOUSE','SURVEY POST'][i],['SHELTER  01','CHECKPOINT  02','CHECKPOINT  03'][i],0,1.65,-1.04,1.84);

    if(i===0){
      const tent = new T.Group();tent.position.set(.75,0,-2.7);site.add(tent);
      const poles=[[-2.05,0,1.28],[2.05,0,1.28],[0,2.02,1.28],[-2.05,0,-1.71],[2.05,0,-1.71],[0,2.02,-1.71]];
      for(const [a,b] of [[0,2],[1,2],[3,5],[4,5],[2,5]]) beam(new T.Vector3(...poles[a]),new T.Vector3(...poles[b]),.032,tent,wood);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute([0,2,1.28,-2,0,1.28,-2,0,-1.72,0,2,-1.72,2,0,-1.72,2,0,1.28],3));
      geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,1,1,1,0],2));
      geo.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,2,4,3]);geo.computeVertexNormals();
      mesh(geo,fabric,tent,0,0,0);
      boxes.push({x:point.x+.75,z:point.z-2.75,w:1.9,d:1.45});
    } else if(i===1) {
      const hut=new T.Group();hut.position.set(-2.6,.06,-2.32);site.add(hut);
      box(3.4,2.36,2.71,hut,wood,0,1.18,0);
      for(let j=0;j<9;j++)box(.05,2.22,.06,hut,dark,-1.52+j*.38,1.11,1.37);
      box(3.73,.165,3.02,hut,dark,0,2.43,0).rotation.z=-.07;
      box(.87,1.8,.06,hut,red,.48,.9,1.37);
      box(.4,.32,.045,hut,dark,-.78,1.68,1.39);
      lamp(hut,-1.27,2.03,1.36);
      boxes.push({x:point.x-2.6,z:point.z-2.32,w:1.7,d:1.36});
    } else {
      box(2.8,.16,2.37,site,dark,1.05,2.13,-2.13).rotation.z=.10;
      for(const x of [-.18,2.2])for(const z of [-1.09,-3.14])box(.11,2.16,.11,site,wood,x,1.04,z);
      box(.93,.49,.88,site,dark,1.8,.24,-2.35);
    }
  }

  for(let z=-13;z>-105;z-=9.9){
    const x=routeX(z)+(Math.round(z)%2===0?1:-1)*2.15;
    const post = new T.Group();stage.add(post);post.position.set(x,groundY(x,z),z);
    box(.105,.85,.11,post,wood,0,.4,0);
    box(.195,.095,.057,post,amber,0,.82,.027);
  }

  const relay = new T.Group();relay.position.set(TOWER.x,groundY(TOWER.x,TOWER.z),TOWER.z);stage.add(relay);
  const corners=[[-2.6,-2.1],[2.6,-2.1],[-2.6,-6.7],[2.6,-6.7]];
  for(const [x,z] of corners){
    box(.66,.24,.66,relay,wood,x,.12,z);
    beam(new T.Vector3(x,.15,z),new T.Vector3(x*.29,14,-4.4+(z+4.4)*.33),.10,relay,dark);
  }
  for(let j=0;j<6;j++){
    const y=.8+j*2.16, rise=1-j*.105;
    const v=(x,height,z)=>new T.Vector3(x*rise,height,-4.4+(z+4.4)*rise);
    beam(v(-2.48,y,-2.16),v(2.48,y,-2.16),.037,relay,dark);
    beam(v(-2.37,y,-2.19),v(2.27,y+2.18,-2.30),.036,relay,wood);
    beam(v(2.37,y,-2.19),v(-2.27,y+2.18,-2.30),.036,relay,wood);
    beam(v(2.44,y,-2.15),v(2.31,y+2.21,-6.50),.034,relay,dark);
    beam(v(-2.44,y,-2.15),v(-2.31,y+2.21,-6.50),.034,relay,dark);
  }
  beam(new T.Vector3(0,12.6,-4.4),new T.Vector3(0,19.2,-4.4),.053,relay,dark);
  mesh(new T.SphereGeometry(.13,10,7),red,relay,0,18.9,-4.4);
  lamp(relay,0,13.3,-4.4,amber,0xffa256);
  box(3.2,.36,2.32,relay,dark,0,.17,.18);
  box(1.97,1.08,.68,relay,dark,0,.86,0);
  box(1.91,.05,.69,relay,wood,0,1.41,0);
  box(.52,.22,.077,relay,green,0,1.02,.34);
  lamp(relay,0,2.31,.22,green,0x3bff91);
  sign(relay,'CAMP RELAY','EMERGENCY RADIO',0,2.68,.08,2.45);
  boxes.push({x:TOWER.x,z:TOWER.z,w:1,d:.42});

  function animate(t, position){
    skyMesh.position.copy(position);
    for(const {vapour,x,phase} of mist) vapour.position.x=x+Math.sin(t*.20+phase)*2.5;
    for(const {object,phase} of batteryModels){
      object.position.y=.62+Math.sin(t*2.3+phase)*.085;
      object.rotation.y=t*.94+phase;
    }
  }
  return {scene,batteries:batteryModels,trees:treeCandidates,boxes,animate};
}

function mesh(geometry,material,parent,x,y,z){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z); parent.add(m); return m;
}

export function makeStalker() {
  const body = new T.Group();
  const shape = new T.SphereGeometry(1,14,9);
  const skinMap=rind();
  const skin=new T.MeshStandardMaterial({color:0xa69c8b,map:skinMap,bumpMap:skinMap,bumpScale:.10,roughness:.87});
  const ash=new T.MeshStandardMaterial({color:0x5b6060,map:skinMap,bumpMap:skinMap,bumpScale:.11,roughness:.95});
  const bone=new T.MeshStandardMaterial({color:0xc6c2a2,map:skinMap,bumpMap:skinMap,bumpScale:.044,roughness:.83});
  const hollow=new T.MeshStandardMaterial({color:0x121119,roughness:.78});
  const wet=new T.MeshStandardMaterial({color:0x281d20,roughness:.34});
  const eye=new T.MeshStandardMaterial({color:0xe0ece5,emissive:0x77bdb3,emissiveIntensity:1.6,roughness:.26});
  const part=(parent,mat,x,y,z,w,h,d)=>{
    const piece=mesh(shape,mat,parent,x,y,z);piece.scale.set(w,h,d);return piece;
  };
  const pivot=(parent,x,y,z)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  };

  const spine=pivot(body,0,1.55,0);
  part(spine,ash,0,.12,0,.245,.31,.17);
  part(spine,skin,0,.60,0,.355,.47,.18);
  part(spine,ash,0,.9,-.04,.41,.18,.20);
  part(spine,skin,0,.82,.137,.10,.27,.079);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const rib=part(spine,i%3===0?ash:skin,side*(.17-.007*i),.81-.085*i,.132,.21-i*.008,.032,.105);
      rib.rotation.z=side*(-.24-i*.024);
    }
    const blade=part(spine,ash,side*.20,.89,-.138,.19,.26,.073);
    blade.rotation.z=side*.45;
  }

  const neck=pivot(spine,0,.96,.062);
  part(neck,ash,0,.145,-.012,.116,.239,.112).rotation.x=.28;
  const head=pivot(neck,0,.38,.074);
  part(head,ash,0,.012,-.055,.222,.278,.185);
  part(head,skin,-.035,.044,.055,.197,.228,.176);
  const leftMask=part(head,bone,-.085,.071,.106,.111,.197,.117);
  leftMask.rotation.z=-.27;
  const rightMask=part(head,ash,.113,.106,.082,.116,.196,.126);
  rightMask.rotation.z=.37;
  part(head,hollow,0,-.094,.179,.118,.159,.065);
  part(head,wet,0,-.104,.198,.074,.094,.035);
  part(head,ash,-.013,-.021,.228,.026,.074,.046).rotation.z=.18;
  for(const side of [-1,1]){
    const socket=part(head,hollow,side*.091,.055,.215,.066,.042,.040);
    socket.rotation.z=side*-.24;
    const glint=part(head,eye,side*.093,.043+(side===1?.011:0),.254,side===1?.013:.023,.012,.009);
    glint.rotation.z=side*-.28;
    part(head,side===1?ash:bone,side*.145,-.057,.16,.048,.108,.057).rotation.z=side*.28;
    part(head,ash,side*.148,.196,-.06,.047,side===1?.158:.092,.048).rotation.z=side*-.29;
  }
  const scars = new T.BufferGeometry().setFromPoints([
    new T.Vector3(-.045,.215,.194),new T.Vector3(-.061,.165,.227),new T.Vector3(-.041,.132,.246),
    new T.Vector3(-.057,.101,.259),new T.Vector3(-.038,.075,.257),new T.Vector3(-.053,.025,.246),
    new T.Vector3(-.085,-.01,.256),new T.Vector3(-.119,-.047,.229)
  ]);
  head.add(new T.Line(scars,new T.LineBasicMaterial({color:0x2d2725})));
  const jaw=pivot(head,0,-.134,.058);
  part(jaw,ash,0,-.041,.102,.109,.058,.102);
  part(jaw,hollow,0,-.030,.173,.094,.042,.059);
  for(let t=0;t<7;t++){
    const x=(t-3)*.023;
    mesh(new T.ConeGeometry(.011+.002*(t%2),.024+(t%3)*.005,4),bone,jaw,x,.010,.216-Math.abs(x)*.13);
    const top=mesh(new T.ConeGeometry(.013,.029+(t%3)*.005,4),bone,head,x,-.074,.222-Math.abs(x)*.16);
    top.rotation.z=Math.PI;
  }
  const limbs=[];
  for(const side of [-1,1]){
    const shoulder=pivot(spine,side*.339,.867,-.003);
    part(shoulder,ash,0,-.201,0,.113,.25,.12);
    part(shoulder,skin,0,-.35,.013,.084,.30,.086);
    const elbow=pivot(shoulder,0,-.548,0);
    part(elbow,skin,0,-.238,.013,.082,.31,.069);
    part(elbow,ash,0,-.40,.028,.055,.20,.058);
    const hand=pivot(elbow,0,-.56,.034);
    part(hand,ash,0,-.061,.016,.091,.14,.054);
    const fingers=[];
    for(let i=0;i<4;i++){
      const finger=pivot(hand,(i-1.5)*.05,-.136,.015);
      const length=.14+.043*(i===1 || i===2);
      part(finger,skin,0,-length*.48,0,.023,length*.63,.024);
      const segment=pivot(finger,0,-length,.01);
      part(segment,bone,0,-.074,0,.015,.083,.017);
      fingers.push(segment);
    }
    const thigh=pivot(body,side*.166,1.54,-.05);
    part(thigh,skin,0,-.329,0,.111,.419,.125);
    const shin=pivot(thigh,0,-.72,0);
    part(shin,ash,0,-.281,.015,.071,.331,.079);
    part(shin,bone,0,-.43,.04,.049,.187,.053);
    part(shin,ash,0,-.68,.10,.085,.067,.159);
    limbs.push({side,shoulder,elbow,hand,fingers,thigh,shin});
  }

  function pose(t, stride, strike, dormant=false){
    spine.position.y=1.54+Math.sin(t*3.5)*.027-strike*.28;
    spine.rotation.x=.12+strike*.77;
    spine.rotation.z=Math.sin(t*2.05)*(.05+strike*.07);
    neck.rotation.x=.24-strike*.22;
    head.rotation.x=-.22+Math.sin(t*2.3)*.07-strike*.58;
    head.rotation.z=.12+Math.sin(t*1.77)*.11-strike*.19;
    jaw.rotation.x=-.13+strike*.67-Math.max(0,Math.sin(t*3))*.105;
    for(const {side,shoulder,elbow,hand,fingers,thigh,shin} of limbs){
      const step=Math.sin(t*(stride>.4?8.7:5.9)+side*Math.PI*.5)*stride;
      shoulder.rotation.z=side*(.10+(dormant?1.18:.05)+strike*.25);
      shoulder.rotation.x=-.17-step*.55-strike*1.70;
      elbow.rotation.x=-.22+step*.17+strike*.12;
      hand.rotation.x=-.24+Math.sin(t*4+side)*.12-strike*.36;
      thigh.rotation.x=.16+step*.61+strike*.27;
      shin.rotation.x=-.19-Math.max(0,-step)*.6;
      fingers.forEach((finger,i)=>{finger.rotation.x=.21+Math.sin(t*4.2+i)*.16+strike*.46;});
    }
  }
  return {body,pose};
}

export function makeFlashlight(scene,camera) {
  const target=new T.Object3D();scene.add(target);
  const lamp=new T.SpotLight(0xffeed1,0,35,.34,.59,1.47);
  lamp.target=target;scene.add(lamp);
  const handle=new T.Group();handle.position.set(.465,-.315,-.69);
  handle.rotation.set(.12,-.095,.045);camera.add(handle);
  const rubber=new T.MeshStandardMaterial({color:0x131b1f,roughness:.78});
  const alloy=new T.MeshStandardMaterial({color:0x283137,metalness:.58,roughness:.42});
  const rim=new T.MeshStandardMaterial({color:0x454a46,metalness:.4,roughness:.40});
  const lens=new T.MeshStandardMaterial({color:0xe3dcbf,emissive:0xd6b474,emissiveIntensity:1.65,roughness:.18});
  const barrel=(a,b,length,z,mat)=>{
    const object=mesh(new T.CylinderGeometry(a,b,length,22),mat,handle,0,0,z);
    object.rotation.x=Math.PI*.5;
  };
  barrel(.064,.069,.42,.03,rubber);
  barrel(.073,.069,.052,-.178,alloy);
  barrel(.073,.108,.103,-.25,alloy);
  barrel(.109,.107,.06,-.322,rim);
  barrel(.079,.079,.007,-.354,lens);
  barrel(.076,.076,.05,.242,alloy);
  for(let i=0;i<10;i++)barrel(.069,.069,.007,-.133+i*.032,alloy);

  const flashlightFlares=[];
  for(const [width,opacity] of [[1.82,.115],[2.51,.082],[3.10,.047]]){
    const cone=new T.ConeGeometry(width,11,22,1,true);cone.translate(0,-5.5,0);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
      uniforms:{opacity:{value:opacity}},
      vertexShader:`
        varying float dist;
        varying vec3 normalView;
        varying vec3 point;
        void main(){
          dist=-position.y/11.;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          point=mv.xyz;
          normalView=normalize(normalMatrix*normal);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform float opacity;
        varying float dist;
        varying vec3 point;
        varying vec3 normalView;
        void main(){
          float a=opacity*pow(1.-dist,1.85)*smoothstep(0.,.055,dist);
          a*=pow(abs(dot(normalize(normalView),normalize(-point))),.48);
          gl_FragColor=vec4(0.84,0.78,0.63,a);
        }`,
    });
    const fogCone=new T.Mesh(cone,material);
    fogCone.renderOrder=3;scene.add(fogCone);flashlightFlares.push({fogCone,opacity});
  }
  const axis=new T.Vector3(0,-1,0);
  const center=new T.Vector3(), direction=new T.Vector3(), base=new T.Vector3(.465,-.315,-1.05);
  function aim(t, strength, jitter=0, debugAngle=0, focus=5.4) {
    camera.updateMatrixWorld();
    center.copy(base).applyMatrix4(camera.matrixWorld);
    const depth=Math.max(1.10,focus+base.z);
    direction.set(-base.x/depth+debugAngle,-base.y/depth,-1).applyQuaternion(camera.quaternion).normalize();
    lamp.position.copy(center);
    target.position.copy(center).addScaledVector(direction,18);
    target.updateMatrixWorld();
    lamp.intensity=strength*100*T.MathUtils.clamp((focus-1.12)*.39,.46,1);
    lamp.angle=T.MathUtils.lerp(.47,.34,T.MathUtils.smoothstep(focus,2.24,5.4));
    lens.emissiveIntensity=strength*1.65;
    handle.position.y=-.315+Math.sin(t*2.8)*.006+jitter*.019;
    for(const {fogCone,opacity} of flashlightFlares){
      fogCone.visible=strength>.05;
      fogCone.position.copy(center);
      fogCone.quaternion.setFromUnitVectors(axis,direction);
      fogCone.material.uniforms.opacity.value=opacity*strength;
    }
    return {position:center,direction};
  }
  return {aim, handle};
}
