/* 雪夜网球 · picture. Reads the game state `g` (see game.js) and draws it with three.js r147.
   Game space: x right, y up, z away from the viewer. Three space: (x, y, -z). */
const Scene3D=(()=>{
const T=THREE;T.ColorManagement.legacyMode=false;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
let seed=11;const R=(a=1,b)=>{seed=(seed*16807)%2147483647;const v=seed/2147483647;return b===undefined?v*a:a+v*(b-a)};
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)};
const fbm=(x,y,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s};
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,small=matchMedia('(pointer: coarse)').matches;

let ren,comp,scene,cam,bloom,finish,g,me,foes={},ball,trail,net,marks={},time=0,snow,sky,puffs,crowd,bulbs=[],W=1,H=1,flash,shake=0,punch=0,smoke=[],tapeRow;

/* ---------- small makers ---------- */
const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.85,metalness:0,...o});
const glow=(r,gr,b,o={})=>{const m=new T.MeshBasicMaterial({fog:false,...o});m.color.setRGB(r,gr,b);return m};
function add(parent,geo,m,x=0,y=0,z=0,cast=true){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o}
const ball3=(r,d=28)=>new T.SphereGeometry(r,d,Math.round(d*.7));
function canvasTex(w,h,fn,rep){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}return t}
function fuzzy(r,amp=.18,d=5){const q=new T.IcosahedronGeometry(r,d),p=q.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+amp*(hash(Math.round(x*900)+Math.round(z*500),Math.round(y*900))-.5)*2;p.setXYZ(i,x*k,y*k,z*k)}q.deleteAttribute('uv');q.deleteAttribute('normal');const w=T.BufferGeometryUtils.mergeVertices(q,1e-5);w.computeVertexNormals();w.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(w.attributes.position.count*2),2));return w}
function fur(r,t,amp=.35,arc=Math.PI*2){const q=new T.TorusGeometry(r,t,12,64,arc),p=q.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.hypot(x,y)||1,cx=x/l*r,cy=y/l*r,k=1+amp*(hash(Math.round(x*700)+Math.round(z*300),Math.round(y*700))-.5);p.setXYZ(i,cx+(x-cx)*k,cy+(y-cy)*k,z*k)}q.computeVertexNormals();q.rotateX(Math.PI/2);return q}
const lathe=(pts,s=48)=>new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p=>V(p[0],p[1],0))).getPoints(36).map(p=>new T.Vector2(Math.max(.001,p.x),p.y)),s);
let softTex;
const sprite=(col,op,add=true)=>new T.MeshBasicMaterial({map:softTex,color:col,transparent:true,opacity:op,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,fog:!add});

/* ---------- textures ---------- */
const TX={};
function textures(){
  softTex=canvasTex(128,128,c=>{const q=c.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.35,'rgba(255,255,255,.55)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(0,0,128,128)});
  const stitch=(c,x,y,w,h,col)=>{c.strokeStyle=col;c.lineWidth=w*.34;c.lineCap='round';c.beginPath();c.moveTo(x+w*.14,y+h*.05);c.lineTo(x+w*.5,y+h*.8);c.lineTo(x+w*.86,y+h*.05);c.stroke()};
  TX.knit=canvasTex(256,256,(c,w,h)=>{c.fillStyle='#9c9c9c';c.fillRect(0,0,w,h);for(let y=-1;y<17;y++)for(let x=0;x<16;x++)stitch(c,x*16,y*16,16,20,'#fff')},[5,4]);
  TX.rib=canvasTex(128,64,(c,w,h)=>{const q=c.createLinearGradient(0,0,16,0);c.fillStyle='#fff';c.fillRect(0,0,w,h);for(let i=0;i<8;i++){const q=c.createLinearGradient(i*16,0,i*16+16,0);q.addColorStop(0,'#444');q.addColorStop(.5,'#fff');q.addColorStop(1,'#444');c.fillStyle=q;c.fillRect(i*16,0,16,h)}},[5,1]);
  const band=(rows,fg,bg)=>rows.map(r=>[r,fg,bg]);
  const cream='#f5ecdc',red='#b3273f',pine='#1f6d68',lime='#d8ef3e';
  const rows=[...band(['........'],red,red),...band(['........','x...x...','.x.x.x.x','..x...x.','........'],pine,cream),
    ...band(['........','...x....','..xxx...','.xxxxx..','..xxx...','.xxxxx..','xxxxxxx.','...x....','........'],cream,pine),
    ...band(['........','x...x...','........'],red,cream),...band(['........','x..x..x.','.xx.xx..','xx.x.xx.','.xx.xx..','x..x..x.','........'],cream,red),
    ...band(['........','..x...x.','x...x...','........','........','..x...x.','........','x...x...','........'],pine,cream)];
  TX.fair=canvasTex(2048,1024,(c,w,h)=>{const n=80,cw=w/n,ch=h/rows.length;rows.forEach(([r,f,b],j)=>{c.fillStyle=b;c.fillRect(0,j*ch,w,ch+1);c.fillStyle='rgba(30,10,20,.22)';c.fillRect(0,j*ch,w,ch+1)});for(let j=rows.length-1;j>=0;j--)for(let i=0;i<n;i++){const[r,f,b]=rows[j];stitch(c,i*cw,j*ch,cw,ch*1.35,r[i%8]==='x'?f:b)}});
  TX.grain=canvasTex(256,256,(c,w,h)=>{const d=c.createImageData(w,h);for(let i=0;i<w*h;i++){const v=110+Math.random()*145;d.data.set([v,v,v,255],i*4)}c.putImageData(d,0,0)},[6,6]);
  TX.wood=canvasTex(256,256,(c,w,h)=>{c.fillStyle='#8a5a3c';c.fillRect(0,0,w,h);for(let i=0;i<8;i++){c.fillStyle=`rgba(${40+i*4},20,14,${.12+(i%3)*.1})`;c.fillRect(0,i*32,w,32);c.fillStyle='rgba(25,10,8,.8)';c.fillRect(0,i*32,w,3)}for(let i=0;i<160;i++){c.fillStyle='rgba(30,12,8,.16)';c.fillRect(Math.random()*w,Math.random()*h,20+Math.random()*70,1)}});
  TX.net=canvasTex(1024,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='rgba(225,235,245,1)';c.lineWidth=1.7;c.beginPath();for(let i=0;i<=92;i++){c.moveTo(i*w/92,0);c.lineTo(i*w/92,h)}for(let i=0;i<=9;i++){c.moveTo(0,i*h/9);c.lineTo(w,i*h/9)}c.stroke()});
  TX.strings=canvasTex(128,160,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();for(let i=1;i<14;i++){c.moveTo(i*w/14,0);c.lineTo(i*w/14,h)}for(let i=1;i<17;i++){c.moveTo(0,i*h/17);c.lineTo(w,i*h/17)}c.stroke()});
}
function courtTex(){
  const K=88,w=17*K,h=33*K,X=x=>(x+8.5)*K,Y=z=>(16.5-z)*K;
  const map=canvasTex(w,h,c=>{
    c.fillStyle='#4c1024';c.fillRect(0,0,w,h);c.fillStyle='#a01a26';c.fillRect(X(-5.485),Y(11.885),10.97*K,23.77*K);
    for(let i=0;i<2600;i++){const x=Math.random()*w,y=Math.random()*h,r=20+Math.random()*120;const q=c.createRadialGradient(x,y,0,x,y,r),d=Math.random()<.5;q.addColorStop(0,d?'rgba(40,0,20,.05)':'rgba(255,150,150,.035)');q.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)}
    const line=(x0,z0,x1,z1,t=.055)=>{c.fillStyle='#f3f5fa';c.fillRect(X(Math.min(x0,x1)-t),Y(Math.max(z0,z1)+t),(Math.abs(x1-x0)+t*2)*K,(Math.abs(z1-z0)+t*2)*K)};
    for(const x of[-5.485,-4.115,4.115,5.485])line(x,-11.885,x,11.885);for(const z of[-11.885,11.885])line(-5.485,z,5.485,z,.07);for(const z of[-6.4,6.4])line(-4.115,z,4.115,z);line(0,-6.4,0,6.4);line(0,-11.885,0,-11.6);line(0,11.885,0,11.6);
    for(let i=0;i<260;i++){const x=X((Math.random()*2-1)*4.6),s=Math.random()<.5?-1:1,y=Y(s*(9.5+Math.random()*3.4));c.strokeStyle='rgba(255,215,215,.09)';c.lineWidth=2+Math.random()*5;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.random()*60-30,y+Math.random()*30-15,x+Math.random()*120-60,y+Math.random()*50-25);c.stroke()}
    for(let i=0;i<9000;i++){ // wind-blown snow, thick at the rim, a dusting inside
      const x=Math.random()*w,y=Math.random()*h,e=Math.min(x,w-x,y,h-y)/K,n=fbm(x/170,y/90,3);const a=smooth(2.3,0,e)*1.1+(n>.56?.13:0)-.03;if(a<=0)continue;const r=6+Math.random()*34*(e<1.5?1.5:1);c.globalAlpha=clamp(a*.32,0,.5);const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#e8eefb');q.addColorStop(1,'rgba(232,238,251,0)');c.fillStyle=q;c.save();c.translate(x,y);c.scale(1.9,1);c.translate(-x,-y);c.fillRect(x-r,y-r,r*2,r*2);c.restore()}c.globalAlpha=1;
  });
  map.anisotropy=ren.capabilities.getMaxAnisotropy();return map;
}

/* ---------- landscape ---------- */
const land=(x,z)=>{ // three-space height of the snow field
  const ax=Math.abs(x),dx=Math.max(0,ax-8.6),dz=Math.max(0,Math.abs(z)-16.6),d=Math.hypot(dx,dz);
  if(d===0)return-.12;
  return -.12+smooth(0,1.6,d)*.32+smooth(3,34,d)*(z<0?3.4:2.2)+(fbm(x*.13+5,z*.13)-.5)*smooth(1,10,d)*1.9+(fbm(x*.6,z*.6,3)-.5)*smooth(.5,4,d)*.3;
};
function snowMat(){return std('#dfe8fa',{roughness:.78,bumpMap:TX.grain,bumpScale:.012})}
function ground(){
  const n=250,m=210,pos=[],idx=[],uv=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const u=i/n*2-1,v=j/m*2-1,x=Math.sign(u)*(Math.abs(u)*32+Math.pow(Math.abs(u),3)*85),z=Math.sign(v)*(Math.abs(v)*38+Math.pow(Math.abs(v),3)*62)-14;pos.push(x,land(x,z),z);uv.push(x*.12,z*.12)}
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
  const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(pos,3));q.setAttribute('uv',new T.Float32BufferAttribute(uv,2));q.setIndex(idx);q.computeVertexNormals();
  {const p=q.attributes.position;for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<8.3&&Math.abs(p.getZ(i))<16.3)p.setY(i,p.getY(i)-.45);q.computeVertexNormals()} // the snow under the court is never seen: well below it, so that no phone can confuse the two
  add(scene,q,snowMat(),0,0,0,false);
  const pts=[];for(let i=0;i<72;i++){const a=i/72*Math.PI*2,c=Math.cos(a),s=Math.sin(a),k=Math.pow(Math.pow(Math.abs(c),8)+Math.pow(Math.abs(s),8),-1/8);pts.push(V(c*k*8.75,-.05,s*k*16.7))}
  const t=new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),500,.62,14,true),p=t.attributes.position,nn=t.attributes.normal;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=(fbm(x*1.3+3,z*1.3+7,3)-.45)*.75;p.setXYZ(i,x+nn.getX(i)*k,(y+nn.getY(i)*k)*.62,z+nn.getZ(i)*k)}t.computeVertexNormals();
  add(scene,t,snowMat());
}
function court(){
  const q=new T.PlaneGeometry(17,33);q.rotateX(-Math.PI/2);
  const bump=TX.grain.clone();bump.needsUpdate=true;bump.repeat.set(34,66);
  const m=add(scene,q,std('#ffffff',{map:courtTex(),roughness:.62,bumpMap:bump,bumpScale:.0012,envMapIntensity:.4}),0,0,0,false);m.receiveShadow=true;
}
function pineGeo(s,tiers=9,lit=false){
  seed=s*7919+3;const parts=[],green=new T.Color('#1a5a4c'),deep=new T.Color('#092b2b'),white=new T.Color('#e6edfb'),c=new T.Color();
  for(let i=0;i<tiers;i++){
    const u=i/tiers,r=.46*Math.pow(1-u,.85)+.035,h=.27*(1-u*.45),seg=30,q=new T.ConeGeometry(r,h,seg,5,true),p=q.attributes.position,col=[];
    const y0=.13+u*.8,tw=R(6);
    for(let k=0;k<p.count;k++){
      let x=p.getX(k),y=p.getY(k),z=p.getZ(k);const f=.5-y/h,a=Math.atan2(z,x),lobes=Math.sin(a*(9-Math.floor(u*4))+tw)*.5+Math.sin(a*15+tw*3)*.28,j=1+f*(lobes*.3+(hash(k,i+s)-.5)*.16);
      const droop=-f*f*.045*(1+lobes);x*=j;z*=j;p.setXYZ(k,x,y0+y+h*.5+droop,z);
      const n=noise(a*3+i*4,f*5+s)+lobes*.25,sn=lit?smooth(.8,1.1,n+f*.35):smooth(.56,.92,n+f*.3-(f>.97?.35:0));
      c.copy(deep).lerp(green,clamp(f*1.3,0,1)).lerp(white,sn*(f<.1?.5:1));col.push(c.r,c.g,c.b);
    }
    q.setAttribute('color',new T.Float32BufferAttribute(col,3));parts.push(q);
  }
  const tr=new T.CylinderGeometry(.03,.045,.2,10,1,true);tr.translate(0,.08,0);c.set('#3a2222');tr.setAttribute('color',new T.Float32BufferAttribute(Array(tr.attributes.position.count).fill([c.r,c.g,c.b]).flat(),3));parts.push(tr);
  const m=T.BufferGeometryUtils.mergeBufferGeometries(parts);m.computeVertexNormals();return m;
}
function forest(){
  const m=std('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.9}),spots=[];seed=4242;
  const put=(x,z,h)=>spots.push([x,z,h]);
  for(let i=0;i<11;i++)for(const s of[-1,1])put(s*R(12.4,16.5),12-i*4+R(2),R(4.2,6.6));
  for(let i=0;i<14;i++)for(const s of[-1,1])put(s*R(17,27),14-i*4+R(3),R(5.5,9));
  for(let i=0;i<120;i++){const x=R(-75,75),z=R(-30,-78);if(Math.abs(x)<26&&z>-62&&R()<.86)continue;put(x,z,R(5,10))}
  for(let i=0;i<26;i++){const x=R(-13,14);if(x<-3.2&&x>-11.6)continue;put(x,R(-25,-31),R(3.4,5.6))}
  const d=new T.Object3D(),sh=sprite('#04102a',.55,false),blob=new T.PlaneGeometry(1,1);blob.rotateX(-Math.PI/2);
  for(let v=0;v<3;v++){
    const own=spots.filter((_,i)=>i%3===v),im=new T.InstancedMesh(pineGeo(v+2,8+v),m,own.length),bm=new T.InstancedMesh(blob,sh,own.length);
    own.forEach(([x,z,h],i)=>{const y=land(x,z);d.position.set(x,y-.15,z);d.rotation.set(R(-.03,.03),R(6),R(-.03,.03));d.scale.set(h*R(.82,1.05),h,h*R(.82,1.05));d.updateMatrix();im.setMatrixAt(i,d.matrix);
      d.position.y=y+.12;d.rotation.set(0,0,0);d.scale.set(h*1.5,1,h*1.5);d.updateMatrix();bm.setMatrixAt(i,d.matrix)});
    im.receiveShadow=true;im.castShadow=true;im.frustumCulled=bm.frustumCulled=false;scene.add(im,bm);
  }
}
function bulbSet(list,r=.055){ // [position, colour]; HDR colours so the bloom catches them
  const im=new T.InstancedMesh(ball3(r,7),glow(1,1,1),list.length),d=new T.Object3D();list.forEach(([p,c],i)=>{d.position.copy(p);d.scale.setScalar(1);d.updateMatrix();im.setMatrixAt(i,d.matrix);im.setColorAt(i,c)});
  im.frustumCulled=false;scene.add(im);bulbs.push({im,base:list.map(l=>l[1].clone()),ph:list.map(()=>R(7))});return im;
}
const hdr=(h,k)=>new T.Color(h).multiplyScalar(k),FEST=['#ffb648','#ff4a58','#58d5ff','#ffe9b8'];
function bigTree(){
  const x=-7.2,z=-24.5,y=land(x,z)-.1,h=10.5,o=add(scene,pineGeo(9,11,true),std('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.9}),x,y,z);o.scale.set(h*.92,h,h*.92);
  const list=[],orn=[];for(let i=0;i<230;i++){const u=i/230,a=i*.41,r=(.46*Math.pow(1-u,.85)+.02)*h*.93*(1+Math.sin(i*1.7)*.05);list.push([V(x+Math.cos(a)*r,y+h*(.15+u*.85),z+Math.sin(a)*r),hdr(FEST[i%4],i%4===3?3:3.4)])}
  bulbSet(list,.065);
  const om=new T.InstancedMesh(ball3(.17,18),std('#ffffff',{metalness:.75,roughness:.18,envMapIntensity:1.8}),46),d=new T.Object3D();
  for(let i=0;i<46;i++){const u=Math.pow(i/46,1.1),a=i*2.4,r=(.46*Math.pow(1-u,.85))*h*.96;d.position.set(x+Math.cos(a)*r,y+h*(.12+u*.83),z+Math.sin(a)*r);d.updateMatrix();om.setMatrixAt(i,d.matrix);om.setColorAt(i,new T.Color(['#c3203a','#e0a93a','#d9e3f5'][i%3]))}scene.add(om);
  const st=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?.24:.6;st[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
  const sg=new T.ExtrudeGeometry(st,{depth:.12,bevelSize:.05,bevelThickness:.08,bevelSegments:2});add(scene,sg,glow(4.2,2.7,.8),x,y+h*1.045,z,false);
  const hl=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#ffb860',opacity:.5,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));hl.scale.setScalar(6);hl.position.set(x,y+h*1.05,z+.3);scene.add(hl);
  const pl=new T.PointLight('#ffa850',1.1,17,1.6);pl.position.set(x+1,y+3,z+5);scene.add(pl);
  [['#b3273f','#f4e6c8',.9],['#1f6d68','#e4b04a',.7],['#e9e2d2','#b3273f',.6],['#43568f','#f4e6c8',.75]].forEach(([a,b,s],i)=>gift(x-1.9+i*1.35,z+4.4+(i%2)*.5,s,a,b,i));
}
function gift(x,z,s,a,b,i){const o=new T.Group();o.position.set(x,land(x,z),z);o.rotation.y=i*.7;scene.add(o);const rb=std(b,{roughness:.35,metalness:.25});add(o,new T.BoxGeometry(s,s*.8,s),std(a,{roughness:.55}),0,s*.4,0);add(o,new T.BoxGeometry(s*1.03,s*.82,s*.16),rb,0,s*.4,0);add(o,new T.BoxGeometry(s*.16,s*.82,s*1.03),rb,0,s*.4,0);for(const k of[-1,1]){const l=add(o,new T.TorusGeometry(s*.16,s*.045,8,20),rb,k*s*.15,s*.92,0);l.rotation.z=k*.6}}
function cabin(x,z,w,ry,col){
  const o=new T.Group(),h=w*.5,dp=w*.75;o.position.set(x,land(x,z)-.2,z);o.rotation.y=ry;scene.add(o);
  const wood=std(col,{map:TX.wood,roughness:.95});add(o,new T.BoxGeometry(w,h,dp),wood,0,h/2,0);
  const gs=new T.Shape();gs.moveTo(-w*.5,0);gs.lineTo(0,w*.42);gs.lineTo(w*.5,0);const gg=new T.ExtrudeGeometry(gs,{depth:dp,bevelEnabled:false});gg.translate(0,0,-dp/2);add(o,gg,wood,0,h,0);
  const rs=new T.Shape(),t=w*.085;rs.moveTo(-w*.64,-w*.1);rs.quadraticCurveTo(-w*.3,w*.23,0,w*.44);rs.quadraticCurveTo(w*.3,w*.23,w*.64,-w*.1);rs.quadraticCurveTo(w*.7,-w*.02,w*.62,t*.6);rs.quadraticCurveTo(w*.3,w*.36,0,w*.44+t*1.9);rs.quadraticCurveTo(-w*.3,w*.36,-w*.62,t*.6);rs.quadraticCurveTo(-w*.7,-w*.02,-w*.64,-w*.1);
  const rg=new T.ExtrudeGeometry(rs,{depth:dp*1.18,bevelSize:.1,bevelThickness:.14,bevelSegments:3});rg.translate(0,0,-dp*.59);add(o,rg,snowMat(),0,h,0);
  const win=glow(1.9,.85,.24),fr=std('#e9dcc6');for(const u of[-.3,.02]){add(o,new T.BoxGeometry(w*.2,h*.42,.1),fr,u*w,h*.55,dp/2);add(o,new T.PlaneGeometry(w*.165,h*.35),win,u*w,h*.55,dp/2+.06,false);add(o,new T.BoxGeometry(w*.012,h*.36,.03),fr,u*w,h*.55,dp/2+.08);add(o,new T.BoxGeometry(w*.17,h*.02,.03),fr,u*w,h*.55,dp/2+.08)}
  add(o,new T.BoxGeometry(w*.17,h*.7,.12),std('#7a1f30'),w*.33,h*.35,dp/2);add(o,new T.CircleGeometry(w*.055,20),win,0,h+w*.17,dp/2+.06,false);
  add(o,new T.BoxGeometry(w*.12,w*.32,w*.12),std('#6d5560'),w*.24,h+w*.38,-dp*.1);add(o,new T.BoxGeometry(w*.15,w*.05,w*.15),snowMat(),w*.24,h+w*.55,-dp*.1);
  const l=add(o,new T.PlaneGeometry(w*2.2,w*1.6),sprite('#ff9a3c',.42),-w*.1,.5,dp/2+w*.55,false);l.rotation.x=-Math.PI/2+.05;
  for(let i=0;i<3;i++){const s=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#8f9dc4',transparent:true,opacity:.2,depthWrite:false}));smoke.push({s,x:x+w*.24*Math.cos(ry),y:land(x,z)-.2+h+w*.62,z:z-w*.24*Math.sin(ry),t:i/3,w})}
}
function skyDome(){
  sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},moon:{value:V(.24,.165,-1).normalize()}},
    vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform float t;uniform vec3 moon;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float f(vec2 p){return n(p)*.5+n(p*2.1+3.)*.25+n(p*4.3+7.)*.125;}
    void main(){vec3 v=normalize(d);if(v.y<-.03){gl_FragColor=vec4(.05,.06,.14,1.);return;}float e=v.y,a=atan(v.x,-v.z);
      vec3 c=mix(vec3(.075,.085,.19),vec3(.012,.035,.085),smoothstep(0.,.22,e));
      c=mix(c,vec3(.26,.13,.20),smoothstep(.09,-.02,e)*.75);
      vec2 q=vec2(a*90.,e*90.);vec2 id=floor(q);float s=h(id);vec2 o=fract(q)-.5-(vec2(h(id+3.),h(id+9.))-.5)*.6;
      c+=vec3(.9,.95,1.)*step(.86,s)*smoothstep(.09,.0,length(o))*(.5+.5*sin(t*1.5+s*90.))*(s-.8)*7.*smoothstep(.02,.1,e);
      for(int k=0;k<3;k++){float K=float(k);float w=(f(vec2(a*2.6+K*5.+t*.012,t*.02+K))-.42)*.24;float b=.115+K*.045+w;float r=e-b;
        float ray=.45+.55*n(vec2(a*46.+K*11.+w*60.,t*.13));float cu=smoothstep(-.006,.012,r)*exp(-max(r,0.)*(15.+K*3.))*ray*smoothstep(.25,.62,f(vec2(a*1.7+K*2.+t*.01,K*4.)));
        c+=mix(vec3(.05,.62,.42),vec3(.32,.12,.55),smoothstep(.0,.13,r))*cu*(.75-K*.12);}
      float m=dot(v,moon);float r=acos(clamp(m,-1.,1.));
      vec3 u=v-moon;float cr=f(u.xy*60.+4.);
      c=mix(c,vec3(1.25,1.13,.92)*(.72+.5*cr),smoothstep(.0265,.025,r));
      c+=vec3(.55,.5,.5)*exp(-r*16.)*.24+vec3(.3,.32,.45)*exp(-r*5.)*.16;
      gl_FragColor=vec4(c,1.);}`});
  const o=new T.Mesh(ball3(420,48),sky);o.frustumCulled=false;o.renderOrder=-60;scene.add(o);
}
function mountains(){
  for(const[z,hh,sd,col,dk]of[[-175,25,3,'#5d6796','#27315c'],[-128,12.5,8,'#48578a','#1b2750']]){
    const n=300,m=26,q=new T.PlaneGeometry(420,1,n,m),p=q.attributes.position,c=[],a=new T.Color(col),b=new T.Color(dk),k=new T.Color();
    for(let i=0;i<p.count;i++){const x=p.getX(i),v=p.getY(i)+.5;const ridge=(1-Math.abs(fbm(x*.021+sd,sd,5)*2-1)),r2=1-Math.abs(fbm(x*.075+sd,v*2.2+sd,4)*2-1),h=(ridge*.8+.25+(r2-.6)*.35*v)*hh;p.setXYZ(i,x,v*h-2,(1-v)*34+r2*5)}
    q.computeVertexNormals();const nn=q.attributes.normal;
    for(let i=0;i<p.count;i++){const l=clamp(nn.getX(i)*.75+nn.getY(i)*.55+.12,0,1),v=clamp((p.getY(i)+2)/hh,0,1);k.copy(b).lerp(a,Math.pow(l,1.4)*(.45+.75*v));c.push(k.r,k.g,k.b)}
    q.setAttribute('color',new T.Float32BufferAttribute(c,3));add(scene,q,new T.MeshBasicMaterial({vertexColors:true,fog:false}),0,0,z,false);
  }
}
function masts(){
  const pole=std('#26323f',{metalness:.7,roughness:.35}),beam=[];
  for(const[x,z]of[[-10.2,-15.5],[10.2,-15.5]]){
    const o=new T.Group();o.position.set(x,land(x,z)-.1,z);scene.add(o);const h=8.6;add(o,new T.CylinderGeometry(.07,.13,h,14),pole,0,h/2,0);add(o,new T.CylinderGeometry(.34,.4,.35,18),std('#8b93a8'),0,.15,0);
    const hd=new T.Group();hd.position.set(0,h,0);hd.lookAt(-x*.8,-h+1,-z*1.1);o.add(hd);add(hd,new T.BoxGeometry(2.3,.95,.16),pole);const sn=add(hd,new T.CapsuleGeometry(.12,2.1,6,14),snowMat(),0,.52,0);sn.rotation.z=Math.PI/2;
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){add(hd,new T.CylinderGeometry(.2,.17,.1,20).rotateX(Math.PI/2),std('#c9d2de',{metalness:.9,roughness:.2}),-.82+i*.55,-.21+j*.42,.1);add(hd,new T.CircleGeometry(.165,20),glow(7,6.4,5.4),-.82+i*.55,-.21+j*.42,.16,false)}
    const s=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#ffe9cc',opacity:.34,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));s.scale.set(8,6,1);s.position.set(0,h,.4);o.add(s);
    const cg=new T.CylinderGeometry(.9,6.2,17,40,1,true);cg.translate(0,-8.5,0);cg.rotateX(-Math.PI/2);
    const cm=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec3 n,e;varying float l;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);l=position.z/17.;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n,e;varying float l;void main(){float k=pow(abs(dot(normalize(n),normalize(e))),2.2)*pow(1.-l,1.7);gl_FragColor=vec4(vec3(1.,.9,.76)*k*.085,1.);}'});
    const b=new T.Mesh(cg,cm);b.renderOrder=5;hd.add(b);
  }
  const list=[],wire=[];// festoon lights from the masts toward the viewer
  for(const s of[-1,1]){const pts=[V(s*10.2,8.1,-15.5),V(s*9.9,6.4,-3.5),V(s*9.9,6.4,9),V(s*10,7.4,22)];for(let k=0;k<3;k++){const a=pts[k],b=pts[k+1],line=[];for(let i=0;i<=26;i++){const u=i/26,p=a.clone().lerp(b,u);p.y-=Math.sin(u*Math.PI)*1.25;line.push(p);if(i%2&&i<26)list.push([p.clone().add(V(0,-.1,0)),hdr('#ffbf66',3.6)])}wire.push(line);if(k<2){add(scene,new T.CylinderGeometry(.05,.07,b.y-land(b.x,b.z),10),pole,b.x,(b.y+land(b.x,b.z))/2,b.z)}}}
  {const a=V(-10.2,7.9,-15.5),b=V(10.2,7.9,-15.5),line=[];for(let i=0;i<=48;i++){const u=i/48,p=a.clone().lerp(b,u);p.y-=Math.sin(u*Math.PI)*1.5;line.push(p);if(i%2)list.push([p.clone().add(V(0,-.1,0)),hdr(FEST[(i>>1)%4],3.4)])}wire.push(line)}
  wire.forEach(l=>scene.add(new T.Line(new T.BufferGeometry().setFromPoints(l),new T.LineBasicMaterial({color:'#10182a'}))));bulbSet(list,.075);
}
function stands(){
  const n0=scene.children.length;
  const bt=canvasTex(2048,128,(c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#17505a');q.addColorStop(1,'#0c343f');c.fillStyle=q;c.fillRect(0,0,w,h);c.fillStyle='#f3efe4';c.textAlign='center';c.textBaseline='middle';c.font='600 92px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';for(let i=0;i<3;i++){const x=w*(i+.5)/3;c.fillText('雪夜公开赛',x,h*.55);c.save();c.translate(w*i/3,h/2);c.strokeStyle='#d8ef3e';c.lineWidth=5;c.lineCap='round';for(let k=0;k<6;k++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-34);c.moveTo(-10,-28);c.lineTo(0,-19);c.lineTo(10,-28);c.stroke()}c.restore()}});
  add(scene,new T.BoxGeometry(16.4,.95,.16),[0,0,0,0,1,0].map(k=>k?std('#fff',{map:bt,roughness:.5}):std('#0c343f')),0,.45,-16.3);
  const cap=add(scene,new T.CapsuleGeometry(.13,16.3,8,60),snowMat(),0,.97,-16.3);cap.rotation.z=Math.PI/2;{const p=cap.geometry.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=1+(noise(y*2.1,3)-.4)*.9;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*(1+(k-1)*.4))}cap.geometry.computeVertexNormals()}
  const wood=std('#a5785c',{map:TX.wood});for(let r=0;r<3;r++)add(scene,new T.BoxGeometry(15.6,.5+r*.5,1.1),wood,0,(.5+r*.5)/2,-17.6-r*1.1);
  still.push(...scene.children.slice(n0));
  // spectators: one soft body, one head with a face, one hat, one scarf
  const n=48,skin=['#f0c3a2','#c98f6b','#8c5a42','#e6b08c','#6b4331'],coat=['#b3273f','#1f6d68','#e6dccb','#4a5a94','#d98a4a','#75375a'],hat=['#e6dccb','#b3273f','#d8ef3e','#2d7f86','#e8b04a'];
  const cols=(q,f)=>{const c=[],p=q.attributes.position;for(let i=0;i<p.count;i++)c.push(...f(p,i));q.setAttribute('color',new T.Float32BufferAttribute(c,3));return q},one=()=>[1,1,1],dark=()=>[.03,.02,.03];
  const face=T.BufferGeometryUtils.mergeBufferGeometries([cols(ball3(.2,18),one),...[-.07,.07].map(x=>cols(ball3(.028,8).translate(x,.0,.187),dark)),cols(ball3(.03,8).translate(0,-.045,.2),()=>[1,.75,.7])]);
  const hatG=T.BufferGeometryUtils.mergeBufferGeometries([new T.SphereGeometry(.215,18,10,0,7,0,1.45).translate(0,.03,0),new T.TorusGeometry(.2,.042,8,22).rotateX(Math.PI/2).translate(0,.06,0),ball3(.07,10).translate(0,.27,0)]);
  const mk=(q,m)=>{const o=new T.InstancedMesh(q,m,n);o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;scene.add(o);return o};
  crowd={n,body:mk(new T.CapsuleGeometry(.23,.3,6,16),std('#fff')),head:mk(face,std('#fff',{vertexColors:true,roughness:.6})),hat:mk(hatG,std('#fff',{bumpMap:TX.knit,bumpScale:.01})),scarf:mk(new T.TorusGeometry(.17,.06,8,20).rotateX(Math.PI/2),std('#fff')),seat:[]};
  for(let i=0;i<n;i++){const r=i/16|0;crowd.seat.push([-7.05+(i%16)*.94+(r%2)*.2+R(-.12,.12),.78+r*.5,-17.45-r*1.1,R(7),R(.92,1.12)]);crowd.body.setColorAt(i,new T.Color(coat[i*5%6]));crowd.head.setColorAt(i,new T.Color(skin[(i*7+r)%5]));crowd.hat.setColorAt(i,new T.Color(hat[(i*3+r)%5]));crowd.scarf.setColorAt(i,new T.Color(coat[(i*5+3)%6]))}
}
function props(){
  const wood=std('#c08a62',{map:TX.wood}),X=6.75;// umpire's chair and its penguin
  const o=new T.Group();o.position.set(X,0,-.3);o.rotation.y=-1.15;scene.add(o);
  for(const[x,z]of[[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4]]){const l=add(o,new T.CylinderGeometry(.045,.05,1.75,10),wood,x,.86,z);l.rotation.set(-z*.2,0,x*.2)}
  for(const y of[.4,.8,1.2]){add(o,new T.BoxGeometry(.86,.06,.08),wood,0,y,.45-y*.06)}add(o,new T.BoxGeometry(.95,.09,.9),wood,0,1.74,0);add(o,new T.BoxGeometry(.95,.8,.07),wood,0,2.15,-.42);
  const sc=add(o,new T.CapsuleGeometry(.07,.85,6,14),snowMat(),0,2.58,-.42);sc.rotation.z=Math.PI/2;
  const p=new T.Group();p.position.set(0,1.78,-.02);o.add(p);marks.ump=p;p.userData.keep=1;const navy=std('#152036',{roughness:.5}),wh=std('#f3f6fc');
  add(p,lathe([[0,0],[.26,.04],[.32,.28],[.25,.55],[.17,.68]]),navy);const be=add(p,ball3(.27),wh,0,.29,.085);be.scale.set(.9,1.05,.95);
  const hd=new T.Group();hd.position.y=.78;p.add(hd);p.userData.h=hd;add(hd,ball3(.2),navy);for(const s of[-1,1]){const f=add(hd,ball3(.115),wh,s*.075,-.01,.115);f.scale.set(.85,1.1,.7);add(hd,ball3(.026,12),std('#05070c',{roughness:.1}),s*.075,.02,.2);const w=add(p,ball3(.2),navy,s*.29,.36,0);w.scale.set(.28,1.1,.6);w.rotation.z=s*.3;const ft=add(p,ball3(.1),std('#f08a2a',{roughness:.5}),s*.12,.02,.24);ft.scale.set(.8,.35,1.3)}
  const bk=add(hd,new T.ConeGeometry(.05,.14,12).rotateX(Math.PI/2),std('#f08a2a',{roughness:.4}),0,-.04,.24);bk.scale.y=.7;
  add(p,new T.TorusGeometry(.17,.055,10,28).rotateX(Math.PI/2),std('#d8ef3e',{bumpMap:TX.rib,bumpScale:.01}),0,.62,0);const h1=add(hd,new T.ConeGeometry(.17,.32,20),std('#b3273f'),0,.27,0);h1.rotation.z=-.14;add(hd,fur(.165,.045),wh,0,.13,0);add(hd,fuzzy(.055),wh,.04,.44,0);
  // bench, towel, cocoa
  const b=new T.Group();b.position.set(-7.05,0,2.6);b.rotation.y=Math.PI/2;scene.add(b);for(let i=0;i<3;i++)add(b,new T.BoxGeometry(2.2,.05,.13),wood,0,.45,-.16+i*.16);for(let i=0;i<2;i++)add(b,new T.BoxGeometry(2.2,.13,.05),wood,0,.68+i*.18,-.25);for(const x of[-.9,.9]){add(b,new T.BoxGeometry(.07,.45,.45),std('#26323f',{metalness:.6,roughness:.4}),x,.22,0);add(b,new T.BoxGeometry(.05,.5,.05),std('#26323f'),x,.68,-.27)}
  const tw=add(b,new T.BoxGeometry(.5,.03,.5),std('#e9f0f6'),-.55,.49,0);add(b,new T.BoxGeometry(.5,.032,.07),std('#b3273f'),-.55,.491,.1);for(const x of[.25,.5]){add(b,new T.CylinderGeometry(.06,.05,.13,18),std(x>.3?'#b3273f':'#1f6d68',{roughness:.3}),x,.55,.02);add(b,new T.CylinderGeometry(.052,.052,.01,18),std('#3a1c12',{roughness:.3}),x,.612,.02);const h=add(b,new T.TorusGeometry(.035,.011,8,16),std(x>.3?'#b3273f':'#1f6d68'),x+.065,.55,.02)}
  p.userData.keep=1;bake(o);bake(b);
}
function lanterns(){
  for(const[x,z]of[[-8,-8.6],[8,-8.6],[-8.3,6.4],[8.3,6.4]]){const l=new T.Group(),k=std('#1b2430',{metalness:.7,roughness:.35});l.position.set(x,.05,z);scene.add(l);add(l,new T.CylinderGeometry(.04,.06,1.35,10),k,0,.67,0);add(l,new T.CylinderGeometry(.17,.12,.06,6),k,0,1.37,0);add(l,new T.CylinderGeometry(.115,.09,.27,6),glow(3.6,1.8,.55),0,1.53,0,false);add(l,new T.ConeGeometry(.21,.18,6),k,0,1.76,0);const c=add(l,ball3(.17,16),snowMat(),0,1.83,0);c.scale.y=.5;const gr=add(l,new T.PlaneGeometry(4.4,4.4),sprite('#ff9838',.3),0,.36,0,false);gr.rotation.x=-Math.PI/2;const s=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#ffa850',opacity:.45,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(1.9);s.position.y=1.53;l.add(s)}
}
function netMake(){
  const q=new T.PlaneGeometry(10.1,1,60,6),m=new T.MeshStandardMaterial({map:TX.net,transparent:true,alphaTest:.12,side:T.DoubleSide,color:'#cdd8e6',roughness:.9});TX.net.repeat.set(1,1);
  net=add(scene,q,m,0,0,0,!small);net.userData.b=q.attributes.position.array.slice();
  const t=new T.BoxGeometry(10.1,.085,.035,60,1,1);net.tape=add(scene,t,std('#f7f8fc',{roughness:.7}));net.tape.userData.b=t.attributes.position.array.slice();
  const st=add(scene,new T.BoxGeometry(.06,.9,.03),std('#f7f8fc'),0,.45,.01);
  for(const x of[-5.08,5.08]){add(scene,new T.CylinderGeometry(.055,.06,1.12,16),std('#17505a',{metalness:.5,roughness:.35}),x,.56,0);const c=add(scene,ball3(.1,16),snowMat(),x,1.14,0);c.scale.y=.62}
  tapeRow=bulbSet(Array.from({length:21},(_,i)=>[V(-5+i*.5,.95,.06),hdr(FEST[i%4],2.8)]),.034);
}
const sag=x=>.93+.15*(x/5.05)**2;
function netStep(){
  const k=g.netKick,x0=g.netX||0,wob=x=>k*Math.exp(-((x-x0)**2)*.7)*Math.sin(time*24)*.3,p=net.geometry.attributes.position,b=net.userData.b;
  if(k<.004&&net.done)return;net.done=k<.004;
  for(let i=0;i<p.count;i++){const x=b[i*3],v=b[i*3+1]+.5;p.setXYZ(i,x,.02+v*(sag(x)-.02),wob(x)*Math.sin(v*2.4))}p.needsUpdate=true;net.geometry.computeVertexNormals();
  const q=net.tape.geometry.attributes.position,c=net.tape.userData.b;for(let i=0;i<q.count;i++){const x=c[i*3];q.setXYZ(i,x,c[i*3+1]+sag(x),c[i*3+2]+wob(x)*.67)}q.needsUpdate=true;
  const d=new T.Object3D();for(let i=0;i<21;i++){const x=-5+i*.5;d.position.set(x,sag(x)-.075,.05+wob(x)*.67);d.scale.set(1,1.4,1);d.updateMatrix();tapeRow.setMatrixAt(i,d.matrix)}tapeRow.instanceMatrix.needsUpdate=true;
}

/* ---------- people ---------- */
const lt=V(),lq=new T.Quaternion();
function limb(parent,r,m,len=1,r2){const q=new T.CylinderGeometry(r2||r,r,1,18,1,true),o=new T.Group();const c=new T.Mesh(q,m),a=new T.Mesh(ball3(r,16),m),b=new T.Mesh(ball3(r2||r,16),m);for(const k of[c,a,b]){k.castShadow=k.receiveShadow=true;o.add(k)}parent.add(o);o.userData={c,a,b};return o}
function setLimb(o,a,b){const{c,a:s,b:e}=o.userData;s.position.copy(a);e.position.copy(b);lt.subVectors(b,a);const l=lt.length()||.001;c.position.copy(a).addScaledVector(lt,.5);c.scale.y=l;c.quaternion.setFromUnitVectors(UP,lt.multiplyScalar(1/l))}
function ik(a,b,l1,l2,pole){ // returns [joint, end]
  const d=b.clone().sub(a),L=clamp(d.length(),.05,l1+l2-.002);d.normalize();const k=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-k*k)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
  return[a.clone().addScaledVector(d,k).addScaledVector(p,h),a.clone().addScaledVector(d,L)];
}
function racket(parent,col,col2){
  const o=new T.Group();parent.add(o);const f=std(col,{roughness:.28,metalness:.35,envMapIntensity:1.4}),gr=std('#1a2029',{roughness:.75,bumpMap:TX.rib,bumpScale:.01});
  add(o,new T.CylinderGeometry(.021,.024,.24,12),gr,0,.05,0);add(o,new T.CylinderGeometry(.028,.028,.02,12),std(col2),0,-.075,0);
  for(const s of[-1,1]){const t=add(o,new T.CylinderGeometry(.012,.014,.2,10),f,s*.042,.255,0);t.rotation.z=-s*.42}
  const h=add(o,new T.TorusGeometry(.165,.0165,12,52),f,0,.545,0);h.scale.set(.86,1.18,1.1);const h2=add(o,new T.TorusGeometry(.165,.0175,12,26,Math.PI*.9),std(col2,{roughness:.3}),0,.545,0);h2.scale.set(.862,1.182,1.12);h2.rotation.z=.16;
  const s=add(o,new T.CircleGeometry(.162,36),new T.MeshStandardMaterial({map:TX.strings,transparent:true,side:T.DoubleSide,roughness:.5,emissive:'#3a4654',emissiveMap:TX.strings}),0,.545,0,false);s.scale.set(.86,1.18,1);
  return o;
}
function tail(parent,m,x,y,z,len=.5){const q=new T.BoxGeometry(.15,len,.045,2,9,1);q.translate(0,-len/2,0);const o=add(parent,q,m,x,y,z);o.userData={b:q.attributes.position.array.slice(),len,vx:0,vz:0,x:0,z:0};
  for(let i=-3;i<=3;i++){const f=add(o,new T.CylinderGeometry(.008,.006,.07,5),m,i*.021,-len-.03,0);f.userData.f=1}return o}
function tailStep(o,ax,az,dt){const u=o.userData;u.vx+=((ax-u.x)*70-u.vx*8)*dt;u.vz+=((az-u.z)*70-u.vz*8)*dt;u.x+=u.vx*dt;u.z+=u.vz*dt;const p=o.geometry.attributes.position;const out=Math.sign(o.position.z)*.13,at=v=>[u.x*v*v,u.z*v*v+out*Math.sin(Math.min(1,v*1.3)*1.57)+Math.sin(time*4+v*4)*.012*v,(Math.abs(u.x)+Math.abs(u.z))*v*v*.45];
  for(let i=0;i<p.count;i++){const y=u.b[i*3+1],v=clamp(-y/u.len,0,1),[a,b,c]=at(v);p.setXYZ(i,u.b[i*3]+a,y+c,u.b[i*3+2]+b)}p.needsUpdate=true;o.geometry.computeVertexNormals();const[a,b,c]=at(1);o.children.forEach((f,i)=>f.position.set((i-3)*.021+a,-u.len-.03+c,b))}
function eyes(h,y,z,d,r){const m=std('#0a0d14',{roughness:.08,envMapIntensity:2.2});for(const s of[-1,1]){const e=add(h,ball3(r,16),m,s*d,y,z,false);e.scale.y=1.25;add(h,ball3(r*.32,8),glow(2,2,2),s*d-r*.3,y+r*.5,z-r*.86,false)}}

function bake(gr){ // fold rigid children into one mesh per material
  gr.updateMatrixWorld(true);const inv=gr.matrixWorld.clone().invert(),by=new Map(),gone=[];
  (function walk(o){for(const c of o.children){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh&&!Array.isArray(c.material)&&!c.userData.b){const k=c.material.uuid+c.castShadow;if(!by.has(k))by.set(k,{m:c.material,cast:c.castShadow,q:[]});let q=c.geometry.clone();if(q.index)q=q.toNonIndexed();for(const n in q.attributes)if(!['position','normal','uv'].includes(n))q.deleteAttribute(n);q.applyMatrix4(inv.clone().multiply(c.matrixWorld));by.get(k).q.push(q);gone.push(c)}if(c.isGroup||(c.isMesh&&!c.userData.b))walk(c)}})(gr);
  gone.forEach(c=>c.parent.remove(c));for(const{m,cast,q}of by.values()){const o=new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(q),m);o.castShadow=cast;o.receiveShadow=true;gr.add(o)}
}
function figure(type){ // faces -z in its own space; right hand is +x
  const o=new T.Group(),body=new T.Group(),torso=new T.Group(),head=new T.Group();o.add(body);body.add(torso);torso.add(head);
  const f={type,o,body,torso,head,sx:.27,sy:1.17,l1:.27,l2:.27,hip:.6,hx:.12,leg:.3,tails:[],H:V(.25,1,-.4),D:V(0,1,0),L:V(-.2,1,-.4),tw:0,sq:0,lx:0,lz:0};
  const knit=(c,k=.014)=>std(c,{map:TX.knit,bumpMap:TX.knit,bumpScale:k,roughness:.95}),rib=c=>std(c,{bumpMap:TX.rib,bumpScale:.018,roughness:.95}),white=std('#f6f8fd',{roughness:.95});
  let sleeve,hand,pants,boot,rc=['#c3203a','#f4efe3'];
  if(type==='me'){
    sleeve=knit('#f5ecdc');hand=knit('#b3273f');pants=std('#233754',{roughness:.9});boot=std('#8a5636',{roughness:.55});f.sole=std('#f4efe3');f.cuff=std('#f1ead9');
    add(torso,lathe([[0,.56],[.2,.56],[.285,.62],[.3,.8],[.285,1],[.25,1.17],[.15,1.29],[.09,1.33]],64),std('#ffffff',{map:TX.fair,bumpMap:TX.fair,bumpScale:.008,roughness:.95}));
    add(torso,lathe([[.2,.53],[.29,.55],[.302,.6],[.29,.66],[.2,.67]]),rib('#b3273f'));
    head.position.set(0,1.5,0);add(head,ball3(.245,36),std('#efbf9d',{roughness:.6}));eyes(head,.01,-.225,.085,.028);const ns=add(head,ball3(.03,12),std('#e9a88a'),0,-.04,-.245);
    const hair=std('#4a2a20',{roughness:.7});const hb=add(head,ball3(.258,32),hair,0,-.015,.022);hb.scale.set(1.02,1,.98);for(let i=0;i<13;i++){const a=(i/12-.5)*2.5,l=add(head,new T.CapsuleGeometry(.042,.11,4,10),hair,Math.sin(a)*.235,-.165-Math.cos(a)*.02,Math.cos(a)*.215);l.rotation.set(.18*Math.cos(a),a,Math.sin(a)*-.15)}
    for(const s of[-1,1])add(head,ball3(.05,14),std('#eab391'),s*.25,-.03,-.02);
    add(head,new T.SphereGeometry(.285,40,22,0,7,0,1.5),knit('#b3273f',.02),0,.045,0).scale.y=1.08;add(head,new T.TorusGeometry(.262,.056,14,56).rotateX(Math.PI/2),rib('#f5ecdc'),0,.075,0).scale.y=1.35;f.pom=add(head,fuzzy(.105,.24),white,0,.41,0);
    add(torso,new T.TorusGeometry(.165,.075,14,44).rotateX(Math.PI/2),rib('#d8ef3e'),0,1.3,0);f.tails.push(tail(torso,knit('#d8ef3e',.02),.1,1.28,.215,.56),tail(torso,knit('#c4dc2c',.02),-.03,1.27,.235,.42));
  }else if(type==='snowman'){
    f.snow=1;f.sx=.33;f.sy=1.16;f.l1=.3;f.l2=.32;const sn=std('#eef3ff',{bumpMap:TX.grain,bumpScale:.02,roughness:.8,emissive:'#1c2a4a',emissiveIntensity:.35}),coal=std('#11151d',{roughness:.6});
    sleeve=std('#5a3a2a',{roughness:1});hand=sleeve;rc=['#1f8a80','#f4efe3'];
    const dent=(r,k)=>{const q=ball3(r,48),p=q.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),m=1+(fbm(x*6+k,(y+z)*6+k,3)-.45)*.07;p.setXYZ(i,x*m,y*m,z*m)}q.computeVertexNormals();return q};
    const bt=add(torso,dent(.47,1),sn,0,.42,0);bt.scale.y=.92;add(torso,dent(.345,4),sn,0,1.03,0);for(const y of[1.17,1.02,.62])add(torso,ball3(.036,10),coal,0,y,y>.8?-.335+Math.abs(y-1.03)*.12:-.435);
    head.position.set(0,1.53,0);add(head,dent(.27,7),sn);eyes(head,.055,-.245,.09,.034);const ca=add(head,new T.ConeGeometry(.048,.32,16).rotateX(-Math.PI/2),std('#f07a1e',{roughness:.55}),0,-.01,-.39);for(let i=0;i<6;i++){const a=(i-2.5)*.27;add(head,ball3(.018,8),coal,Math.sin(a)*.17,-.105-Math.cos(a)*.03,-.215+Math.abs(a)*.04)}for(const s of[-1,1]){const c=add(head,ball3(.045,12),std('#f0a0a4'),s*.155,-.035,-.2,false);c.scale.z=.4}
    const felt=std('#1b2533',{roughness:.75});const ht=new T.Group();ht.position.set(.02,.2,.02);ht.rotation.z=-.12;head.add(ht);add(ht,new T.CylinderGeometry(.35,.35,.03,40),felt);add(ht,lathe([[0,.36],[.2,.36],[.215,.33],[.2,.1],[.21,0]]),felt);add(ht,new T.CylinderGeometry(.208,.213,.075,36),std('#b3273f',{roughness:.5}),0,.06,0);const tp=add(ht,ball3(.2,20),white,0,.355,0);tp.scale.set(.95,.2,.95);for(let i=0;i<3;i++)add(ht,ball3(.03,10),std('#c3203a',{roughness:.2}),.03*(i-1),.06+(i%2)*.035,-.215);
    add(torso,new T.TorusGeometry(.225,.08,14,44).rotateX(Math.PI/2),rib('#1f7f78'),0,1.3,0);f.tails.push(tail(torso,knit('#1f7f78',.02),.15,1.28,-.3,.5));
  }else if(type==='penguin'){ // 年糕: an emperor penguin chick in ice-blue down, gold ear patches, flying goggles
    f.snow=1;f.slide=1;f.sx=.36;f.sy=.9;f.l1=.27;f.l2=.27;const BL='#86a9bb',down=o=>({bumpMap:TX.grain,bumpScale:.012,roughness:.92,envMapIntensity:.7,...o}),sk=std(BL,down()),wing=std('#6c90a5',down()),char=std('#1c2230',{roughness:.4}),gold=std('#f0a01c',{roughness:.75}),coral=std('#ee6f34',{roughness:.5}),brass=std('#d9a441',{metalness:.9,roughness:.25,envMapIntensity:1.8});
    sleeve=wing;hand=wing;rc=['#f2743a','#f4efe3'];f.wing=wing;
    // the coat is painted: white from throat to feet, apricot at the chest, a darker seam where it meets the blue
    const gc=document.createElement('canvas'),c=gc.getContext('2d');gc.width=1024;gc.height=512;c.fillStyle=BL;c.fillRect(0,0,1024,512);const edge=new Path2D(),side=[[0,66],[70,86],[170,122],[290,154],[400,160],[512,138]];
    edge.moveTo(512-side[0][1],-4);for(let k=1;k<side.length;k++){const[p,q]=[side[k-1],side[k]];edge.bezierCurveTo(512-p[1],p[0]+(q[0]-p[0])*.5,512-q[1],p[0]+(q[0]-p[0])*.5,512-q[1],q[0])}edge.lineTo(512+side[5][1],516);for(let k=side.length-1;k>0;k--){const[p,q]=[side[k],side[k-1]];edge.bezierCurveTo(512+p[1],p[0]+(q[0]-p[0])*.5,512+q[1],p[0]+(q[0]-p[0])*.5,512+q[1],q[0])}edge.closePath();
    c.strokeStyle='#54788e';c.lineWidth=20;c.stroke(edge);const gr=c.createLinearGradient(0,0,0,512);gr.addColorStop(0,'#d9720c');gr.addColorStop(.14,'#e39a35');gr.addColorStop(.34,'#ecd3a4');gr.addColorStop(.5,'#f1ede4');gr.addColorStop(1,'#f1f3f7');c.fillStyle=gr;c.fill(edge);
    const coat=new T.CanvasTexture(gc);coat.anisotropy=4;add(torso,lathe([[0,.05],[.28,.06],[.44,.15],[.5,.35],[.485,.56],[.42,.76],[.335,.93],[.24,1.05],[.1,1.12]],72),std('#ffffff',down({map:coat,bumpScale:.005})));
    const tl=add(torso,ball3(.12,16),wing,0,.14,.43);tl.scale.set(.8,.4,1.4);tl.rotation.x=.25;
    head.position.set(0,1.22,0);add(head,ball3(.305,44),sk).scale.set(1.03,.97,1.02);
    for(const t of[-1,1]){const p=add(head,ball3(.1,24),gold,t*.25,-.07,-.1,false);p.scale.set(.42,1.45,.85);p.rotation.set(.45,-t*.25,-t*.3);
      const w=add(head,ball3(.06,20),std('#f4f1ea',{roughness:.7}),t*.128,.03,-.253,false);w.scale.set(1,1.12,.4);w.rotation.y=-t*.42;
      const gg=add(head,new T.TorusGeometry(.078,.019,12,32),brass,t*.09,.19,-.264);gg.rotation.set(.62,-t*.34,0,'YXZ');const gs=add(head,new T.CircleGeometry(.074,28).rotateY(Math.PI),std('#ffb45a',{roughness:.06,metalness:.2,envMapIntensity:2.4,emissive:'#5a2c08'}),t*.09,.193,-.27,false);gs.rotation.copy(gg.rotation)}
    eyes(head,.03,-.272,.124,.041);add(head,ball3(.022,10),brass,0,.184,-.287);
    const bill=(rad,len,m,y,z,flat,bend)=>{const q=new T.ConeGeometry(rad,len,22,10).rotateX(-Math.PI/2),p=q.attributes.position;for(let k=0;k<p.count;k++){const u=.5-p.getZ(k)/len;p.setY(k,p.getY(k)*flat-bend*u*u)}q.computeVertexNormals();return add(head,q,m,0,y,z)};
    bill(.066,.34,char,-.055,-.42,.8,.055);bill(.062,.26,coral,-.09,-.385,.62,.03);
    const st=add(head,new T.TorusGeometry(.257,.02,10,56).rotateX(Math.PI/2),std('#5b3a26',{roughness:.6}),0,.16,.008);st.scale.set(1.03,1.5,1.02);
    f.feet=[1,-1].map(t=>{const q=new T.Group();body.add(q);const e=add(q,ball3(.13,20),coral,0,.05,-.13);e.scale.set(1,.4,1.25);for(const k of[-1,0,1]){const d=add(q,ball3(.05,12),coral,k*.08,.04,-.295+Math.abs(k)*.035);d.scale.set(.85,.72,1.5);d.rotation.y=-k*.3;add(q,ball3(.02,8),char,k*.098,.036,-.37+Math.abs(k)*.045)}q.position.set(t*.19,0,-.12);q.rotation.y=-t*.22;q.userData.s=t;bake(q);return q});
  }else if(type==='deer'){
    const fu=std('#8f5733',{bumpMap:TX.grain,bumpScale:.02,roughness:.95}),cr=std('#ecd6b5',{roughness:.95}),hoof=std('#2a1914',{roughness:.4}),bone=std('#5b3b29',{roughness:.7});sleeve=fu;hand=hoof;pants=fu;boot=hoof;rc=['#f3f5fa','#c3203a'];
    add(torso,lathe([[0,.52],[.17,.53],[.275,.64],[.285,.82],[.25,1.02],[.2,1.18],[.12,1.3]],48),fu);const be=add(torso,ball3(.22),cr,0,.84,-.105);be.scale.set(.86,1.25,.86);const tl=add(torso,fuzzy(.09,.2),cr,0,.68,.29);
    head.position.set(0,1.5,0);const hh=add(head,ball3(.225,36),fu);hh.scale.set(1,1.1,1);const mz=add(head,ball3(.15,28),cr,0,-.085,-.16);mz.scale.set(1.05,.82,1.1);eyes(head,.055,-.2,.09,.032);
    add(head,ball3(.066,20),std('#e01020',{emissive:'#ff0a14',emissiveIntensity:.75,roughness:.25}),0,-.035,-.325,false);const gl=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#ff1410',opacity:.3,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));gl.scale.setScalar(.62);gl.position.set(0,-.035,-.36);head.add(gl);
    for(const s of[-1,1]){const e=add(head,ball3(.1,16),fu,s*.27,.1,.02);e.scale.set(1.3,.62,.4);e.rotation.z=s*.35;const ei=add(head,ball3(.07,14),std('#d9a184'),s*.275,.1,-.015);ei.scale.set(1.3,.55,.3);ei.rotation.z=s*.35;
      const tube=(p,r)=>add(head,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q=>V(s*q[0],q[1],q[2]))),20,r,9),bone);tube([[.08,.2,0],[.16,.36,.03],[.3,.47,.04],[.36,.64,0]],.024);tube([[.17,.37,.03],[.15,.48,-.03],[.17,.57,-.06]],.018);tube([[.29,.46,.04],[.4,.48,.02],[.47,.55,0]],.017);for(const t of[[.36,.64,0],[.17,.57,-.06],[.47,.55,0]])add(head,ball3(.025,10),white,s*t[0],t[1]+.004,t[2])}
    add(head,fuzzy(.09,.3),fu,0,.24,-.04);add(torso,new T.TorusGeometry(.155,.07,14,40).rotateX(Math.PI/2),rib('#f1ead9'),0,1.28,0);add(torso,ball3(.06,20),std('#f0b83c',{metalness:.95,roughness:.18,envMapIntensity:2}),0,1.18,-.21);f.tails.push(tail(torso,knit('#c3203a',.02),.1,1.26,.19,.45));
  }else{
    f.sx=.35;f.hx=.15;f.hip=.52;f.leg=.265;f.sy=1.2;const vel=std('#b51a30',{roughness:.7,bumpMap:TX.grain,bumpScale:.008}),blk=std('#12161e',{roughness:.35}),gold=std('#f0b83c',{metalness:.95,roughness:.2,envMapIntensity:2});sleeve=vel;hand=std('#f3f5fa');pants=std('#8d1326');boot=blk;f.cuff=white;rc=['#e4a93a','#b3273f'];
    add(torso,lathe([[0,.44],[.3,.45],[.42,.56],[.46,.78],[.4,1],[.31,1.19],[.17,1.34],[.1,1.37]],56),vel);add(torso,fur(.41,.07),white,0,.5,0);const bl=add(torso,new T.CylinderGeometry(.45,.465,.115,48,1,true),blk,0,.8,0);add(torso,new T.BoxGeometry(.2,.17,.04),gold,0,.8,-.465);add(torso,new T.BoxGeometry(.11,.085,.045),blk,0,.8,-.468);
    for(let i=0;i<7;i++){const y=.56+i*.1;add(torso,fuzzy(.062,.25,3),white,0,y,-(y<.8?.43+(.03*(1-Math.abs(y-.75)*4)):.46-(y-.8)*.42))}
    head.position.set(0,1.54,0);add(head,ball3(.235,32),std('#efb999',{roughness:.6}));eyes(head,.04,-.215,.08,.026);add(head,ball3(.048,16),std('#e58a74',{roughness:.5}),0,-.02,-.25);for(const s of[-1,1]){const c=add(head,ball3(.055,14),std('#ea8f80'),s*.13,-.025,-.185,false);c.scale.z=.5;const mu=add(head,fuzzy(.075,.18),white,s*.07,-.075,-.225);mu.scale.set(1.35,.62,.75);mu.rotation.z=s*-.28;const br=add(head,fuzzy(.035,.2,3),white,s*.085,.105,-.215);br.scale.set(1.5,.6,.7)}
    for(let i=0;i<34;i++){const a=R(-1.55,1.55),v=R(),r=.215*(1-v*.42);add(head,fuzzy(R(.07,.1)*(1-v*.25),.2,3),white,Math.sin(a)*r,-.07-v*.27,-Math.cos(a)*r*(1-v*.12)-.02-v*.03)}for(let i=0;i<9;i++){const a=(i/8-.5)*2.6;add(head,fuzzy(.075,.2,3),white,Math.sin(a)*.2,-.1,Math.cos(a)*.17)}
    add(head,fur(.235,.06),white,0,.1,0);add(head,new T.SphereGeometry(.24,32,14,0,7,0,1.5),vel,0,.12,0);const hc=new T.TubeGeometry(new T.CatmullRomCurve3([V(0,.2,0),V(.02,.36,.04),V(.12,.46,.12),V(.25,.4,.2),V(.3,.27,.22)]),30,1,18),hp=hc.attributes.position,hu=hc.attributes.uv,cu=hc.parameters.path;for(let i=0;i<hp.count;i++){const u=hu.getX(i),c=cu.getPointAt(u),r=.21*Math.pow(1-u,.8)+.03;hp.setXYZ(i,c.x+(hp.getX(i)-c.x)*r,c.y+(hp.getY(i)-c.y)*r,c.z+(hp.getZ(i)-c.z)*r)}hc.computeVertexNormals();add(head,hc,vel);f.pom=add(head,fuzzy(.085,.24),white,.31,.22,.225);
  }
  const ar=type==='snowman'?[.03,.026]:type==='penguin'?[.082,.07]:type==='santa'?[.105,.092]:[.078,.066];
  f.arms=[1,-1].map(s=>({s,u:limb(body,ar[0],sleeve,1),l:limb(body,ar[1],sleeve,1),h:type==='snowman'?null:add(body,ball3(type==='santa'?.092:type==='penguin'?.08:.078,20),hand),c:f.cuff&&type==='santa'?add(body,fur(.095,.035),white):null}));
  if(f.wing){const q=ball3(1,28),p=q.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=1-.34*y;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k+.22*(1-y*y))}q.computeVertexNormals();
    for(const m of f.arms){m.u.visible=m.l.visible=m.h.visible=false;m.fl=add(body,q,f.wing)}}
  if(!f.snow){f.legs=[1,-1].map(s=>{const b=new T.Group();body.add(b);const bt=add(b,ball3(.1,20),boot,0,.075,-.045);bt.scale.set(.88,.72,1.45);add(b,new T.CylinderGeometry(.085,.09,.14,18),boot,0,.14,.015);if(f.sole){const so=add(b,ball3(.104,20),f.sole,0,.03,-.045);so.scale.set(.92,.3,1.5)}if(f.cuff)add(b,fur(.088,.032),f.cuff,0,.215,.015);return{s,u:limb(body,type==='santa'?.125:.1,pants,1),l:limb(body,type==='santa'?.11:.085,pants,1),b}})}
  f.r=racket(body,...rc);head.userData.keep=1;if(f.pom)f.pom=null;
  const at=head.position.clone();torso.remove(head);head.position.set(0,0,0);bake(head);head.position.copy(at);bake(torso);torso.add(head);bake(f.r);if(f.legs)f.legs.forEach(l=>bake(l.b));
  f.blobs=(f.legs||[0]).map(()=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),sprite('#12020c',.8,false));m.rotation.x=-Math.PI/2;m.scale.setScalar(f.snow?1.35:.5);m.position.y=.012;m.userData.keep=1;m.renderOrder=-5;o.add(m);return m});return f;
}
const M5=new T.Matrix4();
const KEY={ready:[[.24,.94,-.42],[-.42,.8,-.5],.0],
  f0:[[.52,1.12,.34],[.25,.85,.5],-.95],f1:[[.62,.86,-.36],[.9,.12,-.42],-.05],f2:[[-.3,1.42,-.3],[-.45,.55,.72],.85],
  b0:[[-.42,1.02,.26],[-.35,.75,.6],1.0],b1:[[-.5,.88,-.42],[-.9,.12,-.42],.15],b2:[[.46,1.46,-.28],[.45,.6,.65],-.75],
  o0:[[.36,1.42,.28],[-.1,-.35,.9],-.55],o1:[[.2,1.78,-.18],[.05,1,-.16],.1],o2:[[-.3,.72,-.42],[-.4,-.75,-.4],.6],
  cb0:[[-.4,1.42,.12],[-.15,.95,.3],.95],cb1:[[-.55,.95,-.42],[-.9,.32,-.2],.3],cb2:[[-.12,.62,-.62],[-.35,.15,-.9],-.15],
  cf0:[[.45,1.42,.12],[.15,.95,.3],-.9],cf1:[[.58,.92,-.42],[.9,.32,-.2],-.2],cf2:[[.1,.62,-.62],[.35,.15,-.9],.25],
  vb0:[[-.38,1.2,-.22],[-.45,.88,.05],.55],vb1:[[-.52,1.1,-.5],[-.7,.7,-.25],.25],vb2:[[-.4,1.0,-.62],[-.6,.65,-.45],.12],
  vf0:[[.45,1.2,-.2],[.45,.88,.05],-.5],vf1:[[.58,1.1,-.5],[.7,.7,-.25],-.2],vf2:[[.42,1.0,-.62],[.55,.65,-.5],-.05],
  rest:[[.5,.98,-.2],[.42,.9,.06],-.12],
  win:[[.38,1.8,-.05],[.25,1,-.05],0]};
const kv=k=>[V(...KEY[k][0]),V(...KEY[k][1]).normalize(),KEY[k][2]],tA=V(),tB=V();
function pose(f,a,dt){
  const d=a.dir,vx=a.vx*d,vz=-a.vz*d,sp=Math.hypot(vx,vz),b=g.ball,mine=g.phase==='rally'&&b.last!==(a===g.me?0:1),serving=(g.phase==='ready'||g.phase==='toss')&&a===(g.server?g.op:g.me);
  f.o.position.set(a.x,0,-a.z);
  const S=f.o.scale.x,bl=V((b.x-a.x)*d/S,b.y/S,-(b.z-a.z)*d/S);
  const str=a.stretch||0,reach=(a.side*d>0?1:-1)*str;
  let H,D,tw,rate=13;const side=a.side*d>0?'f':'b',near=mine&&Math.abs(b.z-a.z)<13;
  if(a.sw>=0){
    const p=a.over?'o':(a.kind==='slice'?'c':a.kind==='volley'?'v':'')+side,u=a.sw,A=u<.28?[p+0,p+1,u/.28]:u<.66?[p+1,p+2,(u-.28)/.38]:[p+2,p+2,0],t=u<.28?A[2]*A[2]:smooth(0,1,A[2]),x=kv(A[0]),y=kv(A[1]);
    H=x[0].lerp(y[0],t);D=x[1].lerp(y[1],t).normalize();tw=mix(x[2],y[2],t);if(!a.over){const lift=clamp((a.hy||.9)/S-.95,-.45,.5)*Math.sin(clamp(u/.5,0,1)*Math.PI);H.y+=lift;H.x+=(side==='f'?.3:-.3)*str;D.y*=1-.6*str}rate=75;
  }else if(a.cheer>0)[H,D,tw]=kv('win');
  else if(g.phase==='toss'&&serving)[H,D,tw]=kv('o0');
  else if(near||(a===g.me&&g.charge&&g.phase==='rally'))[H,D,tw]=kv(b.y>2.3&&Math.abs(b.z-a.z)<7?'o0':side+'0');
  else if(a.rest)[H,D,tw]=kv('rest');
  else[H,D,tw]=kv('ready');
  if(a===g.me&&g.charge&&g.phase==='rally'&&a.sw<0){const p=clamp(g.charge.t/.9,0,1);tw*=1+p*.3;H.z+=p*.12;H.y+=p*.08-(calm?0:Math.sin(time*40)*.008*p)}
  const k=1-Math.exp(-dt*rate);f.H.lerp(H,k);f.D.lerp(D,k).normalize();f.tw+=(tw-f.tw)*k;
  // body: lean, crouch, breathing
  const kk=1-Math.exp(-dt*9);f.lx+=(clamp(vx*.028+(a.push||0)*d*.13,-.27,.27)+reach*(f.slide?.72:.32)-f.lx)*kk*(str>.1?2:1);f.lz+=(clamp(vz*.035,-.2,.2)-f.lz)*kk;
  const run=clamp(sp/3.5,0,1),st=a.step,idle=calm?0:Math.sin(time*(g.phase==='rally'?7:2.4)+d)*.012,jump=a.cheer>0&&!calm?Math.abs(Math.sin(a.cheer*8))*.26:a.hop>0&&!calm&&sp<2?Math.sin(a.hop/.26*Math.PI)*.075:0;
  let by=-.055+idle+Math.abs(Math.sin(st))*.045*run-(a.sw>=0&&a.sw<.3?.03:0)-str*.13+jump;
  if(f.snow){const h=Math.abs(Math.sin(st*(f.slide?.9:.6)))*run*(1-str);by=h*(f.slide?.05:.2)+jump-(f.slide?str*.11:0);const q=1+(h-.4)*(f.slide?.05:.12)*run+idle*1.4;f.body.scale.set(1/Math.sqrt(q),q,1/Math.sqrt(q))}
  if(f.feet){const w=Math.sin(st*.9)*run*(1-str);f.body.rotation.z=w*.15;for(const q of f.feet){q.position.y=Math.max(0,-w*q.userData.s)*.1-Math.min(0,by)*.6+.0;q.position.z=-.12-w*q.userData.s*.12;q.rotation.x=-Math.max(0,-w*q.userData.s)*.5}}
  f.body.position.y=by;f.sh=(f.sh||0)+(reach*.46-(f.sh||0))*Math.min(1,dt*16);f.body.position.x=f.sh;f.torso.rotation.set(f.lz*.9-(f.snow?0:.09),f.tw*(f.snow?.7:.62),-f.lx);f.torso.updateMatrix();
  // head follows the ball
  const yaw=clamp(Math.atan2(-(bl.x),-(bl.z))-f.tw*.62,-1.05,1.05),pit=clamp((bl.y-1.5)/Math.max(1.4,Math.hypot(bl.x,bl.z)),-.4,.75);f.head.rotation.y+=(yaw*.8-f.head.rotation.y)*kk;f.head.rotation.x+=(pit*.8-f.head.rotation.x)*kk;
  // arms
  const left=serving?tA.copy(bl).add(tB.set(0,-.06-by,0)):a.cheer>0?tA.set(-.42,1.75,0):a.rest?tA.set(-.5,.78,-.16):a.sw>=0&&side==='f'||near&&side==='f'?tA.set(-.42,1.1,-.42):a.sw>=0&&!a.over||near?tA.copy(f.H).addScaledVector(f.D,.13):tA.copy(f.H).addScaledVector(f.D,.25);
  if(serving&&g.phase==='toss')left.set(-.12,1.72,-.32);f.L.lerp(left,1-Math.exp(-dt*(serving?22:16)));
  for(const m of f.arms){
    const sh=tB.set(m.s*f.sx,f.sy,0).applyMatrix4(f.torso.matrix).clone(),[el,ha]=ik(sh,m.s>0?f.H:f.L,f.l1,f.l2,V(m.s*.55,-1,.45));setLimb(m.u,sh,el);setLimb(m.l,el,ha);if(m.h)m.h.position.copy(ha);
    if(m.fl){const y=ha.clone().sub(sh),l=Math.max(.3,y.length());y.normalize();const x=V(m.s,.15,0);x.addScaledVector(y,-x.dot(y));if(x.lengthSq()<.04)x.set(0,1,0).addScaledVector(y,-y.y);x.normalize();m.fl.quaternion.setFromRotationMatrix(M5.makeBasis(x,y,V().crossVectors(x,y)));m.fl.position.copy(sh).lerp(ha,.56);m.fl.scale.set(.045,l*.7,.15)}
    if(m.c){m.c.position.copy(ha).lerp(el,.24);m.c.quaternion.setFromUnitVectors(UP,ha.clone().sub(el).normalize())}
    if(m.s>0){f.r.position.copy(ha);const y=f.D,z=V(0,.12,1);z.addScaledVector(y,-z.dot(y));if(z.lengthSq()<.02)z.set(0,1,0).addScaledVector(y,-y.y);z.normalize();const x=V().crossVectors(y,z);f.r.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))}
  }
  if(f.legs)for(const l of f.legs){
    const ph=st+(l.s>0?0:Math.PI),dx=sp>.05?vx/sp:0,dz=sp>.05?vz/sp:0,am=.3*run,sn=Math.sin(ph),x=mix(l.s*mix(.2,.12,run)+dx*Math.cos(ph)*am,l.s*Math.sign(reach||1)>0?reach*.42:-reach*.3,str),z=dz*Math.cos(ph)*am+(1-run)*l.s*-.06,y=Math.max(0,sn)*.2*run-by+jump+(jump?.02:0);
    const hp=V(l.s*f.hx,f.hip,0).applyMatrix4(f.torso.matrix),[kn,an]=ik(hp,V(x,y+.15,z),f.leg,f.leg,V(l.s*.25,0,-1));setLimb(l.u,hp,kn);setLimb(l.l,kn,an);l.b.position.set(an.x,an.y-.15,an.z);l.b.rotation.x=-Math.max(0,sn)*.55*run*(dz<0?1:-.3);l.b.rotation.y=-l.s*.22*(1-run);
  }
  f.blobs.forEach((m,i)=>{const l=f.legs&&f.legs[i];m.position.x=l?l.b.position.x+f.sh:f.sh;m.position.z=l?l.b.position.z-.03:0;m.material.opacity=.8*clamp(1-(l?l.b.position.y+by:by)*4,0,1)});
  f.tails.forEach(t=>tailStep(t,clamp(-vx*.05-f.tw*.05,-.4,.4),clamp(-vz*.045,-.1,.4)*(t.position.z<0?-.2:1),dt));if(f.pom)f.pom.rotation.x=time;
}

/* ---------- ball, particles, snow ---------- */
function ballMake(){
  const t=canvasTex(256,128,(c,w,h)=>{c.fillStyle='#dcf03c';c.fillRect(0,0,w,h);for(let i=0;i<2600;i++){c.fillStyle=Math.random()<.5?'rgba(255,255,190,.3)':'rgba(120,140,0,.25)';c.fillRect(Math.random()*w,Math.random()*h,2,1)}c.strokeStyle='#fbfff0';c.lineWidth=6;c.beginPath();for(let x=0;x<=w;x+=4)c.lineTo(x,h/2+Math.sin(x/w*Math.PI*4)*h*.26);c.stroke()});
  ball=add(scene,ball3(.095,28),std('#fff',{map:t,emissive:'#c8e020',emissiveMap:t,emissiveIntensity:.55,roughness:.9}));
  trail=new T.InstancedMesh(ball3(.085,10),new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}),26);trail.frustumCulled=false;for(let i=0;i<26;i++)trail.setColorAt(i,new T.Color(0));scene.add(trail);
  flash=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#f4ffb0',transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false}));scene.add(flash);
  const ring=(a,b,c,o)=>{const m=new T.Mesh(new T.RingGeometry(a,b,72),new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:T.DoubleSide,fog:false,depthTest:false}));m.renderOrder=8;scene.add(m);m.visible=false;return m};
  marks.land=ring(.27,.34,'#ffffff',.85);marks.land.rotation.x=-Math.PI/2;marks.land.material.depthTest=true;marks.dot=ring(0,.07,'#ffffff',.85);marks.dot.rotation.x=-Math.PI/2;marks.time=ring(.945,1,'#ffffff',.85);
  marks.aim=new T.Group();scene.add(marks.aim);const am=new T.MeshBasicMaterial({color:'#e4fb45',transparent:true,opacity:.95,depthWrite:false,fog:false,depthTest:false});marks.aim.userData.m=am;
  for(let i=0;i<4;i++){const a=new T.Mesh(new T.RingGeometry(.76,1,24,1,i*Math.PI/2+.22,Math.PI/2-.44),am);a.rotation.x=-Math.PI/2;a.renderOrder=8;marks.aim.add(a)}{const a=new T.Mesh(new T.CircleGeometry(.2,24),am);a.rotation.x=-Math.PI/2;a.renderOrder=8;marks.aim.add(a)}
  {const a=new T.Mesh(new T.ConeGeometry(.2,.42,4),am);a.rotation.x=Math.PI;a.renderOrder=9;marks.aim.add(a);marks.aim.userData.a=a}
  marks.pow=new T.Mesh(new T.RingGeometry(.74,.92,96),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{p:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float p;void main(){float a=fract(atan(q.x,-q.y)/6.2831853+1.);float on=step(a,p);vec3 c=mix(vec3(.8,1.,.2),vec3(2.2,.35,.1),smoothstep(.35,1.,p));gl_FragColor=vec4(mix(vec3(.9,.95,1.),c,on),mix(.22,.95,on));}'}));marks.pow.rotation.x=-Math.PI/2;marks.pow.renderOrder=7;scene.add(marks.pow);
  const n=260,q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));q.setAttribute('k',new T.Float32BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage));
  puffs=new T.Points(q,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{s:{value:1}},vertexShader:'attribute vec4 k;varying vec4 c;uniform float s;void main(){c=k;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=s*.2/-p.z*(1.3-k.a*.4);}',fragmentShader:'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,d)*c.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);}'}));puffs.frustumCulled=false;scene.add(puffs);
}
function snowfall(){
  const n=calm?300:small?1300:2600,p=[],k=[];for(let i=0;i<n;i++){p.push(R(-24,24),R(0,17),R(-34,25));k.push(R(7),R(.5,1.5),R()<.06?2.1:R(.55,1.15))}
  const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('k',new T.Float32BufferAttribute(k,3));
  snow=new T.Points(q,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},s:{value:1}},vertexShader:`attribute vec3 k;uniform float t,s;varying float a;void main(){vec3 q=position;q.y=mod(q.y-t*(.75+k.y*.55),17.);q.x+=sin(t*.6*k.y+k.x)*.7+t*.22;q.x=mod(q.x+24.,48.)-24.;q.z+=cos(t*.5+k.x*2.)*.5;vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*p;float d=-p.z;gl_PointSize=clamp(s*.052*k.z/d,1.2,s*.012);float lit=smoothstep(15.,3.,abs(q.x))*.6+.4;a=lit*smoothstep(1.5,5.,d)*(d<9.?.38:.85);}`,fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.93,.96,1.),smoothstep(1.,.15,d)*a);}'}));
  snow.frustumCulled=false;snow.renderOrder=6;scene.add(snow);
  const m=1500,sp=[],sk=[];for(let i=0;i<m;i++){const s=R()<.5?-1:1,x=s*R(8.6,20),z=R(-22,15);sp.push(x,land(x,z)+.03,z);sk.push(R(7),R(1,3),R(.5,1))}
  const sq=new T.BufferGeometry();sq.setAttribute('position',new T.Float32BufferAttribute(sp,3));sq.setAttribute('k',new T.Float32BufferAttribute(sk,3));
  const gl=new T.Points(sq,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:snow.material.uniforms,vertexShader:'attribute vec3 k;uniform float t,s;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.5,s*.03*k.z/-p.z);a=pow(max(0.,sin(t*k.y*.7+k.x)),14.);}',fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.4,1.6,2.)*a*smoothstep(1.,0.,d),1.);}'}));gl.frustumCulled=false;scene.add(gl);
}

/* ---------- light ---------- */
function lights(){
  scene.add(new T.HemisphereLight('#4f6cc0','#3d3560',.26));
  const moon=new T.DirectionalLight('#6f8fe6',.26);moon.position.set(14,13,-30);scene.add(moon);
  const spot=(c,i,p,t,a,sh,r=3)=>{const l=new T.SpotLight(c,i,0,a,.85,0);l.position.set(...p);l.target.position.set(...t);scene.add(l,l.target);if(sh){l.castShadow=true;l.shadow.mapSize.set(sh,sh);l.shadow.camera.near=6;l.shadow.camera.far=60;l.shadow.bias=-.0004;l.shadow.normalBias=.012;l.shadow.radius=r}return l};
  const q=small?1024:2048;
  spot('#ffdcb0',.78,[-13,15,-17],[1,0,2],.82,q);fill=spot('#fff0dd',.62,[13,17,18],[0,0,-3],.74,small?0:1024,3);spot('#8fb4ff',.34,[14,13,-20],[-1,0,3],.8,0);
}
function envmap(){
  const s=new T.Scene();s.add(new T.Mesh(ball3(30,24),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;void main(){float e=normalize(d).y;gl_FragColor=vec4(mix(vec3(.22,.2,.3),mix(vec3(.16,.2,.36),vec3(.03,.07,.16),smoothstep(0.,.7,e)),smoothstep(-.15,.1,e)),1.);}'})));
  for(const[x,z,c]of[[-13,-17,[14,11,8]],[13,-17,[9,10,13]],[13,17,[12,11,9]],[-13,17,[7,6,5]]]){const p=new T.Mesh(new T.PlaneGeometry(5,3),glow(...c,{side:T.DoubleSide}));p.position.set(x,13,z);p.lookAt(0,0,0);s.add(p)}
  const pm=new T.PMREMGenerator(ren);scene.environment=pm.fromScene(s,.03).texture;pm.dispose();
}
const FINAL={uniforms:{tDiffuse:{value:null},t:{value:0},o:{value:new T.Vector3(0,0,1)}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 u;uniform highp sampler2D tDiffuse;uniform float t;uniform vec3 o;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 c=texture2D(tDiffuse,(u-.5)*o.z+.5+o.xy).rgb;vec2 q=u-.5;float v=dot(q,q);c*=1.-smoothstep(.16,.62,v)*.62;
  c=aces(c*.92);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.22);c+=vec3(.0,.006,.018)*(1.-l);
  c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.013;gl_FragColor=vec4(c,1.);}`};

/* ---------- cached scenery ---------- */
/* The scenery is heavy, so it is rendered once per camera position into a wide plate with depth.
   A camera that only turns and zooms can be served from that plate exactly: each pixel looks up the plate along its own ray. */
let still=[],quad;const plates={live:null,shot:null};let onAir='live';
const NEAR={live:5,shot:.8}; // nothing is ever closer than this to either camera; the further out, the finer the depth at the court
function plateMake(slot,eye,quat,hx,hy,w,h){ // hx, hy: tangents of the half angles covered
  const old=plates[slot];if(old&&(old.rt.width!==w||old.rt.height!==h)){old.rt.depthTexture.dispose();old.rt.dispose();plates[slot]=null}
  const p=plates[slot]||(plates[slot]={rt:new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)}),q:new T.Quaternion(),t:new T.Vector2()});
  const c=new T.PerspectiveCamera(2*Math.atan(hy)*180/Math.PI,hx/hy,NEAR[slot],cam.far);p.n=NEAR[slot];c.position.copy(eye);c.quaternion.copy(quat);c.updateMatrixWorld(true);p.q.copy(quat);p.t.set(hx,hy);
  const rest=scene.children.filter(o=>!still.includes(o)&&!o.isLight&&!(o.isObject3D&&o.type==='Object3D')&&o.visible);
  rest.forEach(o=>o.visible=false);still.forEach(o=>o.visible=true);const bg=ren.getClearColor(new T.Color()),ba=ren.getClearAlpha();
  ren.setClearColor('#141a38',0);ren.shadowMap.needsUpdate=true;ren.setRenderTarget(p.rt);ren.clear();ren.render(scene,c);ren.setRenderTarget(null);ren.setClearColor(bg,ba);
  rest.forEach(o=>o.visible=true);still.forEach(o=>o.visible=false);
}
function quadMake(){
  quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthFunc:T.AlwaysDepth,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{c:{value:null},d:{value:null},px:{value:new T.Vector2()},m:{value:new T.Matrix3()},tc:{value:new T.Vector2()},tp:{value:new T.Vector2()},nf:{value:new T.Vector2(.5,600)},np:{value:.5}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 u;uniform highp sampler2D c,d; // without highp, phones read the depth so coarsely that the snow shows through the court
    uniform vec2 px,tc,tp,nf;uniform float np;uniform mat3 m;
    void main(){vec3 r=m*vec3((u*2.-1.)*tc,-1.);if(r.z>=-.01)discard;vec2 v=r.xy/(-r.z*tp)*.5+.5;if(v.x<0.||v.x>1.||v.y<0.||v.y>1.)discard;
    float a=0.;vec3 k=vec3(0.);for(int i=0;i<4;i++){vec2 o=v+(vec2(mod(float(i),2.),floor(float(i)/2.))-.5)*px;float s=step(texture2D(d,o).r,.9998);a+=s*.25;k+=texture2D(c,o).rgb*.25;}if(a<=0.)discard;
    float z=texture2D(d,v).r*2.-1.,n=nf.x,f=nf.y,t=2.*np*f/(f+np-z*(f-np))/-r.z;gl_FragDepth=clamp(((f+n-2.*f*n/t)/(f-n))*.5+.5,0.,1.);gl_FragColor=vec4(k/a,a);}`}));
  quad.frustumCulled=false;quad.renderOrder=-50;scene.add(quad);
}
const Q1=new T.Quaternion(),M4=new T.Matrix4();
function quadAim(){ // point the plate lookup along the camera's present direction
  const p=plates[onAir],u=quad.material.uniforms,t=Math.tan(cam.fov*Math.PI/360);u.c.value=p.rt.texture;u.d.value=p.rt.depthTexture;u.px.value.set(1/p.rt.width,1/p.rt.height);
  u.nf.value.set(cam.near,cam.far);u.np.value=p.n;u.tc.value.set(t*cam.aspect,t);u.tp.value.copy(p.t);u.m.value.setFromMatrix4(M4.makeRotationFromQuaternion(Q1.copy(p.q).invert().multiply(cam.quaternion)));
}

/* ---------- public ---------- */
function init(state,canvas){
  g=state;ren=new T.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'high-performance'});ren.outputEncoding=T.sRGBEncoding;ren.toneMapping=T.ACESFilmicToneMapping;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;
  {const x=ren.getContext().getExtension('WEBGL_debug_renderer_info'),n=x?ren.getContext().getParameter(x.UNMASKED_RENDERER_WEBGL):'';if(/Intel|UHD|Iris|Mali|SwiftShader/i.test(n))level=3} // integrated graphics start lighter
  scene=new T.Scene();scene.fog=new T.FogExp2('#26305a',.0105);cam=new T.PerspectiveCamera(38,1,.5,600);
  textures();envmap();lights();const from=()=>scene.children.length,keepStill=n=>still.push(...scene.children.slice(n).filter(o=>!bulbs.some(b=>b.im===o)));
  let n=from();mountains();ground();forest();bigTree();
  cabin(-27,-43,8,.42,'#b98a78');cabin(9.5,-41,8.5,-.12,'#c49a7a');cabin(27,-46,9,-.5,'#a88a92');cabin(-14,-55,8,.15,'#b98a78');cabin(1,-60,8,.05,'#a88a92');masts();lanterns();keepStill(n);
  skyDome();court();stands();props();netMake();ballMake();snowfall();quadMake();
  smoke.forEach(k=>{k.s.renderOrder=-10;scene.add(k.s)});
  me=figure('me');me.o.scale.setScalar(1.12);scene.add(me.o);for(const k of['snowman','penguin','deer','santa']){const f=foes[k]=figure(k);f.o.scale.setScalar(k==='penguin'?1.2:1.3);f.o.rotation.y=Math.PI;f.o.visible=false;scene.add(f.o)}
  scene.traverse(o=>{if(o.isMesh&&o.material.envMapIntensity===1)o.material.envMapIntensity=.42});
}
/* ---------- studio: opponent portraits and the entrances on the menu stage ---------- */
let stu=null;
function studio(){
  if(stu)return stu;const s=new T.Scene();s.environment=scene.environment;s.add(new T.HemisphereLight('#a9c0ff','#5a3a50',.55));const a=new T.DirectionalLight('#ffe6c8',1.5);a.position.set(-2.4,3.4,3);const b=new T.DirectionalLight('#7fa8ff',1.6);b.position.set(3,2.6,-3);s.add(a,b);
  const kit=new T.Group();s.add(kit);const im=(geo,m,n)=>{const o=new T.InstancedMesh(geo,m,n);o.frustumCulled=false;kit.add(o);return o};
  const st=new T.Shape();for(let i=0;i<8;i++){const q=i*Math.PI/4,l=i%2?.032:.13;st[i?'lineTo':'moveTo'](Math.sin(q)*l,Math.cos(q)*l)}
  const snowball=new T.Mesh(ball3(.5,36),std('#eef3ff',{bumpMap:TX.grain,bumpScale:.05,roughness:.85,emissive:'#1c2a4a',emissiveIntensity:.35}));kit.add(snowball);
  const gifts=[['#c3203a','#f6e3a6'],['#1f8a80','#f4efe3'],['#e4a93a','#b3273f'],['#2f5aa6','#f4efe3'],['#f4efe3','#c3203a']].map(([c,k])=>{const o=new T.Group(),m=std(k,{roughness:.4});add(o,new T.BoxGeometry(.3,.26,.3),std(c,{roughness:.55}));add(o,new T.BoxGeometry(.06,.27,.31),m);add(o,new T.BoxGeometry(.31,.27,.06),m);for(const t of[-1,1]){const l=add(o,new T.TorusGeometry(.055,.016,8,18),m,t*.05,.17,0);l.rotation.z=t*.5}bake(o);kit.add(o);return o});
  const nose=new T.Sprite(new T.SpriteMaterial({map:softTex,color:'#ff2a1c',transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}));kit.add(nose);
  const sh=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),sprite('#08020a',.7,false));sh.position.y=.01;kit.add(sh);
  return stu={s,kit,figs:{},cam:new T.PerspectiveCamera(24,1,.1,40),snowball,gifts,nose,sh,puff:im(ball3(1,10),std('#f3f7ff',{roughness:.95}),70),star:im(new T.ShapeGeometry(st),new T.MeshBasicMaterial({color:'#ffd75a',side:T.DoubleSide}),22),ps:[],ss:[],type:null,t:0,F:0,a:null};
}
const cast=t=>{const u=studio();if(!u.figs[t]){const f=u.figs[t]=figure(t);u.s.add(f.o)}for(const k in u.figs)u.figs[k].o.visible=k===t;return u.figs[t]};
const still0=()=>({dir:-1,x:0,z:0,vx:0,vz:0,side:1,sw:-1,step:0,cheer:0,stretch:0,hop:0,push:0,rest:true});
function posed(f,a,dt){const q={phase:g.phase,ball:g.ball};g.phase='x';g.ball={x:1.2,y:1.6,z:-6};pose(f,a,dt);g.phase=q.phase;g.ball=q.ball}
function portrait(type,canvas){ // small studio shot for the opponent cards
  const u=studio(),f=cast(type),ac=still0(),w=canvas.width,c=u.cam;u.kit.visible=false;for(let i=0;i<40;i++)posed(f,ac,1/30);f.o.rotation.set(0,Math.PI-.35,0);f.o.scale.setScalar(1);for(const b of f.blobs)b.visible=true;
  c.aspect=1;c.position.set(.1,1.55,5.35);c.lookAt(0,1.08,0);c.updateProjectionMatrix();ren.setPixelRatio(1);ren.setSize(w,w,false);ren.setClearColor(0,0);ren.render(u.s,c);canvas.getContext('2d').drawImage(ren.domElement,0,0,w,w);
}
/* entrances. Each returns where the figure is at time t; marks (e.g. the landing) fire once through at(). */
const back=(u,k=1)=>1-Math.exp(-6.5*u)*Math.cos(15*u)*k; // springs to 1
const SHOW={
  snowman(t,at,u){ // a snowball rolls in, bursts, and out he springs
    const E=.85;u.snowball.visible=t<E;if(t<E){const q=t/E,x=5.2*(1-q)*(1-q*.35),r=mix(.5,1.15,q);u.snowball.scale.setScalar(r);u.snowball.position.set(u.cx+x,r*.5,0);u.snowball.rotation.z=-x/(r*.5)*-1;if(Math.random()<.5)puff(u.cx+x+.3,.1,.1,1,.5);return{hide:1}}
    at(0,()=>{puff(u.cx,.6,.1,34,1.7)});return{s:back(t-E,.85),win:t>E+.35,y:0};
  },
  penguin(t,at,u){ // slides in on the belly, spins once, pops up
    const A=.8,B=1.25,C=1.55;if(t<B){const q=clamp(t/A,0,1),x=5.4*(1-q)*(1-q),sp=smooth(A-.25,B,t);if(t<A&&Math.random()<.7)puff(u.cx+x+.5,.06,.15,1,.45);at(0,()=>{});return{x,y:.36,rx:-1.42,ry:Math.PI/2+sp*Math.PI*2,run:0}}
    const q=clamp((t-B)/(C-B),0,1);if(q>=1)at(1,()=>puff(u.cx,.06,.1,14,.9));return{y:.36*(1-q)+Math.sin(q*Math.PI)*.75,rx:-1.42*(1-smooth(0,1,q)),ry:mix(Math.PI/2,Math.PI-.3,smooth(0,1,q)),s:q<1?1:1-.24*Math.exp(-7*(t-C))*Math.cos(16*(t-C)),win:t>C+.12};
  },
  deer(t,at,u){ // somersault from the wings, lands, and the nose lights up
    const E=.8;if(t<E){const q=t/E;return{x:-5.2*(1-q),y:4*.95*q*(1-q),rz:-Math.PI*2*smooth(.12,.95,q),ry:mix(-Math.PI/2,Math.PI-.3-2*Math.PI,smooth(.5,1,q)),step:q*7}}
    at(0,()=>puff(u.cx,.06,.1,18,1.2));const v=t-E,n=clamp((v-.3)/.5,0,1);u.nose.visible=n>0&&n<1;u.nose.position.set(u.cx+.12,1.47,.6);u.nose.scale.setScalar(.6+Math.sin(n*Math.PI)*3.2);u.nose.material.opacity=Math.sin(n*Math.PI)*.95;return{s:1-.3*Math.exp(-7*v)*Math.cos(16*v),win:v>.55};
  },
  santa(t,at,u){ // straight down, a heavy landing, and the presents jump out
    const E=.5;if(t<E){const q=t/E;return{y:5*(1-q*q)}}const v=t-E;at(0,()=>{puff(u.cx,.08,.1,30,1.9)});
    u.gifts.forEach((o,i)=>{const w=v-.04-i*.05;o.visible=w>0;if(w<=0)return;const vx=[-1.7,1.35,-.95,.8,-2.4][i],T1=.92,h=w<T1?4.6*w-5*w*w:Math.max(0,Math.sin((w-T1)*9)*.16*Math.exp(-(w-T1)*4)),x=vx*Math.min(w,T1+.12);o.position.set(u.cx+x*(u.asp<2?.62:1),.13+Math.max(0,h),i%2?.55:.2);const z=1-smooth(0,T1,w);o.rotation.set(z*5*(i%2?1:-1),i*.7+z*3,z*4);o.scale.setScalar(back(w,.9))});
    return{s:1-.36*Math.exp(-6*v)*Math.cos(14*v),win:v>.45};
  }};
const ZOOM={snowman:1.06,penguin:1.3,deer:1.05,santa:1.02};
const SHINE={snowman:1.25,penguin:1.7,deer:1.4,santa:1.0}; // when the stars burst
function puff(x,y,z,n,v){for(let i=0;i<n&&stu.ps.length<70;i++){const a=Math.random()*6.28,q=v*(.35+Math.random()*.8);stu.ps.push({x,y,z,vx:Math.cos(a)*q,vy:Math.random()*q*1.3+.2,vz:Math.sin(a)*q*.6,r:.04+Math.random()*.07,t:0})}}
function stagePlay(type){const u=studio();u.type=type;u.t=calm?9:0;u.F=0;u.fired={};u.a=still0();u.ps=[];u.ss=[];u.n=0}
function stageDraw(canvas,dt){
  const u=stu;if(!u||!u.type)return;const bx=canvas.getBoundingClientRect();if(bx.bottom<4||bx.top>H||!bx.width)return;
  u.t+=dt;u.n++;const t=u.t,busy=t<3.4;if(!busy&&u.n%2)return; // resting: every other frame is enough
  const k=Math.min(devicePixelRatio||1,1.5,PW/bx.width,PH/bx.height),w=Math.round(bx.width*k),h=Math.round(bx.height*k);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const c=u.cam,V0=3.3;u.asp=w/h;u.cx=V0*u.asp*(u.asp<2?.2:.22);c.aspect=u.asp;c.position.set(0,1.85,7.75);c.lookAt(0,1.13,0);c.updateProjectionMatrix();
  const f=cast(u.type),at=(i,fn)=>{if(!u.fired[i]){u.fired[i]=1;fn()}};u.kit.visible=true;u.snowball.visible=u.nose.visible=false;for(const o of u.gifts)o.visible=false;
  const p=SHOW[u.type](t,at,u),a=u.a;if(p.win&&!u.F){u.F=1;a.cheer=calm?0:1.5}a.cheer=Math.max(0,a.cheer-dt);a.step=p.step||0;posed(f,a,Math.min(dt*(busy?1:2),.05));
  if(t>SHINE[u.type]&&!u.fired.star&&!calm){u.fired.star=1;for(let i=0;i<22;i++){const q=i/22*6.28+Math.random()*.2,v=1.7+Math.random()*1.5;u.ss.push({x:u.cx,y:1.15,vx:Math.cos(q)*v*1.25,vy:Math.sin(q)*v,r:.6+Math.random()*1.1,w:Math.random()*4-2,t:0})}}
  const s=p.s===undefined?1:Math.max(.12,p.s),o=f.o,Z=ZOOM[u.type],pv=.95*Z,rz=p.rz||0;o.visible=!p.hide;o.scale.set(Z/Math.sqrt(s),Z*s,Z/Math.sqrt(s));o.rotation.order='YXZ';o.rotation.set(p.rx||0,p.ry===undefined?Math.PI-.3:p.ry,0);if(rz){o.rotation.order='ZYX';o.rotation.set(0,p.ry,rz)}
  o.position.set(u.cx+(p.x||0)+(rz?pv*Math.sin(rz):0),(p.y||0)+(rz?pv-pv*Math.cos(rz):0),0);const up=(p.y||0)>.05||p.rx;for(const b of f.blobs)b.visible=!up&&!p.hide;
  u.sh.visible=!!(up&&!p.hide)||u.snowball.visible;u.sh.position.x=u.snowball.visible?u.snowball.position.x:u.cx+(p.x||0)-(p.rx?.45:0);u.sh.scale.setScalar(1.5/(1+(p.y||0)*.8));u.sh.material.opacity=.7/(1+(p.y||0)*1.6);
  const M=(im,list,fn)=>{for(let i=0;i<im.count;i++){const q=list[i];if(q)fn(q);else D3.scale.setScalar(0);D3.updateMatrix();im.setMatrixAt(i,D3.matrix)}im.instanceMatrix.needsUpdate=true};
  for(const q of u.ps){q.t+=dt;q.vy-=5*dt;q.x+=q.vx*dt;q.y=Math.max(.03,q.y+q.vy*dt);q.z+=q.vz*dt}u.ps=u.ps.filter(q=>q.t<.85);for(const q of u.ss){q.t+=dt;q.vx*=1-1.9*dt;q.vy*=1-1.9*dt;q.x+=q.vx*dt;q.y+=q.vy*dt}u.ss=u.ss.filter(q=>q.t<1.15);
  M(u.puff,u.ps,q=>{D3.rotation.set(0,0,0);D3.position.set(q.x,q.y,q.z);D3.scale.setScalar(q.r*(1-q.t/.85))});M(u.star,u.ss,q=>{D3.position.set(q.x,q.y,-.7);D3.rotation.set(0,0,q.t*q.w);D3.scale.setScalar(q.r*Math.sin(Math.min(1,q.t/1.15)*Math.PI)*1.25)});D3.rotation.set(0,0,0);
  ren.setRenderTarget(null);ren.setViewport(0,0,w,h);ren.setScissor(0,0,w,h);ren.setScissorTest(true);ren.setClearColor(0,0);ren.clear();ren.render(u.s,c);ren.setScissorTest(false);ren.setViewport(0,0,PW,PH);
  const x=canvas.getContext('2d');x.clearRect(0,0,w,h);x.drawImage(ren.domElement,0,PH-h,w,h,0,0,w,h);
}
let level=0,fill=null,dpr=1,frames=0,last=0,avg=16,steady=0;
function resize(w,h){
  if(!w||!h)return;W=w;H=h;const p=Math.min(devicePixelRatio||1,[small?1.5:1.6,1.25,1,1,.8][level]);if(fill)fill.castShadow=!small&&level<3;dpr=p;ren.setPixelRatio(1);ren.setSize(Math.round(w*p),Math.round(h*p),false);const pw=Math.round(w*p),ph=Math.round(h*p);
  if(comp){comp.renderTarget1.dispose();comp.renderTarget2.dispose()}
  const rt=new T.WebGLRenderTarget(pw,ph,{type:T.HalfFloatType,samples:level<3?4:2});comp=new T.EffectComposer(ren,rt);comp.addPass(new T.RenderPass(scene,cam));
  bloom=new T.UnrealBloomPass(new T.Vector2(pw/1.5,ph/1.5),  .42,.6,1.05);for(const x of[bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical])x.texture.type=T.HalfFloatType;comp.addPass(bloom);finish=new T.ShaderPass(FINAL);comp.addPass(finish);
  bloom.setSize(pw/1.5,ph/1.5);last=0;PW=pw;PH=ph;base();livePlate();if(onAir==='shot'){shotPlate();cam.aspect=W/H;cam.updateProjectionMatrix()}else live(0);
  if(hawk&&hawk.on){comp.passes[0].scene=hawk.s;comp.passes[0].camera=hawk.c;hawk.c.aspect=W/H;hawk.c.updateProjectionMatrix()}
}
/* ---------- cameras ---------- */
let PW=1,PH=1,hawk=null;const B={eye:V(),look:V(),fov:40,k:0,q:new T.Quaternion()},pan={x:0,y:0,z:1},LK=V(),aimAt=(eye,at)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,at,V(0,1,0)));
function base(){ // where the match camera stands
  const asp=W/H,k=clamp((1.45-asp)/.95,0,1),need=2*Math.atan(Math.tan(Math.atan(6.7/(16.5+k*7)))/asp)*180/Math.PI;
  B.k=k;B.fov=clamp(need,40,58);B.eye.set(-1.1*(1-k),7.3+k*7.4,26.4+k*7.6);B.look.set(-.1*(1-k),1.15-k*2.6+smooth(.75,1,k)*3.4,-3.2);B.q.copy(aimAt(B.eye,B.look));
}
function livePlate(){const h=Math.tan((B.fov+7)*Math.PI/360),k=Math.min(2.1,4096/Math.max(PW,PH));plateMake('live',B.eye,B.q,h*W/H,h,Math.round(PW*k),Math.round(PH*k))}
/* the operator: turns gently with the player and the ball, eases in during a rally, turns to the winner after the point */
function live(dt){
  const b=g.ball,on=g.phase==='rally',won=g.phase==='point'&&g.me.cheer+g.op.cheer>0?(g.me.cheer>0?g.me:g.op):null,m=calm||g.demo?0:mix(1,.3,B.k),a=1-Math.exp(-dt*(on?2.1:1.5));
  const x=won?won.x*.4:on?g.me.x*.17+b.x*.1:g.me.x*.08,y=on?clamp((b.y-2)*.11,0,.55):0,z=won?.93:on?1-.035*clamp(g.rally/6,0,1):1;
  pan.x+=(clamp(x,-1.35,1.35)*m-pan.x)*a;pan.y+=(y*m-pan.y)*a;pan.z+=((m?z:1)-pan.z)*a*.7;
  cam.near=NEAR.live;cam.aspect=W/H;cam.fov=B.fov*pan.z;cam.position.copy(B.eye);cam.lookAt(LK.copy(B.look).add(D0.set(pan.x,pan.y,0)));cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
}
const D0=V();
/* a replay position: eye plus every point the camera will have to look at; the plate is made just wide enough for them */
const R0={eye:V(),q:new T.Quaternion(),hx:1,hy:1,at:V(),fov:40,snap:true};
function shot(eye,pts){
  if(!eye){onAir='live';live(0);last=0;return}
  R0.eye.set(eye.x,eye.y,-eye.z);const yaw=[],pit=[];for(const p of pts){const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,d=Math.hypot(x,z);if(d<.8)continue;yaw.push(clamp(Math.atan2(x,z),-1.15,1.15));pit.push(clamp(Math.atan2(y,d),-.5,.45))}
  const lo=Math.min(...yaw),hi=Math.max(...yaw),pl=Math.min(...pit),ph=Math.max(...pit),cy=(lo+hi)/2,cp=(pl+ph)/2;
  R0.q.copy(aimAt(R0.eye,V(R0.eye.x+Math.sin(cy)*Math.cos(cp),R0.eye.y+Math.sin(cp),R0.eye.z-Math.cos(cy)*Math.cos(cp))));
  const f=24*Math.PI/180;R0.hy=Math.tan(Math.min(1.05,(ph-pl)/2+f+.06));R0.hx=Math.tan(Math.min(1.2,(hi-lo)/2+Math.atan(Math.tan(f)*W/H)+.06));
  onAir='shot';shotPlate();R0.snap=true;last=0;
}
function shotPlate(){const k=Math.min(1.5,4096/Math.max(PW,PH));plateMake('shot',R0.eye,R0.q,R0.hx,R0.hy,Math.round(PW*k),Math.round(PH*k))}
function track(p,fov,dt){ // follow a point, with an operator's lag
  const k=R0.snap?1:1-Math.exp(-dt*7),q=R0.snap?1:1-Math.exp(-dt*3.2);R0.snap=false;R0.at.lerp(D0.set(p.x,p.y,-p.z),k);R0.fov+=(fov-R0.fov)*q;
  cam.near=NEAR.shot;cam.aspect=W/H;cam.fov=clamp(R0.fov*(W<H?1.25:1),14,48);cam.position.copy(R0.eye);cam.lookAt(R0.at);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
}
/* ---------- hawk-eye: a clean model court, only the ball, its path and the mark ---------- */
function hawkMake(){
  const s=new T.Scene(),lin=c=>new T.Color(c).convertSRGBToLinear(),cv=document.createElement('canvas'),x2=cv.getContext('2d');cv.width=cv.height=256;x2.fillStyle='#fff';x2.fillRect(0,0,256,256);
  for(let i=0;i<9000;i++){const v=150+Math.random()*105|0;x2.fillStyle=`rgba(${v},${v},${v},.5)`;x2.fillRect(Math.random()*256,Math.random()*256,1.6,1.6)}
  const M=(c,rep)=>{const m=new T.MeshBasicMaterial({color:lin(c)});if(rep){const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep[0]*2.5,rep[1]*2.5);t.anisotropy=8;m.map=t}return m},box=(x,z,w,d,m,y=0)=>{const q=new T.Mesh(new T.PlaneGeometry(w,d),m);q.rotation.x=-Math.PI/2;q.position.set(x,y,z);s.add(q);return q};
  s.background=lin('#0d2f3a');s.environment=scene.environment;s.add(new T.HemisphereLight('#dfe8ff','#5a3a50',.9));const l=new T.DirectionalLight('#fff1dd',1.4);l.position.set(3,8,2);s.add(l);
  box(0,0,60,70,M('#4a8294',[60,70]));box(0,0,10.97,23.77,M('#a85f76',[10.97,23.77]),.001);box(0,0,8.23,23.77,M('#c4667e',[8.23,23.77]),.002);
  const w=M('#eef2f8',[.4,4]),L=.055;for(const k of[-1,1]){box(k*(4.115-L/2),0,L,23.77,w,.003);box(k*(5.485-L/2),0,L,23.77,w,.003);box(0,k*(11.885-L/2),10.97,L,w,.0035);box(0,k*(6.4-L/2),8.23,L,w,.003)}box(0,0,L,12.8,w,.003);
  const bl=new T.Mesh(new T.SphereGeometry(.066,32,20),std('#d7f030',{roughness:.8}));s.add(bl);const sh=new T.Mesh(new T.CircleGeometry(.075,28),new T.MeshBasicMaterial({color:'#1a0510',transparent:true,opacity:.5}));sh.rotation.x=-Math.PI/2;sh.position.y=.005;s.add(sh);
  const mk=new T.Group();s.add(mk);const e=new T.Mesh(new T.CircleGeometry(.06,40),new T.MeshBasicMaterial({color:'#07090f',transparent:true,opacity:.9})),o=new T.Mesh(new T.RingGeometry(.064,.069,56),M('#e4fb45'));for(const q of[e,o]){q.rotation.x=-Math.PI/2;q.position.y=.006;mk.add(q)}
  const gl=document.createElement('canvas');gl.width=gl.height=128;{const c=gl.getContext('2d'),q=c.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(255,236,210,1)');q.addColorStop(.4,'rgba(255,220,200,.4)');q.addColorStop(1,'rgba(255,220,200,0)');c.fillStyle=q;c.fillRect(0,0,128,128)}
  const pool=box(0,0,7,7,new T.MeshBasicMaterial({map:new T.CanvasTexture(gl),transparent:true,opacity:.09,blending:T.AdditiveBlending,depthWrite:false}),.0045);
  hawk={pool,s,c:new T.PerspectiveCamera(34,W/H,.05,120),bl,sh,mk,tube:null,on:false,tm:new T.MeshBasicMaterial({color:'#e4fb45',transparent:true,opacity:.5,depthWrite:false})};
}
function hawkShow(pts,mark){ // pts: ball path in game space up to and past the bounce
  if(!hawk)hawkMake();const h=hawk;h.on=true;comp.passes[0].scene=h.s;comp.passes[0].camera=h.c;h.c.aspect=W/H;h.mark=V(mark.x,0,-mark.z);
  const i=pts.findIndex(p=>p.n>0),pre=pts.slice(0,i).map(p=>V(p.x,p.y,-p.z));pre.push(V(mark.x,.066,-mark.z));h.path=new T.CatmullRomCurve3(pre);h.post=pts.slice(i).map(p=>V(p.x,Math.max(.066,p.y),-p.z));h.post.unshift(V(mark.x,.066,-mark.z));
  if(h.tube){h.tube.geometry.dispose();s0(h).remove(h.tube)}h.tube=new T.Mesh(new T.TubeGeometry(h.path,90,.022,10),h.tm);h.s.add(h.tube);const a=pre[0],d=V(mark.x-a.x,0,-mark.z-a.z).normalize();h.d=d;h.pool.position.x=mark.x;h.pool.position.z=-mark.z;h.mk.rotation.y=Math.atan2(d.x,d.z);h.mk.scale.set(.82,1,1);h.mk.position.copy(h.mark);last=0;
}
const s0=h=>h.s;
function hawkStep(u){ // u: 0..1 the ball comes in, 1..2 the camera settles over the mark
  const h=hawk,q=clamp(u,0,1),v=clamp(u-1,0,1),e=smooth(0,1,clamp(u/1.7,0,1)),p=u<1?h.path.getPointAt(q):h.post[Math.min(h.post.length-1,Math.floor(v*2.2*h.post.length))];
  h.bl.position.copy(p);h.bl.visible=h.sh.visible=v<.42;h.sh.position.x=p.x;h.sh.position.z=p.z;h.sh.material.opacity=.5*clamp(1-p.y*.5,0,1);h.mk.visible=u>=1;h.tube.geometry.setDrawRange(0,Math.floor(90*q)*60);
  h.tm.opacity=.5*(1-smooth(0,.3,v));
  const c=u<1?p:h.mark,k=smooth(.55,1.75,u),back=mix(2.6,.4,k),up=mix(.95,.66,k),side=mix(.8,.1,k)*(h.mark.x>0?-1:1); // ride behind the ball, then settle over the mark
  h.c.position.set(c.x-h.d.x*back+side,(u<1?p.y*.55*(1-k):0)+up,c.z-h.d.z*back);h.c.lookAt(LK.set(c.x+h.d.x*.5*(1-k),u<1?p.y*.7:.05*(1-k),c.z+h.d.z*.5*(1-k)));h.c.fov=mix(46,W<H?46:36,k);h.c.updateProjectionMatrix();h.c.updateMatrixWorld(true);
}
function hawkOff(){if(hawk)hawk.on=false;comp.passes[0].scene=scene;comp.passes[0].camera=cam;last=0}
const D3=new T.Object3D(),CC=new T.Color();
function draw(dt,trailPts,puffList,tm){
  if(hawk&&hawk.on){time+=dt;finish.uniforms.t.value=time%10;finish.uniforms.o.value.set(0,0,1);comp.render(dt);return}
  if(onAir==='live')live(dt);quadAim();
  time+=dt;shake*=Math.exp(-dt*11);sky.uniforms.t.value=time;snow.material.uniforms.t.value=time;finish.uniforms.t.value=time%10;
  const f=foes[g.op.type];for(const k in foes)foes[k].o.visible=foes[k]===f;const sd=Math.min(dt,.033);pose(me,g.me,sd);pose(f,g.op,sd);
  const b=g.ball;ball.position.set(b.x,Math.max(.095,b.y),-b.z);ball.rotation.x-=(b.vz>0?1:-1)*(b.n?6:4+(b.spin||0)*30)*dt;ball.rotation.z-=b.vx*dt*2;const v=Math.hypot(b.vx,b.vy,b.vz);
  for(let i=0;i<26;i++){const q=trailPts[i],u=i/26;if(q){D3.position.set(q.x,q.y,-q.z);D3.scale.setScalar(.3+u*.65)}else D3.scale.setScalar(0);D3.updateMatrix();trail.setMatrixAt(i,D3.matrix);trail.setColorAt(i,CC.setRGB(mix(.5,1.5,g.heat)*u*u,mix(.66,.5,g.heat)*u*u,mix(.14,.08,g.heat)*u*u))}trail.instanceMatrix.needsUpdate=trail.instanceColor.needsUpdate=true;
  flash.material.opacity*=Math.exp(-dt*13);
  const l=tm.land;marks.land.visible=marks.dot.visible=!!l;if(l){marks.land.position.set(l.x,.02,-l.z);marks.dot.position.set(l.x,.02,-l.z);marks.land.scale.setScalar(1+Math.sin(time*9)*.08)}
  const am=tm.aim;marks.aim.visible=!!am;if(am){marks.aim.position.set(am.x,.03,-am.z);marks.aim.scale.setScalar(am.r*(W<H?1.9:1.6));marks.aim.userData.a.position.y=(1+(calm?0:Math.sin(time*7)*.12))/am.r*.62;marks.aim.userData.a.scale.setScalar(.75/am.r);marks.aim.rotation.y=time*.9;marks.aim.userData.m.color.setRGB(1.5,1.9,.32)}
  marks.pow.visible=tm.power>0;if(tm.power>0){marks.pow.position.set(g.me.x,.025,-g.me.z);marks.pow.material.uniforms.p.value=tm.power;marks.pow.scale.setScalar(tm.power>=1&&!calm?1+Math.sin(time*26)*.03:1)}
  const r=tm.ring;marks.time.visible=!!r;if(r){marks.time.position.set(r.x,r.y,-r.z);marks.time.quaternion.copy(cam.quaternion);marks.time.scale.setScalar(.2+Math.max(0,r.t)*1.7);r.hot?marks.time.material.color.setRGB(2.4,3,.5):marks.time.material.color.setRGB(.95,.97,1)}
  const pp=puffs.geometry.attributes.position,pk=puffs.geometry.attributes.k;for(let i=0;i<260;i++){const p=puffList[i];if(p){pp.setXYZ(i,p.x,p.y,-p.z);const h=p.c!=='#fff';pk.setXYZW(i,h?2:.92,h?2.5:.95,h?.4:1,(1-p.t/.7)*.8)}else pk.setW(i,0)}pp.needsUpdate=pk.needsUpdate=true;
  const n=crowd.n;for(let i=0;i<n;i++){const[x,y,z,ph,s]=crowd.seat[i],up=g.crowd>0&&!calm?Math.abs(Math.sin(time*9+ph))*.3*Math.min(1,g.crowd):Math.sin(time*1.7+ph)*.012;D3.scale.setScalar(s);D3.rotation.set(0,clamp((b.x-x)*.06,-.75,.75),0);D3.position.set(x,y+up,z);D3.updateMatrix();crowd.body.setMatrixAt(i,D3.matrix);D3.position.y+=.32*s;D3.updateMatrix();crowd.scarf.setMatrixAt(i,D3.matrix);D3.position.y+=.19*s;D3.rotation.x=.08;D3.updateMatrix();crowd.head.setMatrixAt(i,D3.matrix);D3.position.y+=.03*s;D3.updateMatrix();crowd.hat.setMatrixAt(i,D3.matrix)}for(const k of['body','scarf','head','hat'])crowd[k].instanceMatrix.needsUpdate=true;
  marks.ump.userData.h.rotation.y=clamp(-b.z*.075*-1,-.9,.9)*1;
  if((frames++&3)===0&&!calm)for(const s of bulbs){for(let i=0;i<s.base.length;i++)s.im.setColorAt(i,CC.copy(s.base[i]).multiplyScalar(.55+.45*Math.sin(time*1.8+s.ph[i])));s.im.instanceColor.needsUpdate=true}
  for(const s of smoke){s.t=(s.t+dt*.09)%1;s.s.position.set(s.x+s.t*s.t*1.8,s.y+s.t*s.w*.75,s.z);s.s.scale.setScalar(s.w*(.12+s.t*.38));s.s.material.opacity=Math.sin(s.t*Math.PI)*.17}
  netStep();
  {punch*=Math.exp(-dt*7);
  const o=finish.uniforms.o.value;o.set(Math.sin(time*71)*shake*.05,Math.cos(time*83)*shake*.05,.985-punch*.016)}
  const ps=H*dpr/(2*Math.tan(cam.fov*Math.PI/360));snow.material.uniforms.s.value=ps;puffs.material.uniforms.s.value=ps;ren.shadowMap.autoUpdate=false;if(level<3||frames&1)ren.shadowMap.needsUpdate=true;comp.render(dt);
  // drop resolution on machines that cannot keep up
  const nw=performance.now(),gap=nw-last;last=nw;if(gap<48&&onAir==='live'&&!document.hidden&&document.hasFocus()){avg+=(gap-avg)*.04;if(++steady>100&&avg>(level<3?20:30)&&level<4){do level++;while(level<2&&(devicePixelRatio||1)<=[0,1.25][level]);steady=0;avg=16;resize(W,H)}}else steady=0;
}
const project=(x,y,z)=>{const v=V(x,y,-z).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H]};
return{init,portrait,stagePlay,stageDraw,resize,draw,project,shot,track,hawkShow,hawkStep,hawkOff,hit(b,sweet){flash.position.set(b.x,b.y,-b.z);flash.scale.setScalar(sweet?2.3:1.1);flash.material.opacity=sweet?1:.5;if(sweet&&!calm){shake=.02+g.heat*.05;punch=.4+g.heat}},debug:()=>({ren,scene,cam,comp,me,foes,level,dpr})};
})();
