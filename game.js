{
const $=i=>document.getElementById(i),cv=$('court');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let store={beat:{},won:{},lv:{},mix:{},fmt:'quick',best:0,mute:false};
try{Object.assign(store,JSON.parse(localStorage.getItem('snowtennis')||'{}'))}catch(e){}
for(const id in store.beat)if(!store.won[id])store.won[id]=[0,1,0]; // wins from before there were levels count as standard
const save=()=>{try{localStorage.setItem('snowtennis',JSON.stringify(store))}catch(e){}};

/* 雪夜网球 · rules, opponents, scoring, sound and input. The picture is in scene.js. */
/* ---------- rules and tuning (metres, seconds) ---------- */
const HW=4.115,HL=11.885,BOX=6.4,NET=.95,G=9.2,R=.07,ME=0,OP=1;
const FOES=[ // acc: how fast they get going; net: how often they follow a good ball in; top: weight of topspin; early: how soon they take the ball; cut: how often they slice; serves: how often flat, sliced, kicked; stam: endurance; tall: height above which a ball troubles them
  {id:'snowman',name:'雪人',desc:'起步慢，怕被左右调动',speed:2.0,acc:3.8,react:.4,T:1.3,err:.03,aim:.45,smart:.4,drop:.03,serveT:1.0,net:0,top:.55,early:.25,serves:[.6,.1,.3],stam:.85},
  {id:'deer',name:'驯鹿',desc:'跑得快，爱冲到网前',speed:2.5,acc:5.2,react:.28,T:.95,err:.035,aim:.7,smart:.6,drop:.06,serveT:.84,net:.45,top:.3,early:1.1,serves:[.75,.15,.1],stam:1.35},
  {id:'santa',name:'圣诞老人',desc:'上旋重，专打你的空当',speed:2.35,acc:4.8,react:.22,T:.78,err:.012,aim:1,smart:.85,drop:.13,serveT:.74,net:.12,top:1,early:.7,serves:[.35,.3,.35],stam:1.05},
  {id:'penguin',name:'年糕',desc:'小帝企鹅，爱放短球，怕高球',speed:2.35,acc:4.4,react:.33,T:1.16,err:.03,aim:.62,smart:.55,drop:.17,serveT:.93,net:.08,top:.4,early:.5,cut:.5,tall:1.15,custom:true,serves:[.25,.6,.15],stam:1}];
/* Each opponent has three levels. A level scales legs, reaction, pace, errors, placement and grip (how much heavy balls trouble them); style stays. */
const LEVELS=[
  {name:'轻松',desc:'跑得慢，球慢，常送分',run:.88,react:1.25,T:1.14,err:2.2,aim:.75,grip:1.2},
  {name:'标准',desc:'正常节奏，要靠调动得分',run:1,react:1,T:1,err:1,aim:1,grip:1},
  {name:'高手',desc:'跑得快，球更重，很少送分',run:1.12,react:.8,T:.82,err:.6,aim:1.2,grip:.8}];
const atLevel=(f,l)=>{const k=LEVELS[l];return{...f,speed:f.speed*k.run,acc:f.acc*k.run,react:f.react*k.react,T:f.T*k.T,serveT:f.serveT*(1+(k.T-1)*.6),err:f.err*k.err,aim:f.aim*k.aim,grip:k.grip}};
/* An opponent marked custom is built from four abilities, 1 to 10. The three levels are the points 3, 5 and 7 on every scale;
   level 3 means the player's own setting. */
const ABIL=[['spd','速度','跑动和反应'],['tech','技术','落点、旋转、接高球'],['calm','稳定','少失误，扛得住重球'],['pow','力量','球速']];
const scale=(x,a)=>{const k=[1,3,5,7,10];let i=0;while(i<3&&x>k[i+1])i++;const u=(x-k[i])/(k[i+1]-k[i]);return a[i]+(a[i+1]-a[i])*u};
const build=(f,v)=>{const T=scale(v.pow,[1.28,1.14,1,.84,.68]);return{...f,speed:f.speed*scale(v.spd,[.74,.88,1,1.13,1.36]),acc:f.acc*scale(v.spd,[.74,.88,1,1.13,1.36]),react:f.react*scale(v.spd,[1.5,1.25,1,.8,.55]),
  aim:f.aim*scale(v.tech,[.5,.75,1,1.2,1.5]),smart:Math.min(.95,f.smart*scale(v.tech,[.6,.85,1,1.2,1.6])),drop:f.drop*scale(v.tech,[.4,.8,1,1.15,1.4]),tall:f.tall*scale(v.tech,[.9,.96,1,1.1,1.45]),
  err:f.err*scale(v.calm,[4.5,2.2,1,.6,.15]),grip:scale(v.calm,[1.5,1.2,1,.8,.35]),steady:scale(v.calm,[1.7,1.2,1,.8,.2]),top:f.top*scale(v.tech,[.4,.8,1,1.3,2.4]),cut:f.cut*scale(v.tech,[1.3,1.1,1,.9,.6]),T:f.T*T,serveT:f.serveT*(1+(T-1)*.6)}};
const flat=x=>({spd:x,tech:x,calm:x,pow:x}),mixOf=i=>store.mix[FOES[i].id]||flat(5);
const rivalAt=(i,l)=>FOES[i].custom?build(FOES[i],l===3?mixOf(i):flat([3,5,7][l])):atLevel(FOES[i],l);
const lvName=l=>l===3?'自定义':LEVELS[l].name;
const lvOf=i=>{const l=store.lv[FOES[i].id];return l===undefined?1:l};
const wonAt=(i,l)=>(store.won[FOES[i].id]||[])[l]?1:0;
const BOT={speed:5.4,acc:13,react:.22,T:1.08,err:.04,aim:.8,smart:.7,drop:.08,serveT:.82,net:.25,top:.8,early:.8,serves:[.5,.25,.25]};
const MAN={speed:5.0,acc:11,react:.12,early:1.1},BRAKE=1.5,REACH=2.3,EASY=1.25; // EASY: comfortable distance to the ball, REACH: full stretch
const RUN=MAN.speed;

const actor=(dir,type)=>({dir,type,x:0,z:-dir*12.3,vx:0,vz:0,side:1,sw:-1,over:false,plan:null,wait:0,step:0,cheer:0,stretch:0,stun:0,hop:0,kind:'drive',up:false,lean:0,push:0,en:1});
const g={mode:'menu',phase:'ready',foe:0,pts:[0,0],games:[0,0],server:ME,fault:0,timer:0,tossT:0,rally:0,hits:0,
  me:actor(1,'me'),op:actor(-1,'snowman'),ball:{x:0,y:1,z:-12,vx:0,vy:0,vz:0,n:0,last:ME,serve:false,slice:false,spin:0,g:G,c:0,kx:0,lift:0,forced:0,live:false,let:false},
  charge:null,heat:0,pend:null,cool:0,auto:true,demo:true,stat:null,stop:0,shake:0,netKick:0,time:0,crowd:0,first:true};
const keys={},pad={x:0,y:0,on:false,prev:[],nav:0,full:false,blocked:false};let dev='touch'; // last device used: touch | key | pad
const stick={id:null,x:0,y:0,on:false}; // the thumb stick on touch screens: while it is held the player runs by hand, otherwise by themselves
let trail=[],puffs=[],tags=[];

/* Flight: gravity + air drag + spin. Topspin (spin>0) presses the ball down, backspin (<0) lets it float.
   Drag is linear so that the path has an exact solution, which launch() inverts to hit a chosen spot. */
const DRAG=.3;
const setSpin=(b,s,drop=false)=>{b.spin=s;b.slice=drop;b.g=G*(1+.42*s);b.c=b.kx=b.lift=0}; // c: sideways pull in the air; kx, lift: sideways and upward kick off the court
function step1(b,dt){
  const e=Math.exp(-DRAG*dt),q=(1-e)/DRAG,f=b.g/DRAG,h=(b.c||0)/DRAG;
  b.x+=(b.vx-h)*q+h*dt;b.z+=b.vz*q;b.y+=(b.vy+f)*q-f*dt;b.vx=(b.vx-h)*e+h;b.vz*=e;b.vy=(b.vy+f)*e-f;
  if(b.y<R&&b.vy<0){
    b.y=2*R-b.y;const s=b.n?0:b.spin; // topspin kicks up and on, backspin stays low and skids
    b.vy*=-(b.slice?.55:s>0?.74+.05*s:.74+.2*s)-(b.lift||0);b.vx=b.vx*(b.slice?.5:.64+.05*Math.abs(s))+(b.kx||0);b.c=b.kx=b.lift=0;b.vz*=b.slice?.5:.64+.05*Math.abs(s);b.g=G;b.n++;return true}
  return false;
}
function path(b){
  const q={...b},out=[];let t=0;
  while(q.n<2&&t<4){step1(q,1/60);t+=1/60;if(q.n<2)out.push({t,x:q.x,y:q.y,z:q.z,n:q.n})}
  return out;
}
function launch(b,tx,tz,T,clr=.14,intoNet=false){
  const k=DRAG;
  for(let i=0;i<90;i++){
    const f=b.g/k,D=(1-Math.exp(-k*T))/k,h=(b.c||0)/k;
    b.vx=(tx-b.x-h*T)/D+h;b.vz=(tz-b.z)/D;b.vy=(R-b.y+f*T)/D-f;
    const u=1+k*b.z/b.vz;if(b.z*tz>=0||u<=0)break;
    const tn=-Math.log(u)/k,Dn=(1-u)/k;if(tn>=T)break;
    if(intoNet){b.vy=((intoNet===true?.55:intoNet)-b.y+f*tn)/Dn-f;break} // a number is the height at which it meets the net
    if(b.y+(b.vy+f)*Dn-f*tn>NET+clr)break;
    T+=.03;
  }
}
/* a ball struck from inside the court has less ground to cover, so it arrives sooner */
const pace=(b,tx,tz)=>clamp(Math.hypot(tx-b.x,tz-b.z)/21.5,.58,1.08);
const inCourt=b=>Math.abs(b.x)<=HW+.06&&Math.abs(b.z)<=HL+.06;
const courtSide=()=>(g.pts[0]+g.pts[1])%2?-1:1;
const srvX=w=>courtSide()*(w===ME?1:-1);
const A=w=>w===ME?g.me:g.op;

/* where should this actor meet the ball? */
function runTime(a,dx,dz,sp,acc){ // seconds to cover (dx,dz) from the current motion
  const d=Math.max(0,Math.hypot(dx,dz)-.35);if(!d)return 0;const l=Math.hypot(dx,dz),v=clamp((a.vx*dx+a.vz*dz)/l,-sp,sp),ta=(sp-v)/acc,da=(v+sp)/2*ta;
  return da>=d?(Math.sqrt(v*v+2*acc*d)-v)/acc:ta+(d-da)/sp;
}
function intercept(a,c){
  const b=g.ball,ps=path(b);let best=null,bc=1e9,fall=null,fd=1e9;
  const land=ps.find(p=>p.n===1);
  for(let i=0;i<ps.length;i+=2){
    const p=ps[i];if(p.z*a.dir>-.9||Math.abs(p.z)>14.6)continue;
    const vol=p.n===0;
    const ok=!vol?p.y>.28&&p.y<1.9:!b.serve&&Math.abs(p.z)<7.5&&p.y>.5&&p.y<2.45;
    if(!ok)continue;
    const sz=clamp(p.z-a.dir*.5,-14.6,14.6),fh=Math.hypot(p.x-a.dir*.95-a.x,sz-a.z),bh=Math.hypot(p.x+a.dir*.95-a.x,sz-a.z);
    const side=fh<bh+.55?a.dir:-a.dir,sx=p.x-side*.95; // a slight preference for the forehand
    const d=Math.hypot(sx-a.x,sz-a.z),need=runTime(a,sx-a.x,sz-a.z,c.speed,c.acc)+c.react,k=d*.35+Math.abs(p.y-1)*1.1+p.t*c.early;
    if(need<=p.t){if(k<bc){bc=k;best={side,x:sx,z:sz,t:p.t,d,strain:clamp(need/p.t,0,1)}}}
    else if(need-p.t<fd){fd=need-p.t;fall={side,x:sx,z:sz,t:p.t,d,strain:1}}
  }
  const plan=best||fall;
  if(plan&&land&&!b.serve&&!(Math.abs(land.x)<HW+.1&&Math.abs(land.z)<HL+.1))plan.out=true;
  return plan;
}
/* legs have limits: speed changes by acc per second, braking a little faster; a player at full stretch is slow to get going again */
function drive(a,wx,wz,acc,dt){
  if(a.stun>0)acc*=.35;
  const dx=wx-a.vx,dz=wz-a.vz,d=Math.hypot(dx,dz),slow=a.vx*dx+a.vz*dz<0,m=acc*(slow?BRAKE:1)*dt,k=d>m?m/d:1,sp=Math.hypot(a.vx,a.vz);
  a.vx+=dx*k;a.vz+=dz*k;a.push+=((slow?-1:1)*Math.min(1,d/3)*Math.sign(dx||1)-a.push)*Math.min(1,dt*10);
  if(slow&&g.phase==='rally'&&sp>2.8&&d>1&&rnd()<dt*26)puffs.push({x:a.x+rnd(-.2,.2),y:.05,z:a.z+rnd(-.15,.15),vx:a.vx*.35+rnd(-.4,.4),vy:rnd(.4,1.3),vz:a.vz*.35,t:0,c:'#fff',r:.04}); // skid
}
function runTo(a,x,z,sp,dt,acc=12){
  const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz),want=d<.03?0:Math.min(sp,Math.sqrt(2*acc*BRAKE*.8*d),d*12);
  drive(a,d>.01?dx/d*want:0,d>.01?dz/d*want:0,acc,dt);
}
/* Stamina: hard running, full power and full stretch cost energy; the breaks between points and games give some back.
   Below about half, legs get slower and timing less exact, for both sides alike. */
const tiredOn=()=>!g.demo&&store.stamina!==false;
const tired=a=>tiredOn()?clamp((.55-a.en)/.55,0,1):0;
const spend=(a,e)=>{if(tiredOn())a.en=clamp(a.en-e/((a===g.op&&g.rival.stam)||1),0,1)};
const fit=w=>{const c=botOf(w)||MAN,u=tired(A(w));return u?{...c,speed:c.speed*(1-.22*u),acc:c.acc*(1-.25*u),react:c.react+.07*u}:c};
function moveActor(a,dt){
  if(g.phase==='rally'){const v=Math.hypot(a.vx,a.vz)/(a===g.me?MAN.speed:g.rival.speed);if(v>.25)spend(a,Math.min(1.2,v*v)*dt*.022)}
  a.x=clamp(a.x+a.vx*dt,-8,8);a.z=a.dir>0?clamp(a.z+a.vz*dt,-14.6,-1):clamp(a.z+a.vz*dt,1,14.6);
  a.step+=Math.hypot(a.vx,a.vz)*dt*4.2;
  if(a.sw>=0){a.sw+=dt/(a.sw<.28?.34:.6);if(a.sw>1)a.sw=-1}
  a.cheer=Math.max(0,a.cheer-dt);a.stun=Math.max(0,a.stun-dt);a.hop=Math.max(0,a.hop-dt);if(a.sw<0)a.stretch*=Math.exp(-dt*5);
  if(g.phase==='rally'&&g.ball.last!==(a===g.me?ME:OP)&&a.sw<0){if(a.plan&&(a!==g.me||!stick.on&&(g.auto||g.charge||g.pend)))a.side=a.plan.side;else if(Math.abs(g.ball.x-a.x)>.2)a.side=g.ball.x>a.x?1:-1}
}
function struck(w,hard){
  const b=g.ball;b.last=w;b.n=0;b.serve=false;b.live=true;g.rally++;g.hits=0;trail=[];
  const a=A(w),o=A(1-w);a.plan=null;
  o.plan=intercept(o,fit(1-w));o.wait=botOf(1-w)?botOf(1-w).react:0;o.hop=.26; // split step as the other player strikes
  a.hy=b.y;ev.push('hit'+w);Scene3D.hit(b,hard&&w===ME);snd.hit(hard,w);if(w===ME)rumble(.25+g.heat*.75,hard?.9:.35,hard?130:80);
}
const botOf=w=>w===OP?g.rival:g.demo?BOT:null;

const stretchOf=gap=>clamp((gap-EASY)/(REACH-EASY),0,1);
function botHit(w){
  const a=A(w),o=A(1-w),c=botOf(w),b=g.ball,d=a.dir,st=stretchOf(Math.abs(b.x-a.x)),s=clamp(Math.max(st,(Math.hypot(a.vx,a.vz)/c.speed-.25)*.7)+(w===OP&&!g.demo?Math.max(0,g.heat-.2)*.75*c.grip:0)+(c.tall?clamp((b.y-c.tall)*.8,0,.5):0),0,1),volley=b.n===0,high=b.y>2;
  a.side=b.x>=a.x?1:-1;a.sw=.28;a.over=high;a.stretch=st;a.stun=st*.42;
  const fore=a.side===a.dir,open=o.x>.3?-1:o.x<-.3?1:w===OP&&!g.demo&&Math.abs(g.weak)>.12?-Math.sign(g.weak):rnd()<.5?-1:1,dirn=rnd()<c.smart?open:rnd()<.5?-1:1,atNet=Math.abs(o.z)<6.8,short=Math.abs(b.z)<8.5&&s<.4;
  let tx=dirn*(.6+c.aim*rnd(1.2,3.2)),tz=d*rnd(8,10.4),T=c.T*(fore?1:1.06)+rnd(-.05,.08)+(high?-.2:0),kind='drive';
  setSpin(b,fore?c.top:c.top*.45);
  if(s>.3){ // pulled out of position: a floating, shorter, safer reply
    tz=d*(9-4.2*s+rnd(-.6,.6));tx*=1-.45*s;T+=.42*s;if(!fore||s>.6){setSpin(b,-.6);kind='slice'}
  }
  else if(!volley&&!high&&rnd()<(c.cut||0)){setSpin(b,-.65);kind='slice';T+=.1}
  if(volley&&!high){kind='volley';setSpin(b,-.2);tz=d*rnd(6.5,9.5)}
  if(atNet&&!high&&rnd()<.38+s*.3){T=1.75;tz=d*10.2;setSpin(b,.1);kind='drive'}
  else if(s<.3&&!atNet&&!high&&Math.abs(b.z)<12&&rnd()<c.drop){T=1.15;tz=d*2.7;setSpin(b,-.7,true);tx*=.8;kind='slice'}
  else T*=pace(b,tx,tz);
  const bad=rnd()<c.err+(s*.07+s*s*.27)*(c.steady||1)+(w===OP&&!g.demo?g.heat*.05:0)+tired(a)*.05;
  spend(a,st*.02+(T<1?.008:0));tx=clamp(tx,-3.95,3.95);a.kind=kind;a.up=short&&rnd()<c.net||volley&&!high||Math.abs(b.z)<5;
  if(bad&&rnd()<.4){launch(b,tx,tz,T,.1,true)}
  else{if(bad){if(rnd()<.5)tx=Math.sign(tx)*rnd(4.4,5.2);else tz=d*rnd(12.3,13.4)}launch(b,tx,tz,T)}
  g.heat=clamp((1.1-T)/.4,0,1)*.7;struck(w,T<1);b.forced=s;
}
/* Three serves. Flat: fastest, smallest margin. Slice: curves to the server's left and stays low, so it drags the receiver wide
   or jams them. Kick: slow through the air with plenty of room over the net, then jumps high and to the server's right. */
const SERVE={drive:{name:'平击',T:1,spin:.2,c:0,kx:0,lift:0,win:.07,out:.17,z:5.8,tape:.05},drop:{name:'侧旋',T:1.17,spin:-.35,c:-6.5,kx:-1.1,lift:0,win:.08,out:.21,z:5.5,tape:.03},lob:{name:'上旋',T:1.42,spin:.9,c:-1.5,kx:1.7,lift:-.04,win:.09,out:.28,z:5.4,tape:.008}};
const TAPE=NET-.035; // clipping the top of the net
const spinServe=(b,k,d)=>{const v=SERVE[k];setSpin(b,v.spin);b.c=v.c*d;b.kx=v.kx*d;b.lift=v.lift;return v};
function botServe(w){
  const c=botOf(w),a=A(w),b=g.ball,sx=-srvX(w),p=c.serves,r=rnd(),k=g.fault&&rnd()<.6?'lob':r<p[0]?'drive':r<p[0]+p[1]?'drop':'lob',v=spinServe(b,k,a.dir);
  a.sw=.28;a.over=true;a.side=a.dir;a.stretch=0;a.kind='drive';a.up=false;
  const bad=rnd()<{drive:.19,drop:.14,lob:.08}[k]*(g.fault?.35:1)*(1+tired(a)*.6),wide=Math.sign(v.c||v.kx)*a.dir*sx*a.dir>0; // spin that carries on in the same direction is aimed wide
  g.heat=k==='drive'?.45:.25;launch(b,sx*(k!=='drive'&&wide&&rnd()<c.smart?rnd(2.4,3.7):rnd(.7,3.6)),a.dir*(bad?rnd(6.7,7.6):rnd(4.7,6)),c.serveT*v.T*(g.fault?1.08:1)+rnd(.08),.1,!bad&&rnd()<v.tape&&TAPE);
  struck(w,true);b.serve=true;b.let=false;b.forced=0;g.rally=1;g.phase='rally';spend(a,.008);replan(1-w);
}
function replan(w){const o=A(w);o.plan=intercept(o,fit(w))}

/* ---------- the player's swing ---------- */
function contact(){ // time until the ball reaches the player's hitting plane
  const b=g.ball,pl=g.me.z+.5;
  if(b.z<=pl)return{t:(b.z-pl)/Math.max(4,Math.abs(b.vz)),x:b.x,y:b.y,z:b.z,n:b.n};
  return path(b).find(p=>p.z<=pl)||null;
}
const AIM=3.6,FULL=.9;
const full=()=>FULL*(1+.5*tired(g.me)),power=()=>g.charge?clamp(g.charge.t/full(),0,1):0;
function press(shot='drive'){
  if(g.mode!=='play'||g.demo||g.charge)return;
  if(g.phase==='ready'){
    if(g.server!==ME||g.timer>0)return;
    g.phase='toss';g.tossT=0;const b=g.ball;b.vx=b.vz=0;b.vy=5.1;b.y=1.5;
  }else if(g.phase!=='rally')return;
  g.charge={t:0,shot,ax:0};if(!g.auto&&g.phase==='rally'&&g.ball.last===OP)replan(ME);
}
function release(shot){
  const c=g.charge;g.charge=null;if(!c||g.mode!=='play')return;
  if(shot)c.shot=shot;
  if(g.phase==='toss'){if(g.tossT>.3)serveHit(c.ax,c.shot);return}
  swing(c.shot,c.ax,clamp(c.t/full(),0,1));
}
/* where the current aim would land if struck cleanly */
function target(){
  const c=g.charge;if(!c)return null;
  if(g.phase==='toss')return{x:-srvX(ME)*2.05+c.ax*1.75,z:5.6,r:.4,p:0};
  const p=power();return{x:c.ax*(c.shot==='drive'?AIM:3.1),z:c.shot==='drop'?2.6:c.shot==='lob'?10.4:8.8+p*1.6,r:.38+p*.5,p};
}
function swing(shot,ax,p=0){
  if(g.phase!=='rally'||g.ball.last===ME||g.pend||g.cool>0)return;
  const m=g.me,c=contact();
  m.sw=0;m.over=false;
  if(!c||c.t>.36||c.t<-.17||Math.abs(c.x-m.x)>REACH+.1+Math.max(0,c.t)*4||c.y>2.75||(g.ball.serve&&c.n===0)){
    g.cool=.36;tag(c&&c.t>.36?'太早':'没够着','#fff');snd.whiff();return}
  g.pend={t:c.t,e:c.t-.04,shot,ax,p};m.over=c.y>2;m.side=c.x>=m.x?1:-1;
  m.kind='drive';if(c.t>.1)m.sw=-1;if(!m.plan)replan(ME);
}
function serveHit(ax,k){
  const t=g.tossT,e=t-.57,ae=Math.abs(e),b=g.ball,sx=-srvX(ME),m=g.me;
  if(b.y<1.2)return;
  const v=spinServe(b,k,1),u=tired(m),good=ae<v.win-.012*u,out=ae>v.out-.02*u,tx=sx*2.05+ax*1.75;
  m.sw=.28;m.over=true;m.side=1;m.stretch=0;m.kind='drive';m.up=false;g.heat=k==='drive'?good?.9:.3:good?.55:.2;
  if(out&&e>0)launch(b,tx,5.4,.95,.1,true);
  else launch(b,tx,out?7.6:v.z-ae*3,(good?.66:.82+ae*.9)*v.T,.08,!out&&rnd()<v.tape&&TAPE);
  const sp=kmh();struck(ME,good);b.serve=true;b.let=false;b.forced=0;g.rally=1;g.phase='rally';spend(m,k==='drive'?.012:.008);g.sread[tx*sx>2.05?1:0]+=1;replan(OP);
  if(good){tag(v.name+'发球 完美 '+sp,'#e4fb45');g.stat.sweet++}else tag(e<0?'发早了':'发晚了','#fff');
}
const kmh=()=>Math.round(Math.hypot(g.ball.vx,g.ball.vy,g.ball.vz)*3.6)+' km/h';
/* Forehand: heavy topspin, dips and kicks up. Backhand: flatter and more forgiving; barely charged it becomes a floating slice.
   Before the bounce it is a volley. Reaching for the ball costs pace, depth and accuracy. */
function userHit(){
  const {e,shot,ax,p:p0}=g.pend,b=g.ball,m=g.me,gap=Math.abs(b.x-m.x);g.pend=null;
  if(gap>REACH+.12){m.sw=0;m.stretch=1;m.stun=.4;g.cool=.4;tag('没够着','#fff');snd.whiff();return}
  m.side=b.x>=m.x?1:-1;const st=stretchOf(gap),fore=m.side>0,ae=Math.abs(e),smash=b.y>2&&shot==='drive',volley=b.n===0&&!smash&&shot==='drive',cut=!fore&&!smash&&!volley&&shot==='drive'&&(p0<.3||st>.7);
  const heavy=b.serve?b.n&&b.y>1.35?.012:0:clamp((Math.hypot(b.vx,b.vz)-9.5)*.005+Math.max(0,b.spin)*.014,0,.034); // a fast, heavily spun ball is harder to time
  const p=(volley?Math.max(.5,p0):p0)*(1-.65*st),win=(fore?.07:.082)-p0*.022+(cut||volley?.018:0)-st*.02-heavy-.014*tired(m)-Math.min(.012,Math.hypot(m.vx,m.vz)*.003),sweet=ae<win;
  const miss=sweet?0:Math.min(1,(ae-win)/.25),off=-m.side*Math.sign(e)*miss*2.3*(1+p*.9)*(fore?1:.75)*(1+st*.5+heavy*14),out=b.z>-7.8;
  if(m.sw<.2)m.sw=.28;
  m.stretch=st;m.stun=st*.4;m.kind=shot==='drop'||cut?'slice':volley?'volley':'drive';m.up=out;g.heat=0;spend(m,.012*p0*p0+.02*st);
  g.weak+=((sweet?0:fore?-1:1)-g.weak)*.16; // where the mistakes come from: opponents look for that wing
  if(shot!=='lob'){g.read+=(clamp(ax*1.5,-1,1)-g.read)*.22;if(Math.abs(ax)>.2)g.stat[ax<0?'l':'r']=(g.stat[ax<0?'l':'r']||0)+1} // and which side the ball usually goes: they lean that way
  if(shot==='drop'){setSpin(b,-.7,true);launch(b,ax*3.1+off*.6,2.6+st*1.6,1.12+ae*.5,.1,ae>.2)}
  else if(shot==='lob'){setSpin(b,sweet&&fore?.25:0);launch(b,ax*3.1+off*.7,(sweet?10.4:9.4)-st*1.5,1.8)}
  else{
    const tx=ax*AIM*(1-.2*st)+off,tz=(smash?8.6:cut?9.4:volley?8.6:8.8+p*1.6)-st*3.4+(sweet?0:miss*p*7-miss*4*(1-p));
    setSpin(b,cut?-.8:volley?-.15:smash?.2:fore?.55+p*.45:.35);
    const T=((cut?1.34:(1.22-p*.5)*(fore?.95:1.05))*(smash?.68:volley?.95:1)+st*.3)*pace(b,tx,tz)+(sweet?0:ae*.7);g.heat=smash?1:cut?0:p;
    launch(b,tx,tz,T,.1);
  }
  const v=kmh(),name=smash?'扣杀':shot==='drop'?'短球':shot==='lob'?'高球':volley?'截击':cut?'切削':fore?'正手':'反手';
  struck(ME,sweet);b.forced=st;
  if(sweet){g.stat.sweet++;tag(name+' 完美'+(shot==='drive'&&!cut?' '+v:''),'#e4fb45');g.stop=calm?0:.03+.04*p;burst(b.x,b.y,b.z,10+Math.round(p*14),'#e4fb45')}
  else tag(st>.55?name+' 勉强够到':name+(e>0?' 偏早':' 偏晚'),'#fff');
}
const tag=(s,c)=>tags.push({s,c,x:g.me.x,z:g.me.z,t:0});
function burst(x,y,z,n,c='#fff'){for(let i=0;i<n;i++)puffs.push({x,y,z,vx:rnd(-1.6,1.6),vy:rnd(.6,2.6),vz:rnd(-1.2,1.2),t:0,c,r:rnd(.03,.08)})}

/* ---------- scoring ---------- */
const PT=['0','15','30','40'];
/* need: games to win; by: lead required; ad: advantage after deuce, or one deciding point; tb: tiebreak when both have this many games */
const FORMATS=[
  {id:'quick',name:'快赛',desc:'先赢 2 局，平分后一球定胜负',need:2,by:1,ad:false,tb:0},
  {id:'short',name:'短盘',desc:'先赢 4 局，3 比 3 抢七，有占先',need:4,by:1,ad:true,tb:3},
  {id:'set',name:'整盘',desc:'先赢 6 局并领先 2 局，6 比 6 抢七，有占先',need:6,by:2,ad:true,tb:6}];
const fmtOf=id=>FORMATS.find(f=>f.id===id)||FORMATS[0];
const takesGame=(p,w)=>g.tb?p[w]>=7&&p[w]-p[1-w]>=2:p[w]>=4&&(!g.F.ad||p[w]-p[1-w]>=2);
const takesMatch=w=>{const n=g.games[w]+1;return!!g.tb||n>=g.F.need&&n-g.games[1-w]>=g.F.by};
const pointFor=w=>{const p=g.pts.slice();p[w]++;return takesGame(p,w)?takesMatch(w)?2:1:0}; // 1: game point, 2: match point
const deuce=()=>!g.tb&&g.pts[0]===g.pts[1]&&g.pts[0]>=3;
const ptText=i=>{const a=g.pts[i],b=g.pts[1-i];return g.tb?a:a>3||b>3?a>b?'AD':'40':PT[a]};
/* in a tiebreak the first server serves once, then the players take two each */
const tbServer=n=>(n+1>>1)%2?1-g.tb.first:g.tb.first;
function call(s,sub='',dur=1.3){const c=$('call');if(g.demo)return;c.textContent=s;if(sub){const m=document.createElement('small');m.textContent=sub;c.append(m)}c.className='on';clearTimeout(call.t);call.t=setTimeout(()=>c.className='',dur*1000)}
function award(w,why){
  if(g.phase==='point')return;
  g.phase='point';g.timer=1.75;g.pend=null;A(w).cheer=1.5;g.crowd=1.3;
  if(!g.demo){g.stat.rally=Math.max(g.stat.rally,g.rally);if(g.rally>store.best){store.best=g.rally;save()}if(w===ME&&why==='win')g.stat.win++}
  const ace=why==='win'&&g.rally===1,srv=g.server;
  g.pts[w]++;g.fault=0;
  let s=ace?'ACE':why==='win'?(w===ME?'好球':'没接到'):why,sub='';
  const forced=(why==='出界'||why==='下网')&&g.ball.forced>.3;if(forced){sub=w===ME?'逼出失误':'';if(w===ME&&!g.demo)g.stat.win++}
  const nm=i=>i===ME?'你':FOES[g.foe].name;
  if(takesGame(g.pts,w)){
    const over=takesMatch(w),was=g.tb;g.games[w]++;g.pts=[0,0];g.tb=null;g.server=1-g.server;g.newGame=true;sub=was?(w===ME?'抢七归你':nm(w)+'拿下抢七'):w===ME?'这一局归你':nm(w)+'拿下这一局';
    if(over){if(g.demo)g.games=[0,0];else g.ended=w}
    else if(g.F.tb&&g.games[0]===g.F.tb&&g.games[1]===g.F.tb){g.tb={first:g.server};sub=`${g.F.tb} 比 ${g.F.tb}，抢七`}
  }else{
    if(g.tb)g.server=tbServer(g.pts[0]+g.pts[1]);
    const l=pointFor(0)?0:pointFor(1)?1:-1,both=pointFor(0)&&pointFor(1),k=l>=0?pointFor(l)===2?'赛点':'局点':'';
    sub=both?'决胜分':deuce()?'平分':l>=0?(!g.tb&&g.pts[l]>3?nm(l)+'占先，':'')+k+(g.pts[l]>3&&!g.tb?'':'：'+nm(l)):g.tb?`抢七 ${g.pts[0]} 比 ${g.pts[1]}`:sub;
  }
  const won=g.pts[0]+g.pts[1]===0;call(s,sub,1.5);
  if(!g.demo){
    snd.cheer(w===ME,won&&w===ME?2:why==='win'||forced||g.rally>=9?1:0);
    if(why==='出界')ump.say('Out!',true);else if(why==='双误')ump.say('Double fault.');
    ump.score(won?gamesCall():scoreCall(g.tb?-1:srv),why==='win'?1.15:1.35);
  }
  hud();
  g.show=chooseShow(w,why,forced,ace);
}
function letServe(){ // the serve clipped the tape and still landed in: play it again
  g.phase='point';g.timer=1.1;g.pend=null;g.charge=null;call('擦网','重发',1);ump.say('Let. '+(g.fault?'Second':'First')+' serve.');
}
function faulted(why){
  if(g.phase==='point')return;
  if(g.fault){award(1-g.server,'双误');return}
  g.fault=1;g.phase='point';g.timer=1.1;g.pend=null;call(why,'二发',1);ump.say('Fault!',true);
}
function setup(){
  const s=g.server,x=srvX(s);
  rec=[];ev=[];g.land=g.show=null;g.phase='ready';g.timer=s===ME&&!g.demo?.35:1.05;g.rally=0;g.pend=null;g.charge=null;g.ball.spin=0;g.cool=0;trail=[];
  const a=A(s),r=A(1-s);a.gx=x*1.1;a.gz=-a.dir*12.2;r.gx=-x*2.7+(r===g.op&&!g.demo?-x*clamp((g.sread[1]-g.sread[0])*.12,-.7,.7)*g.rival.smart:0);for(const k of[a,r])k.en=clamp(k.en+.13+(g.newGame?.2:0),0,1);g.newGame=false;r.gz=-r.dir*12.9;
  a.plan=r.plan=null;for(const k of[a,r]){k.up=false;k.stun=k.stretch=0}Object.assign(g.ball,{n:0,serve:false,slice:false,g:G,forced:0,live:false,let:false,c:0,kx:0,lift:0,vx:0,vy:0,vz:0,last:s});hud();
}
function begin(foe,demo,saved){
  g.foe=foe;g.lv=saved&&saved.lv!==undefined?saved.lv:lvOf(foe);g.rival=rivalAt(foe,g.lv);g.demo=demo;g.pts=saved?saved.pts:[0,0];g.games=saved?saved.games:[0,0];g.server=saved?saved.server:ME;g.fault=0;g.ended=undefined;g.F=demo?FORMATS[0]:fmtOf(saved&&saved.fmt||store.fmt);g.tb=saved&&saved.tb||null;g.newGame=false;
  g.read=g.weak=0;g.sread=[0,0];g.me.en=saved&&saved.en?saved.en[0]:1;g.op.en=saved&&saved.en?saved.en[1]:1;
  g.stat=saved?saved.stat:{rally:0,win:0,sweet:0};g.op.type=FOES[foe].id;g.me.x=g.op.x=0;g.me.z=-12.3;g.op.z=12.3;
  tags=[];puffs=[];setup();
}
function hud(){
  const h=!g.demo;$('board').hidden=!h;$('pause').hidden=g.mode!=='play';
  $('n1').textContent=FOES[g.foe].name;
  for(const i of[0,1]){$('g'+i).textContent=g.games[i];$('p'+i).textContent=ptText(i);$('n'+i).className='n'+(g.server===i?' s':'')}
}
let lastHint='',h0=false;
function hint(){
  let s='';
  if(g.mode==='play'&&!g.demo){
    const k=dev==='pad'?' A 键':g.auto?'':'空格',aim=dev==='pad'?'左摇杆选落点':g.auto?'左右拖动选落点':'左右键选落点';
    if(g.phase==='ready'&&g.server===ME)s=(g.fault?'二发：':'')+`按住${k}抛球，最高点松开。${dev==='pad'?'B 侧旋，Y 上旋':g.auto?'下拖侧旋，上拖上旋':'C 侧旋，V 上旋'}`;
    else if(g.phase==='toss'&&g.charge)s=SERVE[g.charge.shot].name+'发球：'+aim+'，光圈最小时松开';
    else if(touchy&&!stickSeen&&store.stick!==false&&dev==='touch'&&g.server===OP&&g.phase==='ready')s='按住左下角的摇杆可以自己跑位，松开就自动跑';
    else if(g.phase==='rally'&&g.first&&g.ball.last===OP)s=`按住${k}蓄力，${aim}，光圈最小时松开`;
  }
  if(h0!==(h0=tiredOn()&&g.mode!=='menu'))$('board').classList.toggle('en',h0);
  if(h0)for(const i of[0,1]){const v=Math.round(A(i).en*50)/50,e=$('n'+i);if(e.en!==v){e.en=v;e.style.setProperty('--e',v);e.style.setProperty('--ec',v<.3?'#ff7a59':'#e4fb45')}}
  const st=touchy&&g.mode==='play'&&!g.demo&&store.stick!==false;if(st===$('stick').hidden){$('stick').hidden=!st;if(!st)stickOff()}
  if(s!==lastHint){lastHint=s;$('hint').textContent=s;$('hint').hidden=!s}
}

const puffStep=dt=>{for(const p of puffs){p.t+=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=6*dt;p.y=Math.max(.02,p.y+p.vy*dt)}puffs=puffs.filter(p=>p.t<.7)};

/* ---------- replays ----------
   The last seconds of play are kept at 60 frames a second. After a point worth seeing again they are shown slowed down
   from a low camera behind the player; a ball within a few centimetres of a line gets the hawk-eye view instead. */
let rec=[],ev=[],rep=null,since=9;
const AK=['x','z','vx','vz','side','sw','over','step','cheer','stretch','stun','hop','kind','lean','push','hy'],BK=['x','y','z','vx','vy','vz','n','spin','last'];
const part=(o,ks)=>{const r={};for(const k of ks)r[k]=o[k];return r};
function record(){if(g.demo)return;rec.push({t:g.time,b:part(g.ball,BK),m:part(g.me,AK),o:part(g.op,AK),heat:g.heat,ev});ev=[];if(rec.length>420)rec.shift()}
function chooseShow(w,why,forced,ace){
  if(g.demo||store.replay===false)return null;
  since++;const l=g.land,big=g.pts[0]+g.pts[1]===0; // the game was decided
  if(l&&Math.abs(l.m)<.13&&(why==='出界'||why==='双误'||why==='win')&&g.ball.n>0)return since=0,{kind:'hawk',land:l};
  let k=-1;for(let i=rec.length-1;i>=0&&k<0;i--)if(rec[i].ev.includes('hit'+w))k=i;
  if(k<0||why==='双误')return null;
  const a=rec[Math.min(k+1,rec.length-1)][w===ME?'m':'o'],fine=ace||why==='win'&&(a.over||a.kind!=='drive'||a.stretch>.4||g.rally>=6)||forced&&g.rally>=9;
  if(!(big||fine&&since>2))return null;
  since=0;return{kind:'slow',w,hit:rec[k].t};
}
function startShow(){
  const s=g.show;g.show=null;record();if(rec.length<12)return;
  rep={...s,T:0,st:'in',t:0,i:0,saved:{me:part(g.me,AK),op:part(g.op,AK),ball:{...g.ball},heat:g.heat,phase:g.phase}};
  g.mode='replay';g.charge=null;for(const k in keys)keys[k]=false;snd.sweep();
}
const wipe=p=>{$('wipe').hidden=p<=-1||p>=1;$('wipe').firstElementChild.style.transform=calm?'none':`translateX(${p*125}%) skewX(-10deg)`;$('wipe').style.opacity=calm?1-Math.abs(p):1};
function cutIn(){
  const r=rep;clearTimeout(call.t);$('call').className='';tags=[];trail=[];puffs=[];g.mark=null;document.body.classList.add('cine');hud();
  const lab=$('rp');lab.hidden=false;lab.firstElementChild.textContent=r.kind==='hawk'?'鹰眼':'慢动作回放';lab.lastElementChild.textContent=dev==='touch'?'点一下跳过':'按任意键跳过';
  if(r.kind==='hawk'){
    let i=rec.length-1;while(i>0&&!(rec[i].b.n===1&&rec[i-1].b.n===0))i--;const j=Math.max(0,i-34);let a=i-1;while(a>j&&rec[a-1].b.last===rec[i].b.last&&!rec[a].ev.some(e=>e[0]==='h'))a--;
    r.end=2.5;Scene3D.hawkShow(rec.slice(a,i+22).filter((f,k)=>k<i-a||f.b.n===1).map(f=>f.b),r.land);return;
  }
  g.phase='rally';r.t=Math.max(rec[0].t,r.hit-.5);r.end=rec[rec.length-1].t;r.i=0;while(r.i<rec.length-2&&rec[r.i+1].t<=r.t)r.i++;
  const f=rec.find(f=>f.t>=r.hit),after=rec.filter(f=>f.t>r.hit),l=(after.find(f=>f.ev.includes('land'))||after[after.length-1]||f).b,m=f.m;
  r.bounces=after.filter(f=>f.ev.includes('land')).slice(0,1).map(f=>f.t);r.misses=after.filter(f=>f.ev.includes('hit'+(1-r.w))).map(f=>f.t);
  const s=Math.sign(l.x-m.x)||1;const ez=Math.max(m.z-4.6,-18.5);
  r.eye={x:clamp(m.x+s*2.3,-6.4,6.4),y:l.z>1?clamp(1.02*(l.z-ez)/l.z,1.25,3):1.25,z:ez}; // high enough to see the bounce over the net
  if(r.bounces.length)r.end=Math.min(r.end,(r.misses.length?r.misses[r.misses.length-1]+.9:r.bounces[0]+.6));
  apply(r.t);const pts=[];for(const q of rec)if(q.t>=r.t)pts.push(focus(q.b,q.m,q.o,q.t));Scene3D.shot(r.eye,pts);
}
const V3=(x,y,z)=>({x,y,z});
function focus(b,m,o,t){ // what the operator looks at: the striker first, then the ball and whoever has to reach it
  const r=rep,mine=r.w===ME,a=mine?m:o,c=mine?o:m,u=clamp((t-r.hit)/.3,0,1),v=u*u*(3-2*u),k=mine?.35:.3;
  return V3((a.x*.6+b.x*.4)*(1-v)+(b.x*(1-k)+c.x*k)*v,1.05*(1-v)+(Math.min(b.y,2.4)*.5+.6)*v,(a.z*.85+b.z*.15)*(1-v)+(b.z*(1-k)+c.z*k)*v);
}
function apply(t){ // put the recorded moment back on court
  const r=rep;while(r.i<rec.length-2&&rec[r.i+1].t<=t)r.i++;
  const p=rec[r.i],q=rec[r.i+1],u=clamp((t-p.t)/Math.max(1e-4,q.t-p.t),0,1),mix=(o,a,b,ks)=>{Object.assign(o,a);for(const k of ks)o[k]=a[k]+(b[k]-a[k])*u};
  mix(g.me,p.m,q.m,['x','z','step']);mix(g.op,p.o,q.o,['x','z','step']);mix(g.ball,p.b,q.b,['x','y','z']);
  for(const[o,a,b]of[[g.me,p.m,q.m],[g.op,p.o,q.o]])if(a.sw>=0&&b.sw>=a.sw)o.sw=a.sw+(b.sw-a.sw)*u;
  g.heat=p.heat;trail=[];for(let i=Math.max(1,r.i-11);i<=r.i;i++){const a=rec[i-1].b,b=rec[i].b;trail.push(V3((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),V3(b.x,b.y,b.z))}
}
function skipShow(){if(rep&&rep.st==='run'&&rep.T>.25){rep.st='out';rep.T=0;snd.sweep()}}
function endShow(){
  const r=rep;rep=null;Scene3D.hawkOff();if(r.kind==='slow')Scene3D.shot(null);Object.assign(g.me,r.saved.me);Object.assign(g.op,r.saved.op);Object.assign(g.ball,r.saved.ball);g.heat=r.saved.heat;g.phase=r.saved.phase;
  g.me.cheer=g.op.cheer=0;trail=[];puffs=[];document.body.classList.remove('cine');$('rp').hidden=true;$('hawk').className='';g.timer=0;g.mode='play';hud();if(r.away&&g.ended===undefined)pause(); // the window lost focus meanwhile
}
const WIPE=.24;
function showStep(dt){ // returns the time that passed on court
  const r=rep;r.T+=dt;
  if(r.st==='in'){wipe(Math.min(0,-1+r.T/WIPE));if(r.T>=WIPE){cutIn();r.st='run';r.T=0;wipe(0)}return 0}
  if(r.st==='out'){wipe(Math.min(0,-1+r.T/WIPE));if(r.T>=WIPE){endShow();cleared=0;wipe(0)}return 0}
  wipe(Math.min(1,r.T/WIPE));
  if(r.kind==='hawk'){
    const u=r.T/1.15;Scene3D.hawkStep(u);if(u>=1&&!r.told){r.told=true;const cm=Math.round(Math.abs(r.land.m)*100),d=cm<1?'不到 1 厘米':cm+' 厘米',e=$('hawk');e.firstElementChild.textContent=r.land.m>=0?'界内':'出界';e.lastElementChild.textContent=r.land.m>=0?'压线 '+d:'差 '+d;e.className='on'+(r.land.m>=0?' in':'');snd.bounce()}
    if(r.T>r.end+.5){r.st='out';r.T=0;snd.sweep()}return dt;
  }
  const near=(l,a,b)=>l.some(x=>r.t>x-a&&r.t<x+b),v=near([r.hit],.1,.09)?.2:near(r.bounces,.07,.12)?.24:near(r.misses,.1,.06)?.35:.8,i0=r.i;r.v=(r.v||.5)+(v-(r.v||.5))*(1-Math.exp(-dt*16));
  const s=dt*r.v;r.t+=s;apply(Math.min(r.t,r.end));puffStep(s);
  for(let i=i0+1;i<=r.i;i++)for(const e of rec[i].ev){if(e==='land'){burst(g.ball.x,.05,g.ball.z,9);snd.bounce()}else{Scene3D.hit(g.ball,e==='hit'+r.w);snd.hit(e==='hit'+r.w,+e[3])}}
  const f=focus(g.ball,g.me,g.op,r.t),d=Math.hypot(f.x-r.eye.x,f.z-r.eye.z);Scene3D.track(f,Math.atan((2.1+d*.075)/d)*360/Math.PI,dt);
  if(r.t>=r.end){r.st='out';r.T=0;snd.sweep()}
  return s;
}
let cleared=9; // time since the picture went back to the match, for the wipe to leave the screen

/* ---------- simulation ---------- */
function tick(dt){
  if(g.mode==='replay')return;
  g.time+=dt;const b=g.ball,m=g.me,o=g.op;
  g.cool=Math.max(0,g.cool-dt);
  if(g.charge){const c=g.charge;if(g.phase==='toss'||b.last===OP)c.t+=dt;if(c.keys){const k=(keys.r?1:0)-(keys.l?1:0);c.ax=clamp(c.ax+k*dt*3.4,-1,1)}else if(c.pad)c.ax+=(clamp(pad.x*1.15,-1,1)-c.ax)*(1-Math.exp(-dt*13));if(g.phase==='point'||g.phase==='ready')g.charge=null}g.crowd=Math.max(0,g.crowd-dt);g.netKick*=Math.exp(-dt*5);g.shake*=Math.exp(-dt*9);
  if(g.phase==='ready'){
    for(const a of[m,o]){runTo(a,a.gx,a.gz,8,dt,16);if(Math.hypot(a.x-a.gx,a.z-a.gz)>.5)g.timer=Math.max(g.timer,.12)} // nobody serves before both are back in place
    const a=A(g.server);b.x=a.x-.2*a.dir;b.z=a.z+a.dir*.48;b.y=1.15;
    g.timer-=dt;
    if(g.timer<=0&&botOf(g.server)){g.phase='toss';g.tossT=0;b.vy=5.1;b.y=1.5}
  }else if(g.phase==='toss'){
    g.tossT+=dt;const a=A(g.server);runTo(a,a.x,a.z,1,dt);runTo(A(1-g.server),A(1-g.server).gx,A(1-g.server).gz,6,dt);
    b.vy-=G*dt;b.y+=b.vy*dt;
    if(botOf(g.server)){if(g.tossT>.56)botServe(g.server)}
    else if(b.y<1){g.phase='ready';g.timer=.2}
  }else{
    for(const w of[ME,OP]){
      const a=A(w),c=botOf(w),mine=b.last!==w&&g.phase==='rally';
      if(!c&&(stick.on||!g.auto&&!((g.charge||g.pend)&&mine&&a.plan))){ // running by hand: keys, gamepad or thumb stick
        let kx=(keys.r?1:0)-(keys.l?1:0)+pad.x+stick.x,kz=(keys.u?1:0)-(keys.d?1:0)+pad.y+stick.y;const n=Math.max(1,Math.hypot(kx,kz));
        const F=fit(w);drive(a,kx/n*F.speed,kz/n*F.speed,F.acc*1.15,dt);
      }else if(mine&&a.plan){
        a.plan.t-=dt;a.wait-=dt;const F=fit(w),sp=c||!g.charge?F.speed:F.speed*.9,acc=F.acc;
        if(c&&a.plan.out)runTo(a,a.x,a.z,1,dt,acc);
        else if(a.wait<=0)runTo(a,a.plan.x,a.plan.z,sp,dt,acc);
        if(c&&!a.plan.out&&a.plan.t<=0){if(Math.abs(b.x-a.x)<REACH-.1&&Math.abs(b.z-a.z)<1.7&&b.y<2.75)botHit(w);else{a.sw=0;a.over=false;a.side=b.x>=a.x?1:-1;a.stretch=Math.abs(b.x-a.x)<4?1:0;a.stun=.5}a.plan=null}
        else if(!c&&a.plan&&a.plan.t<-.4)a.plan=null;
      }else if(g.phase==='rally'){const F=fit(w);runTo(a,a.x*(c?.32:.12)+(w===OP&&!g.demo?c.smart*g.read*1.05:0),-a.dir*(a.up?4.4:12.5),F.speed*(c?.85:.82),dt,F.acc)}
      else runTo(a,a.x,a.z,1,dt,(c||MAN).acc);
    }
    if(g.pend){
      const p=g.pend;p.t-=dt;
      const dx=b.x-m.x,want=m.side*.95;if(p.t<.25)m.x+=clamp((dx-want)*9,-2.4,2.4)*dt; // last lunge
      m.stretch=Math.max(m.stretch,stretchOf(Math.abs(dx))*(p.t<.14?1:0));
      if(p.t<.1&&m.sw<0)m.sw=0;
      if(p.t<=0)userHit();
    }
    const pz=b.z;
    if(step1(b,dt)){
      ev.push('land');      burst(b.x,.05,b.z,b.n===1?8:4);snd.bounce();
      const own=(b.last===ME?b.z<0:b.z>0),w=b.last;
      if(g.phase==='rally'){
        if(b.n===1){
          const sb=b.serve;
          const ok=!own&&(sb?Math.abs(b.z)<=BOX+.06&&Math.abs(b.x)<=HW+.06&&b.x*-srvX(w)>-.06:inCourt(b));
          g.land={x:b.x,z:b.z,m:own?9:sb?Math.min(HW+.06-Math.abs(b.x),BOX+.06-Math.abs(b.z),b.x*-srvX(w)+.06):Math.min(HW+.06-Math.abs(b.x),HL+.06-Math.abs(b.z))};
          if(ok&&sb&&b.let)letServe();
          else if(!ok){if(sb)faulted(own?'下网':'发球出界');else award(1-w,own?'下网':'出界')}
          else g.mark={x:b.x,z:b.z,t:0};
        }else if(b.n>=2)award(w,'win');
      }
      if(b.n>6){b.vx=b.vy=b.vz=0;b.y=R}
    }
    if(pz*b.z<0&&Math.abs(b.x)<5.1&&b.y<NET){
      g.netKick=1;g.netX=b.x;snd.net();
      if(b.y>NET-.07){b.vz*=.4;b.vx*=.5;b.vy=1.3;b.y=NET+.05;if(b.serve)b.let=true;replan(1-b.last)}
      else{b.z=pz>0?.12:-.12;b.vz*=-.07;b.vx*=.15;b.vy=Math.min(0,b.vy)}
    }
    if(g.phase==='rally'){trail.push({x:b.x,y:b.y,z:b.z});if(trail.length>26)trail.shift()}else trail.shift();
    if((g.tk=g.tk+1|0)&1)record();
    if(g.phase==='point'){g.timer-=dt;if(g.show&&g.timer<.9){startShow();return}if(g.timer<=0){if(g.ended!==undefined)finish(g.ended);else{if(g.rally>2)g.first=false;setup()}}}
  }
  moveActor(m,dt);moveActor(o,dt);
  puffStep(dt);for(const t of tags)t.t+=dt;tags=tags.filter(t=>t.t<.9);
  if(g.mark&&(g.mark.t+=dt)>1.2)g.mark=null;
}

/* ---------- sound ----------
   Everything is computed, nothing is recorded. A racket hit is a very short knock (ball and strings pressed together) followed
   by a brief ring of the string bed near 580 Hz with the overtones of a round membrane, on top of a low push from the frame.
   A bounce on a hard court is one or two cycles near 1 kHz, then a few cycles near 250 Hz. */
function mode(o,sr,f,amp,tau,glide=0,at=0){ // one damped vibration; glide: how far the pitch starts above f
  const n0=at*sr|0,n=Math.min(o.length-n0,tau*7*sr|0);let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=6.28318*f*(1+glide*Math.exp(-t/(tau*.35)))/sr;o[n0+i]+=Math.sin(ph)*amp*Math.exp(-t/tau)*Math.min(1,t/.0004)}
}
function hiss(o,sr,lo,hi,amp,rise,tau,at=0){ // a burst of noise between two frequencies
  const a=1-Math.exp(-6.283*hi/sr),b=1-Math.exp(-6.283*lo/sr),n0=at*sr|0,n=Math.min(o.length-n0,(rise+tau*7)*sr|0);let x=0,y=0,z=0;
  for(let i=0;i<n;i++){const t=i/sr;x+=a*(Math.random()*2-1-x);y+=a*(x-y);z+=b*(y-z);o[n0+i]+=(y-z)*amp*(t<rise?t/rise:Math.exp(-(t-rise)/tau))}
}
const level=(o,peak)=>{let m=0;for(const v of o)m=Math.max(m,Math.abs(v));if(m)for(let i=0;i<o.length;i++)o[i]=Math.tanh(o[i]/m*1.25)/.848*peak;const f=Math.min(400,o.length);for(let i=0;i<f;i++)o[o.length-1-i]*=i/f;return o};
const SYN={
  /* p: how hard 0..1, c: how clean 0..1 (off-centre hits lose the strings' ring and shake the frame), kind: drive, slice, volley, smash */
  hit(sr,p,c,kind,tune=1){
    const o=new Float32Array(sr*.26|0),r=()=>1+(Math.random()-.5)*.05,S=582*r()*tune*(1+p*.05),pre=kind==='slice'?.012:0,short=kind==='volley'?.6:1,big=kind==='smash'?1.25:1;
    if(pre)hiss(o,sr,1500,5200,.55,.01,.012); // strings brushing under the ball
    const soft=kind==='slice'?.6:1;hiss(o,sr,1300,4000+p*3400,(2.1+p*2.1)*big*soft*(.6+.4*c),.0002,.0021+.0009*p,pre); // the crack
    hiss(o,sr,480,2100,(1.5+p*.6)*soft,.0004,.0052,pre); // felt and strings, no clear pitch
    mode(o,sr,(930+p*170)*r(),(.75+.35*p)*(.55+.45*c),.0042,.35,pre);
    [[1,.62,.0125],[1.59,.42,.009],[2.14,.3,.0068],[2.3,.26,.0062],[2.65,.2,.005],[2.92,.16,.0045]].forEach(([k,a,t])=>mode(o,sr,S*k*r(),a*(.22+.78*c)*(k>1?.7+p*.6:1),t*short*(.7+.3*c),0,pre+.0012));
    mode(o,sr,172*r(),(.4+.5*p)*big*(1.25-.45*c),.013,.4,pre);mode(o,sr,285*r(),.5*(1.15-c),.03,0,pre+.001);mode(o,sr,138*r(),.55*(1-c),.034,0,pre+.001);
    return level(o,1);
  },
  bounce(sr,v,skid){const o=new Float32Array(sr*.2|0),r=()=>1+(Math.random()-.5)*.07;mode(o,sr,1010*r(),.8,.0013,.1);mode(o,sr,252*r(),1,.0115,.25,.0008);mode(o,sr,505*r(),.38,.007,0,.0008);mode(o,sr,760*r(),.18,.0045,0,.0008);hiss(o,sr,700,3400,.9+.7*v,.0003,.0034);if(skid)hiss(o,sr,1200,4200,.3,.006,.022);return level(o,1)},
  net(sr){const o=new Float32Array(sr*.42|0);mode(o,sr,128,.9,.028,.35);mode(o,sr,205,.45,.02);hiss(o,sr,250,1700,1.1,.002,.026);for(let i=0;i<7;i++)hiss(o,sr,1400,4200,.28*(1-i/9),.0008,.004,.035+i*.034+Math.random()*.018);return level(o,1)},
  swing(sr){const n=sr*.24|0,o=new Float32Array(n);let x=0,y=0;for(let i=0;i<n;i++){const u=i/n,e=Math.exp(-((u-.52)*(u-.52))/.022),f=350+950*e,a=1-Math.exp(-6.283*f/sr),b=a*.32;x+=a*(Math.random()*2-1-x);y+=b*(x-y);o[i]=(x-y)*e}return level(o,1)},
  /* applause: each person has their own hands, tempo and place in the stand, joins a little later than the next one and stops when they like */
  claps(sr,secs,ppl){
    const o=new Float32Array(sr*(secs+.2)|0);for(let k=0;k<ppl;k++){
      const gap=.19+Math.random()*.13,f=700+Math.random()*1500,dull=Math.random(),far=.2+Math.random()*.8,start=.04+Math.pow(Math.random(),1.6)*.7,end=start+(secs-start)*(.35+.65*Math.sqrt(Math.random())),echo=.006+Math.random()*.022;
      for(let t=start;t<end;t+=gap*(.88+Math.random()*.24)){const a=far*Math.min(1,(end-t)/.8+.12)*Math.min(1,(t-start)/.4+.4)*(.55+Math.random()*.45),q=f*(.92+Math.random()*.16);
        hiss(o,sr,q*.5,q*(1.6+1.6*(1-dull)),a*1.7,.0009,.0035+.005*dull,t);hiss(o,sr,q*.45,q*1.3,a*.55,.002,.011,t+echo)}}
    return o},
  /* the murmur of a stand: noise in bands where voices carry, each band swelling at its own pace, so nobody can be made out */
  roar(sr,secs,rise){
    const n=sr*secs|0,o=new Float32Array(n);for(const[f,Q,a]of[[280,1.1,.5],[480,1.3,1],[760,1.3,1],[1150,1.2,.72],[1750,1.1,.46],[2700,1,.24],[4300,.8,.1]]){
      const w=6.28318*f/sr,al=Math.sin(w)/(2*Q),d=1+al,b0=al/d,a1=-2*Math.cos(w)/d,a2=(1-al)/d;let x1=0,x2=0,y1=0,y2=0,m=1,to=1;
      for(let i=0;i<n;i++){if(i%(sr*.09|0)===0)to=.55+Math.random()*.9;m+=(to-m)*(14/sr);const x=Math.random()*2-1,y=b0*(x-x2)-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;const t=i/sr,u=t/secs;o[i]+=y*a*m*(t<rise?.5-.5*Math.cos(t/rise*Math.PI):Math.pow(Math.max(0,1-(u-rise/secs)/(1-rise/secs)),1.7))}}
    return o},
  room(sr){ // open air ringed by houses and snow: a few soft echoes and a short dark tail
    const o=new Float32Array(sr*.75|0);let x=0;for(let i=0;i<o.length;i++){const t=i/sr,a=1-Math.exp(-6.283*(2600*Math.exp(-t*4)+350)/sr);x+=a*(Math.random()*2-1-x);o[i]=x*.32*Math.exp(-t/.16)*Math.min(1,t/.02)}for(const[t,a]of[[.031,.5],[.047,.34],[.073,.26],[.112,.15]]){const n=t*sr|0;for(let k=0;k<26;k++)o[n+k]+=a*Math.exp(-k/7)*(k%2?.6:1)*.5}let e=0;for(const v of o)e+=v*v;e=1/Math.sqrt(e);for(let i=0;i<o.length;i++)o[i]*=e;return o}
};
/* Background music, written for this game: a slow waltz of 32 bars for music box, soft harp and a quiet pad. It has no drums and
   little above 2 kHz, so that the ball stays on top. Bars are [bass, chord tones...]; the tune is [bar, beat, note], as MIDI numbers. */
const SONG={bpm:84,
  bars:[[38,57,61,64],[35,57,62,66],[43,59,62,66],[33,55,59,62],[42,57,61,64],[35,54,57,61],[40,55,59,62],[33,55,57,62],[38,57,61,66],[42,57,61,64],[43,59,62,69],[43,58,62,64],[42,57,62,66],[35,57,62,66],[40,55,59,66],[33,55,59,61],
    [38,54,57,64],[47,54,57,62],[43,59,62,66],[45,55,59,64],[42,57,61,64],[35,54,57,61],[40,55,59,62],[33,55,57,62],[38,57,61,64],[42,57,61,64],[43,59,62,66],[43,58,62,64],[42,57,62,66],[35,57,61,66],[40,55,59,62],[33,55,57,61]],
  tune:[[0,0,81],[0,2,78],[1,1,76],[2,0,74],[2,1.5,83],[3,.5,81],[4,0,85],[4,1,81],[4,2,76],[5,1,78],[6,0,79],[6,2,83],[7,.5,76],[8,0,78],[8,.5,81],[8,1.5,88],[9,1,85],[10,0,83],[10,2,86],[11,.5,82],[11,2,79],[12,0,81],[13,1,86],[13,2,83],[14,0,83],[14,1.5,79],[15,0,76],
    [16,1,78],[17,2,74],[18,0,79],[18,1,81],[18,2,86],[19,.5,85],[20,0,88],[20,1.5,85],[21,0,83],[22,2,79],[23,0,81],[23,1,83],[24,0,78],[24,1,74],[24,2,81],[25,1,76],[26,0,86],[26,1,83],[26,2,78],[27,.5,79],[27,2,82],[28,0,81],[29,1,78],[29,2,83],[30,0,79],[30,1.5,76],[31,0,81]]};
const Hz=n=>440*Math.pow(2,(n-69)/12);
/* returns small jobs that fill two channels; notes that ring past the end wrap round to the start, so the loop has no seam */
function songJobs(sr,done){
  const beat=60/SONG.bpm,N=Math.round(SONG.bars.length*3*beat*sr),L=new Float32Array(N),R=new Float32Array(N),jobs=[];
  const ring=(t,f,amp,tau,pan,soft)=>{ // one decaying partial, by recurrence: cheap enough for a phone
    if(f>sr*.45)return;const w=6.28318*f/sr,d=Math.exp(-1/(tau*sr)),a=2*Math.cos(w)*d,b=-d*d,n=Math.min(N,tau*6*sr|0),r=soft*sr,l=amp*Math.cos((pan+1)*.7854),k=amp*Math.sin((pan+1)*.7854);let y1=0,y2=-Math.sin(w)/d,i=(Math.round(t*sr)%N+N)%N;
    for(let j=0;j<n;j++){const y=a*y1+b*y2;y2=y1;y1=y;const e=j<r?y*j/r:y;L[i]+=e*l;R[i]+=e*k;if(++i===N)i=0}};
  const box=(t,n,v,pan)=>{const f=Hz(n);ring(t,f,v,1.25,pan,.005);ring(t,f*2.003,v*.3,.6,pan,.004);ring(t,f*3.98,v*.1,.2,pan,.003)};
  const harp=(t,n,v,pan)=>{const f=Hz(n);ring(t,f,v,.95,pan,.012);ring(t,f*2.001,v*.22,.45,pan,.01);ring(t,f*3.003,v*.06,.22,pan,.008)};
  const pad=(t,len,n,v,pan)=>{const f=Hz(n),n0=Math.round(t*sr),A=1.3*sr,Z=1.7*sr,M=(len*sr|0)+Z|0;for(const[det,p]of[[-.0016,pan-.35],[.0019,pan+.35]]){const w=6.28318*f*(1+det)/sr,c=2*Math.cos(w);let y1=0,y2=-Math.sin(w);const l=v*Math.cos((p+1)*.7854),r=v*Math.sin((p+1)*.7854);let i=(n0%N+N)%N;for(let j=0;j<M;j++){const y=c*y1-y2;y2=y1;y1=y;const e=j<A?.5-.5*Math.cos(j/A*3.14159):j>M-Z?.5+.5*Math.cos((j-M+Z)/Z*3.14159):1;L[i]+=y*l*e;R[i]+=y*r*e;if(++i===N)i=0}}};
  let s=7;const rand=()=>(s=(s*16807)%2147483647)/2147483647,at=(bar,b)=>(bar*3+b)*beat+(rand()-.5)*.018; // hands are never exact, but the same each time
  SONG.bars.forEach((c,b)=>{jobs.push(()=>{harp(at(b,0),c[0]+(c[0]<36?12:0),.085,-.15);harp(at(b,0),c[0]+(c[0]<36?24:12),.05,-.1);[[1,1],[1.5,2],[2,3],[2.5,2]].forEach(([p,i])=>{if(p!==2.5||b%2)harp(at(b,p),c[i],.074+rand()*.02,-.3+i*.2)})});for(const n of c.slice(1))jobs.push(()=>pad(b*3*beat-.5,3*beat,n,.02,(n%3-1)*.4))});
  for(let k=0;k<SONG.tune.length;k+=3)jobs.push(()=>{for(const[b,p,n]of SONG.tune.slice(k,k+3))box(at(b,p),n,.135+rand()*.04,.12+(n-80)*.03)});
  // a wide, dark room: four feedback echoes a side, warmed up on the last seconds so that the tail also runs across the seam
  const D=[.0437,.0511,.0593,.0677],mk=k=>D.map(d=>({b:new Float32Array((d*k*sr)|0),i:0,lp:0})),cL=mk(1),cR=mk(1.07),wet=(cs,x)=>{let o=0;for(const c of cs){const y=c.b[c.i];c.lp+=(y-c.lp)*.34;c.b[c.i]=x+c.lp*.8;if(++c.i===c.b.length)c.i=0;o+=y}return o*.11};
  const oL=new Float32Array(N),oR=new Float32Array(N),W=Math.round(3*sr),B=Math.round(sr*.8);for(let p=-W;p<N;p+=B)jobs.push(()=>{for(let i=p;i<Math.min(N,p+B);i++){const j=i<0?i+N:i,x=(L[j]+R[j])*.5,a=wet(cL,x),b=wet(cR,x);if(i>=0){oL[j]=L[j]+a;oR[j]=R[j]+b}}});
  jobs.push(()=>{let m=0;for(let i=0;i<N;i++)m=Math.max(m,Math.abs(oL[i]),Math.abs(oR[i]));for(let i=0;i<N;i++){oL[i]*=.9/m;oR[i]*=.9/m}done(oL,oR)});
  return jobs;
}
/* Recordings, all released as CC0 (public domain): racket hits cut from Freesound 439340 and 439338, bounces from BigSoundBank 0584,
   the sigh and the cheer from Freesound 763880 and 763829, the applause from BigSoundBank 3522.
   Each entry is [start, length] in seconds inside ball.wav or crowd.wav. If a file does not load, the computed sounds above take over. */
const TAKES={
  ball:{big:[[0.0,0.28],[0.3,0.28],[0.6,0.28],[0.9,0.28],[1.2,0.28],[1.5,0.28],[1.8,0.28]],
    mid:[[2.1,0.26],[2.38,0.26],[2.66,0.26],[2.94,0.26],[3.22,0.26],[3.5,0.26]],
    bounce:[[3.78,0.16],[3.96,0.16],[4.14,0.16],[4.32,0.16],[4.5,0.16],[4.68,0.16],[4.86,0.16]],
    patter:[[5.04,0.16],[5.22,0.16],[5.4,0.16],[5.58,0.16],[5.76,0.16]]},
  crowd:{sigh1:[0.0,2.23],
    sigh2:[2.26,2.15],
    cheer:[4.44,5.58],
    claps:[10.05,7.1]}};
const tape={ball:null,crowd:null};for(const k in tape)if(self.fetch)try{fetch(k+'.wav').then(r=>r.ok?r.arrayBuffer():null).then(b=>{tape[k]=b;snd.load()}).catch(()=>{})}catch(e){}
let ac=null;
/* The officials speak with the device's own English voices: a line judge shouts, the umpire gives the score, server first. */
const ump={
  syn:self.speechSynthesis||null,pair:null,timer:0,ready:false,
  voices(){if(this.pair||!this.syn)return;const v=this.syn.getVoices().filter(v=>/^en/i.test(v.lang)&&v.localService!==false&&!/novelty|whisper|bells|organ|bubbles|jester|zarvox|trinoids|bad news|good news|cellos|boing|wobble|superstar|albert|fred|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i.test(v.name));if(!v.length)return;
    const rank=x=>(/en-GB/i.test(x.lang)?2:/en-(AU|IE)/i.test(x.lang)?1:0)+(/daniel|serena|enhanced|premium|natural/i.test(x.name)?2:0),s=[...v].sort((a,b)=>rank(b)-rank(a));this.pair=[s[0],s.find(x=>x.name!==s[0].name)||s[0]]},
  wake(){if(!this.syn||this.ready)return;this.ready=true;this.voices();if(!this.pair)this.syn.addEventListener&&this.syn.addEventListener('voiceschanged',()=>this.voices());try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;this.syn.speak(u)}catch(e){}},
  say(text,shout){if(!this.syn||g.demo||store.mute||store.voice===false)return;this.voices();if(!this.pair)return;try{const u=new SpeechSynthesisUtterance(text);u.voice=this.pair[shout?1:0];u.lang=u.voice.lang;u.rate=shout?1.25:1;u.pitch=shout?1.25:.95;u.volume=shout?1:.85;this.syn.cancel();this.syn.speak(u);snd.duck(.3,.5+text.length*.075)}catch(e){}},
  score(text,wait){clearTimeout(this.timer);this.timer=setTimeout(()=>{if(g.mode==='play'||g.mode==='replay'||g.mode==='over')this.say(text)},wait*1000)},
  hush(){clearTimeout(this.timer);if(this.syn)this.syn.cancel()}
};
const POINTS=['love','fifteen','thirty','forty'];
function scoreCall(server){
  const N=['zero','one','two','three','four','five','six','seven'],num=n=>N[n]||''+n;if(g.tb){const a=Math.max(...g.pts),b=Math.min(...g.pts);return a===b?num(a)+' all':num(a)+', '+num(b)}
  const a=g.pts[server],b=g.pts[1-server];if(a>=3&&b>=3)return a===b?g.F.ad?'Deuce.':'Deuce. Deciding point.':a>b?'Advantage, server.':'Advantage, receiver.';return a===b?POINTS[a]+' all':POINTS[a]+', '+POINTS[b]}
function gamesCall(){
  if(g.ended!==undefined)return g.F.id==='quick'?'Game, and match.':'Game, set and match.';const N=['love','one','two','three','four','five','six'],a=Math.max(...g.games),b=Math.min(...g.games);
  return'Game. '+(g.tb?N[a]+' all. Tiebreak.':a===b?N[a]+(a>1?' games all.':' game all.'):`${N[a]} game${a>1?'s':''} to ${N[b]}.`)}
/* The song is worked out while the menu is on screen, a few milliseconds at a time, so that it can start with the first touch. */
let song=null,songBusy=false;
function prepareSong(){
  if(songBusy||store.music===false)return;songBusy=true;const jobs=songJobs(22050,(l,r)=>{song=[l,r];snd.startSong()});
  const step=()=>{const t=performance.now();while(jobs.length&&performance.now()-t<7)jobs.shift()();if(jobs.length)setTimeout(step,4)};step();
}
const MUSIC=.42; // the music's level at its loudest; a full hit peaks near .5
const snd={
  out:null,wet:null,bank:{},real:{},last:{},
  startSong(){ // as soon as there is both a finished song and permission to make sound
    if(!ac||!song||this.tune)return;const b=ac.createBuffer(2,song[0].length,22050),s=ac.createBufferSource();b.getChannelData(0).set(song[0]);b.getChannelData(1).set(song[1]);song=null;s.buffer=b;s.loop=true;this.tune=ac.createGain();this.tune.gain.value=0;s.connect(this.tune).connect(this.out);s.start()},
  tune:null,low:0,lowBy:1,want:-1, // the music: its volume knob, and until when (and how far) it steps back for something else
  duck(to,secs){if(!ac)return;const t=ac.currentTime+secs;if(ac.currentTime>=this.low||to<=this.lowBy)this.lowBy=to;if(t>this.low)this.low=t},
  mix(){ // called every frame: quieter in rallies and pauses, quieter still under a hit, a call or the crowd
    if(!ac||!this.tune)return;const t=ac.currentTime,base=store.mute||store.music===false?0:g.mode==='play'&&!g.demo?g.phase==='rally'?.72:.88:g.mode==='replay'?.6:g.mode==='pause'?.6:1,v=base*(t<this.low?this.lowBy:1);
    if(v!==this.want){this.tune.gain.setTargetAtTime(v*MUSIC,t,v<this.want?.05:.7);this.want=v}},
  load(){if(ac)for(const k in tape)if(tape[k]){const b=tape[k];tape[k]=null;ac.decodeAudioData(b).then(d=>this.real[k]=d).catch(()=>{})}},
  /* a take of this kind, never the same one twice running */
  take(k){if(!this.real.ball)return null;const l=TAKES.ball[k];let i=Math.random()*l.length|0;if(i===this.last[k])i=(i+1)%l.length;this.last[k]=i;return{buf:this.real.ball,off:l[i][0],dur:l[i][1]}},
  on(){
    if(!ac){try{
      ac=new (self.AudioContext||self.webkitAudioContext)();const lim=ac.createDynamicsCompressor();lim.threshold.value=-9;lim.ratio.value=8;lim.attack.value=.002;lim.release.value=.12;lim.connect(ac.destination);this.out=ac.createGain();this.out.gain.value=.95;this.out.connect(lim);
      const cv=ac.createConvolver(),b=ac.createBuffer(2,ac.sampleRate*.75|0,ac.sampleRate);cv.normalize=false;for(const c of[0,1])b.getChannelData(c).set(SYN.room(ac.sampleRate).subarray(0,b.length));cv.buffer=b;this.wet=ac.createGain();this.wet.gain.value=.55;this.wet.connect(cv);cv.connect(this.out);this.load();this.startSong();this.warm();
    }catch(e){ac=null}}
    if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});ump.wake();
  },
  ok(){return ac&&!store.mute&&!g.demo},
  get(key,make){const l=this.bank[key]||(this.bank[key]=[]);if(l.length<3){const a=make(),b=ac.createBuffer(1,a.length,ac.sampleRate);b.getChannelData(0).set(a);l.push(b);return b}return l[Math.random()*l.length|0]},
  warm(){const sr=ac.sampleRate,jobs=[];for(const k of['drive','slice','volley','smash'])for(const p of[0,1/3,2/3,1])jobs.push(()=>this.get('h'+k+p.toFixed(2)+1,()=>SYN.hit(sr,p,1,k)));for(const v of[0,1])jobs.push(()=>this.get('b'+v+0,()=>SYN.bounce(sr,v,0)));const group=(key,make,n,rate)=>{const ch=[null,null];for(const c of[0,1])for(let left=n;left>0;left-=4){const k=Math.min(4,left);jobs.push(()=>{const a=make(k);if(!ch[c])ch[c]=a;else for(let i=0;i<a.length;i++)ch[c][i]+=a[i]})}
      jobs.push(()=>{const b=ac.createBuffer(2,ch[0].length,rate);for(const c of[0,1])b.getChannelData(c).set(level(ch[c],1));this.bank[key]=[b]})};
    group('c1',k=>SYN.claps(sr,3,k),44,sr);group('c0',k=>SYN.claps(sr,1.7,k),18,sr);group('c2',k=>SYN.claps(sr,4,k),64,sr);group('r1',()=>SYN.roar(sr/2,2.4,.3),1,sr/2);group('r2',()=>SYN.roar(sr/2,3.8,.45),1,sr/2);
    const step=()=>{const f=jobs.shift();if(f){f();setTimeout(step,30)}};setTimeout(step,60)},
  put(buf,v,{x=0,far=0,wet=.25,rate=1,at=0,off=0,dur=0,lp=20000,hold=0,fade=0,pan=0}={}){ // x: metres left or right of the middle, far: 0 near the viewer .. 1 the other baseline; hold, fade: end early
    if(!this.ok())return;const s=ac.createBufferSource(),k=ac.createGain(),l=ac.createBiquadFilter(),w=ac.createGain(),r=rate*(rep&&rep.st==='run'&&rep.kind==='slow'?.62:1),t=ac.currentTime+at;s.buffer=buf;s.playbackRate.value=r;l.type='lowpass';l.Q.value=.3;l.frequency.value=Math.min(lp,16000*Math.pow(.26,far));k.gain.value=v*(1-.5*far);w.gain.value=wet*(1+far*1.2);
    if(hold){k.gain.setValueAtTime(v*(1-.5*far),t+hold);k.gain.linearRampToValueAtTime(0,t+hold+fade)}
    s.connect(l).connect(k);let e=k;if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan+x/9,-.8,.8);k.connect(p);e=p}e.connect(this.out);k.connect(w).connect(this.wet);
    if(dur)s.start(t,off,hold?Math.min(dur,(hold+fade)*r+.02):dur);else s.start(t);
  },
  hit(clean,w){ // reads the stroke that has just been played
    if(!this.ok())return;this.duck(.55,.22);const a=A(w),b=g.ball,v=clamp((Math.hypot(b.vx,b.vy,b.vz)*3.6-45)/95,0,1),p=Math.round(v*3)/3,k=a.over?'smash':a.kind==='slice'||a.kind==='volley'?a.kind:'drive',c=w===ME?(clean?1:.35):(a.stretch>.45?.5:1);
    const vol=(.5+.5*v)*(k==='slice'?.7:1),far=clamp((b.z+13)/26,0,1),T=this.take(k==='smash'||k==='drive'&&v>.58?'big':'mid');
    if(T){const j=.97+Math.random()*.06; // a soft shot is duller, a slice slower and softer, a volley shorter, an off-centre hit dead and low
      this.put(T.buf,vol*.95,{...T,x:b.x,far,wet:.12+.12*v,rate:j*(c<1?.84:k==='slice'?.93:k==='volley'?1.05:.98+.05*v),lp:c<1?1500:k==='slice'?4200:5500+13000*v,...(k==='volley'?{hold:.07,fade:.07}:{})});return}
    this.put(this.get('h'+k+p.toFixed(2)+c,()=>SYN.hit(ac.sampleRate,p,c,k)),(.5+.5*v)*(k==='slice'?.7:1),{x:b.x,far:clamp((b.z+13)/26,0,1),wet:.22+.2*v});
  },
  bounce(){if(!this.ok())return;this.duck(.7,.16);const b=g.ball,v=clamp((Math.hypot(b.vx,b.vz)*3.6-15)/60,0,1),h=v>.5?1:0,sk=b.spin<-.4&&b.n===1?1:0,T=this.take(b.n>2||v<.2?'patter':'bounce');if(T){this.put(T.buf,b.n>2?.16:.3+.26*v,{...T,x:b.x,far:clamp((b.z+13)/26,0,1),wet:.14,rate:.96+Math.random()*.08});return}this.put(this.get('b'+h+sk,()=>SYN.bounce(ac.sampleRate,h,sk)),(b.n>2?.14:.3+.22*v),{x:b.x,far:clamp((b.z+13)/26,0,1),wet:.2})},
  net(){if(this.ok())this.put(this.get('n',()=>SYN.net(ac.sampleRate)),.55,{x:g.ball.x,far:.5})},
  whiff(){if(this.ok())this.put(this.get('w',()=>SYN.swing(ac.sampleRate)),.32,{x:g.me.x,wet:.06})},
  /* the stand after a point. size: 0 polite, 1 a fine shot, 2 a game won */
  cheer(mine,size){
    if(!this.ok())return;this.duck(.35,size>1?3.6:mine?2:1.6);
    if(this.real.crowd){ // each clip runs twice, a little apart in speed and place, so that the stand has some width
      const two=(k,v,at,hold,fade)=>{const[off,dur]=TAKES.crowd[k];for(const s of[-1,1])this.put(this.real.crowd,v*.72,{off,dur,at:at+(s>0?.03:0),hold,fade,rate:1+s*.018+(Math.random()-.5)*.02,pan:s*.5,far:.2,wet:.2})};
      if(!mine){two(Math.random()<.5?'sigh1':'sigh2',size?.42:.3,.1);two('claps',.12,.5,1.1,.9);return}
      if(size)two('cheer',size>1?.62:.42,.05,size>1?0:1.7,1.3);two('claps',[.3,.36,.5][size],size?.35:.15,[1.3,2.2,4.8][size],1.4);return;
    }
    const far={far:.7,wet:.4},play=(k,v,at)=>{const b=this.bank[k];if(b)this.put(b[0],v,{...far,at,rate:.97+Math.random()*.06})}; // silent for the first second or two, until the stand is ready
    if(!mine){play('c0',.26,.2);if(size)play('r1',.1,.05);return}
    play(['c0','c1','c2'][size],[.3,.5,.62][size],.12);if(size)play(size>1?'r2':'r1',size>1?.4:.24,.02);
  },
  tone(a,b,d,v,type='sine',at=0){if(!this.ok())return;const t=ac.currentTime+at,o=ac.createOscillator(),q=ac.createGain();o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);q.gain.setValueAtTime(v,t);q.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(q).connect(this.out);o.start(t);o.stop(t+d)},
  noise(f,d,v,q=1,swell=0){if(!this.ok())return;const n=ac.sampleRate*d|0,bf=ac.createBuffer(1,n,ac.sampleRate),a=bf.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),k=ac.createGain(),t=ac.currentTime;s.buffer=bf;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;k.gain.setValueAtTime(swell?.001:v,t);if(swell)k.gain.linearRampToValueAtTime(v,t+swell);k.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(fl).connect(k).connect(this.out);s.start()},
  enter(id){ // heard in the menu too, where the match itself is silent
    const d=g.demo;g.demo=false;const land={snowman:.85,penguin:1.55,deer:.8,santa:.5}[id];
    if(id==='santa')this.tone(900,180,.5,.1,'sine');else this.noise(id==='penguin'?1500:id==='snowman'?320:900,land,.16,.7,land*.5);
    this.tone(id==='santa'?120:170,50,.22,.4,'sine',land);[1047,1319,1568,2093].forEach((f,i)=>this.tone(f,f*.995,.45,.06,'sine',land+.3+i*.07));g.demo=d;
  },
  sweep(){this.noise(700,.42,.16,.5,.2)}
};

/* ---------- hand-off to the picture (scene.js) ---------- */
function aids(){
  const o={land:null,ring:null,aim:store.aim===false?null:target(),power:g.phase==='rally'&&g.charge?power():0},b=g.ball;if(g.demo||rep)return o;
  if(g.phase==='rally'&&b.last===OP){
    if(b.n===0&&store.land!==false)o.land=path(b).find(p=>p.n===1)||null;
    const c=contact();if(c&&c.t>-.06&&c.t<.75&&Math.abs(c.x-g.me.x)<2.6&&!g.pend)o.ring={x:c.x,y:c.y,z:c.z,t:c.t,hot:Math.abs(c.t-.04)<.07};
  }
  if(g.phase==='toss'&&g.server===ME){const d=.57-g.tossT;o.ring={x:b.x,y:1.5+5.1*.57-.5*G*.57*.57,z:b.z,t:d,hot:Math.abs(d)<.07}}
  return o;
}
function draw(dt){
  if(!$('menu').hidden)Scene3D.stageDraw($('show'),dt);
  Scene3D.draw(dt,trail,puffs,aids());
  const e=$('tag'),t=tags[tags.length-1];e.hidden=!t;
  if(t){const[x,y]=Scene3D.project(t.x,2.75+t.t*.5,t.z);e.textContent=t.s;e.style.color=t.c;e.style.opacity=Math.min(1,(.9-t.t)*4);e.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}
}
const size=()=>Scene3D.resize(innerWidth,innerHeight);
let acc=0,last=0;
function frame(t){
  const dt=Math.min(.05,(t-last)/1000||0);last=t;
  let shown=dt;if(rep)shown=showStep(dt);else if(cleared<WIPE){cleared+=dt;wipe(Math.min(1,cleared/WIPE))}
  if(g.mode!=='pause'&&g.mode!=='over'&&!rep){if(g.stop>0)g.stop-=dt;else{acc+=dt;while(acc>=1/120){tick(1/120);acc-=1/120}}}
  readPad();snd.mix();draw(shown);hint();requestAnimationFrame(frame);
}

/* ---------- screens and input ---------- */
let pick=0;const faces=[];
const show=id=>{for(const p of['menu','rest','over'])$(p).hidden=p!==id};
const blank=c=>!c.getContext('2d',{willReadFrequently:true}).getImageData(140,140,80,120).data.some(v=>v);
function face(i){ // portraits live in plain memory; one that came out empty (busy graphics card) is taken again
  const c=faces[i]||(faces[i]=document.createElement('canvas'));if(!faces[i].done){c.width=c.height=360;c.getContext('2d',{willReadFrequently:true});Scene3D.portrait(FOES[i].id,c);c.done=!blank(c);c.src=c.toDataURL();return true}
}
function foes(){
  if(FOES.map((_,i)=>face(i)).some(Boolean))size();
  $('foes').innerHTML=FOES.map((f,i)=>`<button type="button" id="foe${i}" aria-pressed="${i===pick}"><img src="${faces[i].src}" alt="" width="360" height="360"><b>${f.name}</b><span class="pips" role="img" aria-label="${LEVELS.map((l,k)=>l.name+(wonAt(i,k)?'已胜':'未胜')).join('，')}">${LEVELS.map((_,k)=>`<u class="${wonAt(i,k)?'on':''}"></u>`).join('')}</span></button>`).join('');
  FOES.forEach((f,i)=>{const e=$('foe'+i);
    e.onclick=()=>{pick=i;FOES.forEach((_,j)=>$('foe'+j).setAttribute('aria-pressed',j===i));levels();enter(true);g.demo&&begin(i,true)}});
  levels();formats();enter(false);
}
function enter(loud){ // the chosen opponent makes an entrance on the stage above the cards
  const f=FOES[pick],n=$('sname');$('sdesc').textContent=f.desc;n.textContent=f.name;n.classList.remove('in');void n.offsetWidth;n.classList.add('in');Scene3D.stagePlay(f.id);if(loud){snd.on();snd.enter(f.id)}
}
function setLevel(i,l){store.lv[FOES[i].id]=l;save()}
function formats(){
  const F=fmtOf(store.fmt);$('fmdesc').textContent=F.desc+'。';$('fmts').innerHTML=FORMATS.map((f,i)=>`<button type="button" id="fm${i}" aria-pressed="${f===F}">${f.name}</button>`).join('');
  FORMATS.forEach((f,i)=>$('fm'+i).onclick=()=>{store.fmt=f.id;save();formats();$('fm'+i).focus()});
}
function levels(){ // the levels of the chosen opponent, and its four abilities when they are the player's to set
  const l=lvOf(pick),own=FOES[pick].custom,n=own?4:3;$('lvname').textContent=FOES[pick].name+'的难度';$('lvdesc').textContent=(l===3?'四项都是 5 就等于标准':LEVELS[l].desc)+'。';
  $('lvs').className=own?'seg four':'seg';
  $('lvs').innerHTML=Array.from({length:n},(_,i)=>`<button type="button" id="lv${i}" aria-pressed="${i===l}">${lvName(i)}${i<3&&wonAt(pick,i)?'<small>已胜</small>':''}</button>`).join('');
  for(let i=0;i<n;i++)$('lv'+i).onclick=()=>{if(i===3&&!store.mix[FOES[pick].id])store.mix[FOES[pick].id]=flat([3,5,7][l]??5);setLevel(pick,i);levels();$('lv'+i).focus();g.demo&&begin(pick,true)};
  $('mix').hidden=l!==3;if(l!==3)return;
  const v=mixOf(pick);$('mix').innerHTML=ABIL.map(([k,t,d])=>`<label><span>${t}<small>${d}</small></span><input type="range" min="1" max="10" step="1" value="${v[k]}" data-k="${k}"><output>${v[k]}</output></label>`).join('');
  for(const e of $('mix').querySelectorAll('input')){const fill=()=>e.style.setProperty('--v',(e.value-1)/9);fill();
    e.oninput=()=>{(store.mix[FOES[pick].id]={...mixOf(pick)})[e.dataset.k]=+e.value;save();e.nextElementSibling.textContent=e.value;fill()};e.onchange=()=>{g.demo&&begin(pick,true)}}
}
/* switches, shown both in the menu and in the pause panel; each is on unless stored as false */
const OPTS=[['land','来球落点','标出对手的球会落在哪'],['aim','瞄准光标','蓄力时标出你的球会打到哪'],['replay','精彩回放','好球放慢动作，压线球看鹰眼'],['stick','虚拟摇杆','左下角，按住自己跑位，松开自动跑'],['stamina','体力','双方都会累，跑得越多越慢'],['music','背景音乐','很轻的雪夜小曲，有击球声时会让位'],['voice','裁判喊分','用英文喊 Out、Fault 和比分']];
function opts(){
  for(const box of document.querySelectorAll('.opts'))for(const b of box.children){const o=OPTS.find(o=>o[0]===b.dataset.k),on=store[o[0]]!==false;b.setAttribute('aria-checked',on)}
}
for(const box of document.querySelectorAll('.opts')){
  box.innerHTML=OPTS.filter(o=>o[0]!=='stick'||matchMedia('(any-pointer: coarse)').matches).map(([k,n,d])=>`<button type="button" role="switch" data-k="${k}"><span>${n}<small>${d}</small></span><i></i></button>`).join('');
  for(const b of box.children)b.onclick=()=>{store[b.dataset.k]=store[b.dataset.k]===false;save();opts();prepareSong()};
}
opts();
function menu(){
  const logo=document.querySelector('.logo');if(logo){if(logo.parentNode!==$('title'))$('title').append(logo);logo.classList.remove('run');void logo.getBoundingClientRect();logo.classList.add('run')} // from the loading screen to the menu, ball bouncing in
  ump.hush();g.mode='menu';$('call').className='';foes();show('menu');begin(pick,true)}
function play(saved){snd.on();if(document.activeElement)document.activeElement.blur();g.mode='play';g.first=true;acc=0;show();begin(pick,false,saved);if(!saved)call('开始',`${g.F.name}，先赢 ${g.F.need} 局`,1.4)}
function pause(){if(g.mode==='play'){ump.hush();g.mode='pause';hud();show('rest');$('resume').focus()}}
function resume(){g.mode='play';hud();show();document.activeElement&&document.activeElement.blur()}
function tip(){ // one thing the numbers of this match suggest
  const s=g.stat,n=(s.l||0)+(s.r||0),k=Math.max(s.l||0,s.r||0)/Math.max(1,n);
  return n>9&&k>.64?`你有 ${Math.round(k*100)}% 的球打向${(s.l||0)>(s.r||0)?'左':'右'}边，他已经提前往那边站了，试试突然换个方向。`:Math.abs(g.weak)>.2?`你的${g.weak>0?'反手':'正手'}失误更多，他在专打那一侧，早一点站好位置。`:'试试先把他拉到一边，再打另一边。'}
function finish(w){
  g.mode='over';const f=FOES[g.foe],l=g.lv,won=w===ME;if(won&&l<3){(store.won[f.id]=store.won[f.id]||[0,0,0])[l]=1;save()}
  hud();$('oh').textContent=won?`你赢了${f.name}`:`${f.name}赢了`;
  const nx=won&&FOES[g.foe+1],up=won&&LEVELS[l+1],down=!won&&l<3&&LEVELS[l-1],go=(i,k)=>()=>{pick=i;setLevel(i,k);play()};
  $('op').textContent=`${lvName(l)}难度，局分 ${g.games[0]} 比 ${g.games[1]}。`+(won?nx?`下一位是${nx.name}，${nx.desc}。`:up?`再往上是${up.name}难度，${up.desc}。`:`${up===undefined&&l===2?'高手难度的':''}${f.name}也输给你了，圣诞快乐！`:tip());
  $('stats').innerHTML=[[g.stat.rally,'最长回合'],[g.stat.win,'主动得分'],[g.stat.sweet,'完美击球']].map(([v,l])=>`<div><b>${v}</b>${l}</div>`).join('');
  const main=nx?[`挑战${nx.name}`,go(g.foe+1,l<3?l:lvOf(g.foe+1))]:up?[`挑战${up.name}难度`,go(g.foe,l+1)]:['再来一场',go(g.foe,l)],side=nx&&up?[`升到${up.name}难度`,go(g.foe,l+1)]:down?[`降到${down.name}难度`,go(g.foe,l-1)]:null;
  $('again').textContent=main[0];$('again').onclick=main[1];$('shift').hidden=!side;if(side){$('shift').textContent=side[0];$('shift').onclick=side[1]}
  show('over');$('again').focus();
}
$('start').onclick=()=>play();$('resume').onclick=resume;$('quit').onclick=$('next').onclick=menu;$('pause').onclick=pause;
const muted=()=>$('mute').textContent=store.mute?'声音关':'声音开';muted();$('mute').onclick=()=>{store.mute=!store.mute;save();muted();snd.on();if(store.mute)ump.hush();$('mute').blur()};
const MAP={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d'},SHOT={Space:'drive',KeyJ:'drive',KeyC:'drop',KeyV:'lob'};
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyM'){$('mute').click();return}
  if(!rep&&(e.code==='KeyP'||e.code==='Escape')){if(g.mode==='play')pause();else if(g.mode==='pause')resume();return}
  if(rep){if(!e.repeat){dev='key';e.preventDefault();skipShow()}return}
  if(g.mode!=='play')return;
  if(MAP[e.code]||SHOT[e.code])dev='key';
  if(MAP[e.code]){keys[MAP[e.code]]=true;g.auto=false;e.preventDefault()}
  else if(SHOT[e.code]){e.preventDefault();if(!e.repeat){press(SHOT[e.code]);if(g.charge){g.charge.keys=true;g.charge.code=e.code;if(g.phase==='toss')g.auto=false}}}
});
addEventListener('keyup',e=>{if(g.charge&&g.charge.code===e.code)release();if(MAP[e.code])keys[MAP[e.code]]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;stickOff();g.charge=null;if(rep)rep.away=true;pause()});
addEventListener('focus',()=>{if(rep)rep.away=false});
document.addEventListener('visibilitychange',()=>{if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{});if(document.hidden){if(rep)rep.away=true;pause()}});
let grip=null;
cv.addEventListener('pointerdown',e=>{if(rep){dev='touch';skipShow();return}if(g.mode!=='play')return;snd.on();g.auto=true;dev='touch';try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(grip)return;press();if(g.charge)grip={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false}});
cv.addEventListener('pointermove',e=>{if(!grip||e.pointerId!==grip.id||!g.charge)return;const dx=e.clientX-grip.x,dy=e.clientY-grip.y;if(Math.hypot(dx,dy)>12)grip.moved=true;g.charge.ax=clamp(dx/Math.min(120,innerWidth*.2),-1,1);g.charge.shot=dy>44?'drop':dy<-44&&g.phase==='toss'?'lob':'drive'});
cv.addEventListener('pointerup',e=>{if(!grip||e.pointerId!==grip.id)return;release(!grip.moved&&performance.now()-grip.t<170&&g.phase==='rally'?'lob':undefined);grip=null});
cv.addEventListener('pointercancel',e=>{if(grip&&e.pointerId===grip.id){grip=null;g.charge=null}});

/* ---------- thumb stick ---------- */
const THROW=44; // how far the knob travels, in pixels
let touchy=matchMedia('(pointer: coarse)').matches,stickSeen=false;
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchy=true},true);
function stickTo(dx,dy){ // knob offset in pixels; a small rest zone in the middle means: stand still
  const d=Math.hypot(dx,dy),k=d>THROW?THROW/d:1,m=Math.min(1,Math.max(0,d-7)/(THROW-11));stick.x=d?dx/d*m:0;stick.y=d?-dy/d*m:0;$('knob').style.transform=`translate(${dx*k}px,${dy*k}px)`;
}
function stickOff(){if(!stick.on&&stick.id===null)return;stick.id=null;stick.on=false;stickTo(0,0);$('base').style.transform='';$('stick').className='';if(g.phase==='rally'&&g.ball.last===OP&&!g.demo)replan(ME)} // back to running by themselves, from where they stand now
{
  const z=$('stick');let ox=0,oy=0;
  z.addEventListener('pointerdown',e=>{
    if(rep){skipShow();return}if(g.mode!=='play'||stick.id!==null)return;e.preventDefault();snd.on();dev='touch';g.auto=true;stick.id=e.pointerId;stick.on=true;try{z.setPointerCapture(e.pointerId)}catch(_){}
    const b=z.getBoundingClientRect(),r=$('base').offsetWidth/2,cx=clamp(e.clientX,b.left+r+6,b.right-r),cy=clamp(e.clientY,b.top+r,b.bottom-r-6),hx=b.left+$('base').offsetLeft+r,hy=b.top+$('base').offsetTop+r;
    ox=cx;oy=cy;$('base').style.transform=`translate(${cx-hx}px,${cy-hy}px)`;z.className='held';stickSeen=true;stickTo(e.clientX-ox,e.clientY-oy)}); // the stick comes to the thumb
  z.addEventListener('pointermove',e=>{if(e.pointerId===stick.id)stickTo(e.clientX-ox,e.clientY-oy)});
  for(const n of['pointerup','pointercancel','lostpointercapture'])z.addEventListener(n,e=>{if(e.pointerId===stick.id)stickOff()});
  z.addEventListener('contextmenu',e=>e.preventDefault());
}

/* ---------- gamepad (standard mapping: 0 bottom, 1 right, 2 left, 3 top, 7 right trigger, 9 start, 12-15 d-pad) ---------- */
const PADSHOT={0:'drive',7:'drive',2:'drive',1:'drop',3:'lob'};
let padRef=null;
const padMsg=s=>{$('padmsg').textContent=s};
function rumble(strong,weak,ms){
  const v=dev==='pad'&&!g.demo&&padRef&&padRef.vibrationActuator;
  if(v&&v.playEffect)try{const r=v.playEffect('dual-rumble',{duration:ms,strongMagnitude:clamp(strong,0,1),weakMagnitude:clamp(weak,0,1)});if(r&&r.catch)r.catch(()=>{})}catch(e){}
}
function padButton(i){ // a button went down
  if(rep){skipShow();return}
  const open=['menu','rest','over'].find(id=>!$(id).hidden);
  if(i===9){if(g.mode==='play')pause();else if(g.mode==='pause')resume();else if(open==='menu')play();return}
  if(open==='menu'&&(i===4||i===5)){const k=FORMATS.indexOf(fmtOf(store.fmt));$('fm'+(k+(i===5?1:2))%3).click();return}
  if(open){
    if(i===0){if(open==='menu')play();else{const b=[...$(open).querySelectorAll('.row button:not([hidden]),.opts button')];(b.includes(document.activeElement)?document.activeElement:b[0]).click()}}
    else if(i===1){if(open==='rest')resume();else if(open==='over')menu()}
    return;
  }
  if(PADSHOT[i]){press(PADSHOT[i]);if(g.charge&&!g.charge.code){g.charge.pad=true;g.charge.code='pad'+i;pad.full=false;if(!g.auto)return;g.auto=false;if(g.phase==='rally'&&g.ball.last===OP)replan(ME)}}
}
function padNav(d){ // left or right in a panel
  if(!$('menu').hidden)$('foe'+(pick+d+FOES.length)%FOES.length).click();
  else for(const id of['rest','over'])if(!$(id).hidden){const b=[...$(id).querySelectorAll('.row button:not([hidden]),.opts button')],k=b.indexOf(document.activeElement);b[(k+d+b.length)%b.length].focus()}
}
function padLevel(d){if(!$('menu').hidden){const l=clamp(lvOf(pick)+d,0,FOES[pick].custom?3:2);if(l!==lvOf(pick))$('lv'+l).click()}}
function readPad(){
  if(pad.blocked)return;let list;
  try{list=navigator.getGamepads?[...navigator.getGamepads()].filter(p=>p&&p.connected):[]}
  catch(e){pad.blocked=true;padMsg('这个页面被浏览器禁止读取手柄，请用键盘、鼠标或手指。');return}
  if(!list.length){if(pad.on){pad.on=false;pad.x=pad.y=0;pad.prev=[];padRef=null;padMsg('手柄已断开。');if(dev==='pad'){g.charge=null;pause()}}return}
  const p=list.find(p=>p.buttons.some(b=>b.pressed))||list.find(p=>padRef&&p.index===padRef.index)||list[0];
  if(!pad.on||!padRef||padRef.index!==p.index){pad.prev=p.buttons.map(b=>b.pressed);padMsg('手柄已连接。左右选对手，上下选难度，LB、RB 选赛制，按 A 上场。')} // a button held while connecting is not a press
  pad.on=true;padRef=p;
  const down=i=>!!(p.buttons[i]&&(p.buttons[i].pressed||p.buttons[i].value>.4));
  let x=p.axes[0]||0,y=-(p.axes[1]||0);const m=Math.hypot(x,y),k=m<.2?0:Math.min(1,(m-.2)/.7)/m;x*=k;y*=k;
  if(down(14))x=-1;if(down(15))x=1;if(down(12))y=1;if(down(13))y=-1;pad.x=x;pad.y=y;
  if(x||y){dev='pad';if(g.mode==='play')g.auto=false}
  const n=Math.abs(x)>.6?Math.sign(x):0;if(g.mode!=='play'&&n&&n!==pad.nav)padNav(n);pad.nav=n;
  const v=Math.abs(y)>.6&&!n?Math.sign(y):0;if(g.mode!=='play'&&v&&v!==pad.navY){if($('menu').hidden)padNav(-v);else padLevel(v)}pad.navY=v;
  const now=p.buttons.map((_,i)=>down(i));
  now.forEach((v,i)=>{if(v&&!pad.prev[i]){dev='pad';padButton(i)}else if(!v&&pad.prev[i]&&g.charge&&g.charge.code==='pad'+i)release()});
  pad.prev=now;
  if(g.charge&&g.charge.pad&&!pad.full&&g.phase==='rally'&&power()>=1){pad.full=true;rumble(0,.35,60)}
}

const hot=self.claude&&self.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>({m:g.demo||g.ended!==undefined?null:{who:FOES[g.foe].id,lv:g.lv,fmt:g.F.id,tb:g.tb,en:[g.me.en,g.op.en],pts:g.pts,games:g.games,server:g.server,stat:g.stat}}));
function boot(d){
  try{Scene3D.init(g,cv)}catch(e){console.error(e);$('load').textContent='这台设备的浏览器打不开 3D 画面（需要 WebGL），换个浏览器试试。';return}
  FOES.forEach((_,i)=>face(i));
  size();const ro=new ResizeObserver(size);ro.observe(document.documentElement);$('load').hidden=true;$('tools').hidden=false;menu();setTimeout(prepareSong,50);for(const n of['pointerup','click','keydown'])addEventListener(n,()=>{if(!ac||ac.state!=='running')snd.on()},true);if(d&&d.m){pick=d.m.who?Math.max(0,FOES.findIndex(f=>f.id===d.m.who)):[0,3,1,2][d.m.foe]||0;play(d.m);pause()}requestAnimationFrame(frame)}
// the sign boards are painted with the display face, so wait briefly for it
const font=document.fonts?Promise.race([document.fonts.load('40px "ZCOOL QingKe HuangYou"','雪夜公开赛'),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}):Promise.resolve();
font.then(()=>setTimeout(()=>{if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data)},30));
self.snowTennis={g,tick,press,release,target,contact,begin,FOES,FORMATS,SERVE,award,replan,stick,store,SYN,songJobs,snd,ump,play,setLevel,startShow,skipShow,show:()=>rep}; // handy in the console
}
