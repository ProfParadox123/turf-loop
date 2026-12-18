(function(root){
const N=60,D=[[1,0],[0,1],[-1,0],[0,-1]];
const LV={easy:{len:4,err:.15,see:0,hunt:0},medium:{len:7,err:.04,see:4,hunt:6},hard:{len:11,err:0,see:8,hunt:12}};
const inb=(x,y)=>x>=0&&y>=0&&x<N&&y<N, rnd=n=>Math.random()*n|0;
function create(){return{own:new Array(N*N).fill(0),trail:new Array(N*N).fill(0),p:[],ticks:1200,over:false,reason:'',ev:[]}}
function spawn(g,p){
  const free=[],far=[];
  for(let y=3;y<N-3;y++)for(let x=3;x<N-3;x++){
    let ok=true;
    for(let j=-2;j<3&&ok;j++)for(let i=-2;i<3&&ok;i++){const c=(y+j)*N+x+i;if(g.own[c]||g.trail[c])ok=false}
    if(!ok||g.p.some(q=>q!==p&&q.alive&&Math.abs(q.x-x)<4&&Math.abs(q.y-y)<4))continue;
    free.push([x,y]);
    if(!g.p.some(q=>q!==p&&q.alive&&Math.abs(q.x-x)+Math.abs(q.y-y)<14))far.push([x,y]);
  }
  const list=far.length?far:free;
  if(!list.length){p.alive=false;p.wait=5;return}
  const[x,y]=list[rnd(list.length)];
  for(let j=-2;j<3;j++)for(let i=-2;i<3;i++)g.own[(y+j)*N+x+i]=p.id;
  Object.assign(p,{x,y,dir:rnd(4),want:null,alive:true,wait:0,out:0,path:[y*N+x]});
}
// colours are 1-6 and unique: take the wanted one if free, else keep the old one or use the first free
function paint(g,p,want){const free=c=>[1,2,3,4,5,6].includes(c)&&!g.p.some(q=>q!==p&&q.color===c);p.color=free(want)?want:p.color||[1,2,3,4,5,6].find(free)}
function add(g,name,bot,diff,color){const p={id:g.p.length+1,name,bot,diff:diff||'medium',kills:0,area:0};g.p.push(p);paint(g,p,color);spawn(g,p);return p}
function steer(p,d){if(Number.isInteger(d)&&D[d])p.want=d}

// Keep only the largest 4-connected block of a player's land; stray pieces become neutral.
function whole(g,id){
  const comp=new Int32Array(N*N).fill(-1),sizes=[];
  for(let s=0;s<N*N;s++){
    if(g.own[s]!==id||comp[s]>=0)continue;
    const k=sizes.length,q=[s];comp[s]=k;let n=0;
    while(q.length){
      const c=q.pop(),x=c%N,y=c/N|0;n++;
      for(const[a,b]of D){const X=x+a,Y=y+b;if(!inb(X,Y))continue;const m=Y*N+X;if(g.own[m]===id&&comp[m]<0){comp[m]=k;q.push(m)}}
    }
    sizes.push(n);
  }
  if(sizes.length<2)return;
  const best=sizes.indexOf(Math.max(...sizes));
  for(let c=0;c<N*N;c++)if(g.own[c]===id&&comp[c]!==best)g.own[c]=0;
}

// lost = land the victim had, if it was already taken before this call
function kill(g,p,by,lost){
  if(!p.alive)return;p.alive=false;p.wait=15;
  g.ev.push({v:p.id,by:by&&by!==p?by.id:0});
  if(by&&by!==p)by.kills++;
  const taker=by&&by!==p&&by.alive?by:null,mine=new Uint8Array(N*N);
  for(let c=0;c<N*N;c++){if(g.own[c]===p.id){g.own[c]=0;mine[c]=1}if(g.trail[c]===p.id)g.trail[c]=0}
  if(by&&by!==p)by.area+=lost??mine.reduce((a,b)=>a+b,0);
  if(!taker)return;
  // killer only absorbs dead player's land that touches the killer's own land (stays one piece)
  const q=[];for(let c=0;c<N*N;c++)if(g.own[c]===taker.id)q.push(c);
  while(q.length){
    const c=q.pop(),x=c%N,y=c/N|0;
    for(const[a,b]of D){const X=x+a,Y=y+b;if(!inb(X,Y))continue;const m=Y*N+X;if(mine[m]){mine[m]=0;g.own[m]=taker.id;q.push(m)}}
  }
}
function capture(g,p){
  const id=p.id,seen=new Uint8Array(N*N),q=[],before=count(g);
  for(let c=0;c<N*N;c++)if(g.trail[c]===id){g.own[c]=id;g.trail[c]=0}
  const push=c=>{if(!seen[c]&&g.own[c]!==id){seen[c]=1;q.push(c)}};
  for(let i=0;i<N;i++){push(i);push(N*(N-1)+i);push(i*N);push(i*N+N-1)}
  while(q.length){const c=q.pop(),x=c%N,y=c/N|0;for(const[a,b]of D)if(inb(x+a,y+b))push((y+b)*N+x+a)}
  for(let c=0;c<N*N;c++)if(!seen[c])g.own[c]=id;
  for(const o of g.p)whole(g,o.id);
  // taking all of someone's land counts as a kill for the capturer
  const after=count(g);
  for(const o of g.p)if(o!==p&&o.alive&&before[o.id]&&!after[o.id])kill(g,o,p,before[o.id]);
}
function path(g,p,goal){
  const s=p.y*N+p.x,seen=new Uint8Array(N*N),q=[[s,-1,0]];seen[s]=1;
  for(let h=0;h<q.length;h++){const[c,first,n]=q[h],x=c%N,y=c/N|0;
    for(let d=0;d<4;d++){if(first<0&&d===(p.dir+2)%4)continue;
      const X=x+D[d][0],Y=y+D[d][1],k=Y*N+X;
      if(!inb(X,Y)||seen[k]||g.trail[k]===p.id)continue;seen[k]=1;
      const f=first<0?d:first;if(goal(k))return{dir:f,dist:n+1};q.push([k,f,n+1])}}
}
function think(g,p){
  const L=LV[p.diff],c=p.y*N+p.x,home=g.own[c]===p.id;
  p.out=home?0:p.out+1;
  let d=p.dir;
  const prey=L.hunt&&path(g,p,k=>g.trail[k]&&g.trail[k]!==p.id);
  const danger=!home&&L.see&&g.p.some(q=>q!==p&&q.alive&&g.trail.some((t,k)=>t===p.id&&Math.abs(q.x-k%N)+Math.abs(q.y-(k/N|0))<=L.see));
  if(prey&&prey.dist<=L.hunt&&!danger)d=prey.dir;
  else if(!home&&(danger||p.out>L.len*2)){const r=path(g,p,k=>g.own[k]===p.id);if(r)d=r.dir}
  else if(!home&&p.out%L.len===0){p.turn=p.turn||1;d=(p.dir+p.turn)%4}
  else if(home){const r=path(g,p,k=>g.own[k]!==p.id);if(r)d=r.dir;p.turn=Math.random()<.5?1:3}
  if(Math.random()<L.err)d=rnd(4);
  const ok=e=>{const X=p.x+D[e][0],Y=p.y+D[e][1];return e!==(p.dir+2)%4&&inb(X,Y)&&g.trail[Y*N+X]!==p.id};
  if(!ok(d))d=[0,1,2,3].find(ok)??d;
  p.want=d;
}
function count(g){const s={};for(const p of g.p)s[p.id]=0;for(const o of g.own)if(o)s[o]++;return s}
// is there still an empty 5x5 patch where a dead player could come back?
function canSpawn(g){
  for(let y=1;y<N-5;y++)for(let x=1;x<N-5;x++){
    let ok=true;
    for(let j=0;j<5&&ok;j++)for(let i=0;i<5&&ok;i++){const c=(y+j)*N+x+i;if(g.own[c]||g.trail[c])ok=false}
    if(ok)return true;
  }
  return false;
}
function tick(g){
  if(g.over)return;
  g.ev=[];g.ticks--;
  for(const p of g.p){
    if(!p.alive){if(--p.wait<=0)spawn(g,p);continue}
    if(p.bot)think(g,p);
    if(p.want!==null)p.dir=p.want;
    const X=p.x+D[p.dir][0],Y=p.y+D[p.dir][1];
    if(!inb(X,Y))continue;
    const cur=p.y*N+p.x,c=Y*N+X;
    // stepping back along your own trail erases it instead of killing you
    const back=g.trail[cur]===p.id&&p.path[p.path.length-2]===c;
    if(back){p.path.pop();if(!p.path.includes(cur))g.trail[cur]=0} // keep the cell if the trail crosses it
    p.x=X;p.y=Y;
    const t=back&&g.trail[c]===p.id?0:g.trail[c];
    if(t&&t!==p.id)kill(g,g.p[t-1],p); // your own trail is harmless
    for(const q of g.p)if(q!==p&&q.alive&&q.x===X&&q.y===Y){const v=g.own[c]===p.id?q:p;kill(g,v,v===p?q:p)}
    if(!p.alive)continue;
    if(g.own[c]!==p.id){g.trail[c]=p.id;if(!back)p.path.push(c)}
    else{if(g.trail.includes(p.id))capture(g,p);p.path=[c]}
  }
  for(const p of g.p)if(p.alive&&!g.own.includes(p.id))kill(g,p);
  // one player left and no room for anyone to return: he takes the whole map and the match ends
  const alive=g.p.filter(p=>p.alive);
  if(g.p.length>1&&alive.length===1&&!canSpawn(g)){g.own.fill(alive[0].id);g.trail.fill(0);g.over=true;g.reason='last';return}
  const cnt=count(g);
  if(g.p.some(p=>cnt[p.id]===N*N)){g.over=true;g.reason='full'}
  else if(g.ticks<=0){g.over=true;g.reason='time'}
}
// 100 points shared by all players. Weight: 50% land, 25% kills, 25% area killed.
function scores(g,cnt){
  const top=f=>Math.max(1,...g.p.map(f)),land=top(p=>cnt[p.id]),kills=top(p=>p.kills),area=top(p=>p.area),s={};
  const raw=g.p.map(p=>50*cnt[p.id]/land+25*p.kills/kills+25*p.area/area),sum=raw.reduce((a,b)=>a+b,0)||1;
  // work in tenths (1000 = 100.0); leftover tenths go to the largest remainders so the total is exact
  const exact=raw.map(r=>1000*r/sum),t=exact.map(Math.floor),rem=i=>exact[i]-t[i];
  const left=raw.some(r=>r)?1000-t.reduce((a,b)=>a+b,0):0;
  [...t.keys()].sort((a,b)=>rem(b)-rem(a)).slice(0,left).forEach(i=>t[i]++);
  g.p.forEach((p,i)=>s[p.id]=t[i]/10);
  return s;
}
function view(g){
  const cnt=count(g),sc=scores(g,cnt),pc=n=>Math.floor(1000*n/(N*N))/10;
  return{own:g.own.join(''),trail:g.trail.join(''),ticks:g.ticks,over:g.over,reason:g.reason,ev:g.ev,
    p:g.p.map(({id,name,color,x,y,alive,kills,area})=>({id,name,color,x,y,alive,kills,area:pc(area),pct:pc(cnt[id]),score:sc[id]}))}
}
const api={N,create,add,paint,steer,tick,view};
typeof module!=='undefined'?module.exports=api:root.Turf=api;
})(this);
