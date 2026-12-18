const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),T=require('./public/game.js');
const rooms={},types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const clean=n=>String(n||'Player').replace(/[<>&]/g,'').slice(0,12);
function join(r,name,color){const p=T.add(r.g,clean(name),false,null,color),key=crypto.randomUUID();r.keys[key]=p;return{code:r.code,key,id:p.id}}
// guests who closed the page don't block the host
const waiting=r=>r.g.p.some(p=>!p.bot&&p.id!==1&&!p.ready&&!p.gone);
function send(r){const v=T.view(r.g);v.p.forEach((x,i)=>{x.ready=!!r.g.p[i].ready;x.gone=!!r.g.p[i].gone});
  const m='data:'+JSON.stringify({...v,code:r.code,started:r.started,waiting:waiting(r)})+'\n\n';for(const s of r.subs)s.write(m)}
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x'),out=(s,o)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
  if(req.method==='POST'){let b='';req.on('data',d=>{b+=d;if(b.length>1000)req.destroy()});req.on('end',()=>{
    let m;try{m=JSON.parse(b)}catch{return out(400,{error:'Bad request'})}
    if(!m||typeof m!=='object')return out(400,{error:'Bad request'});
    if(u.pathname==='/create'){
      if(Object.keys(rooms).length>=50)return out(503,{error:'Server is full'});
      let code;do code=crypto.randomBytes(3).toString('hex').toUpperCase();while(rooms[code]);
      const r=rooms[code]={code,g:T.create(),keys:Object.create(null),subs:new Set(),started:false,bots:[0,1,2,3,4,5].includes(m.bots)?m.bots:3,diff:['easy','medium','hard'].includes(m.diff)?m.diff:'medium',born:Date.now()};
      return out(200,join(r,m.name,m.color));
    }
    const r=rooms[String(m.code).toUpperCase()];
    if(!r)return out(404,{error:'No room with that code'});
    if(u.pathname==='/join'){
      if(r.started||r.g.p.length>=6)return out(409,{error:'Room is full or already playing'});
      const j=join(r,m.name,m.color);send(r);return out(200,j);
    }
    const p=r.keys[m.key];if(!p)return out(403,{error:'Not in this room'});
    if(u.pathname==='/profile'&&!r.started){
      if(m.name!==undefined)p.name=clean(m.name);
      T.paint(r.g,p,m.color);
      if(typeof m.ready==='boolean')p.ready=m.ready;
      send(r);
    }
    if(u.pathname==='/start'&&p.id===1){
      if(!r.started){
        if(waiting(r))return out(409,{error:'Not everyone is ready'});
        if([0,1,2,3,4,5].includes(m.bots))r.bots=m.bots; // host's choice in the waiting room
        if(['easy','medium','hard'].includes(m.diff))r.diff=m.diff;
        if(Number.isInteger(m.mins)&&m.mins>=1&&m.mins<=60){r.g.ticks=m.mins*400;r.ttl=(m.mins+5)*60000} // 400 ticks of 150 ms = 1 min; room outlives the match
        r.born=Date.now(); // room limit counts from the start of the match
        const h=r.g.p.length,n=Math.min(6-h,h<2?Math.max(1,r.bots):r.bots); // never above 6, never a match of 1
        for(let i=1;i<=n;i++)T.add(r.g,'Bot '+i,true,r.diff);
        r.started=true;
      }
    }
    if(u.pathname==='/input')T.steer(p,m.dir);
    out(200,{});
  });return}
  if(u.pathname==='/events'){
    const r=rooms[u.searchParams.get('code')],p=r&&r.keys[u.searchParams.get('key')];if(!p)return out(404,{});
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
    r.subs.add(res);p.conns=(p.conns||0)+1;p.gone=false;send(r);
    req.on('close',()=>{r.subs.delete(res);if(!--p.conns){p.gone=true;if(!r.started)send(r)}});return;
  }
  const f=path.join(__dirname,'public',u.pathname==='/'?'index.html':path.basename(u.pathname));
  fs.readFile(f,(e,d)=>{if(e)return out(404,{});res.writeHead(200,{'Content-Type':types[path.extname(f)]||'text/plain'});res.end(d)});
}).listen(process.env.PORT||3000);
setInterval(()=>{for(const c in rooms){const r=rooms[c];
  if((!r.subs.size&&Date.now()-r.born>60000)||Date.now()-r.born>(r.ttl||9e5)){delete rooms[c];continue}
  if(r.started&&!r.g.over){T.tick(r.g);send(r)}}},150);
