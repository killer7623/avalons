// Avalon Online: tiny dependency-free multi-room server (Node 18+)
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),DATA=process.env.DATA_DIR||__dirname,DBF=path.join(DATA,'data.json');
const MAX_ROOMS=300,MAX_DOCS=600,IDLE_MS=24*3600e3;
let rooms={};try{rooms=JSON.parse(fs.readFileSync(DBF,'utf8')).rooms||{}}catch(e){}
const live={};let st;
const save=()=>{clearTimeout(st);st=setTimeout(()=>fs.writeFile(DBF,JSON.stringify({rooms}),()=>{}),300)};
const send=(code,ev,o)=>{const s='event: '+ev+'\ndata: '+JSON.stringify(o)+'\n\n';(live[code]||new Set()).forEach(r=>r.write(s))};
const LET='ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode(){for(let t=0;t<50;t++){let c='';for(let i=0;i<4;i++)c+=LET[crypto.randomInt(LET.length)];if(!rooms[c])return c}return null}
setInterval(()=>{const now=Date.now();for(const c in rooms)if(now-rooms[c].last>IDLE_MS&&!(live[c]&&live[c].size))delete rooms[c];save()},3600e3).unref();
function iceList(){
  if(process.env.ICE_SERVERS){try{return JSON.parse(process.env.ICE_SERVERS)}catch(e){}}
  const l=[{urls:'stun:stun.l.google.com:19302'}];
  if(process.env.TURN_URL)l.push({urls:process.env.TURN_URL.split(',').map(x=>x.trim()),username:process.env.TURN_USER||'',credential:process.env.TURN_PASS||''});
  return l}
const PATH_OK=/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.:~@+-]+$/,ADMIN=/^(game|deals)\//;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function body(req){return new Promise((ok,no)=>{let b='';req.on('data',c=>{b+=c;if(b.length>1e6){no();req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(b||'{}'))}catch(e){no(e)}})})}
const json=(res,o,c)=>{res.writeHead(c||200,{'content-type':'application/json'});res.end(JSON.stringify(o))};
const players=r=>Object.keys(r.store).filter(k=>k.startsWith('players/')&&!r.store[k].bot).length;
async function handler(req,res){
  const u=new URL(req.url,'http://x'),code=(u.searchParams.get('room')||'').toUpperCase(),R=rooms[code];
  if(u.pathname==='/healthz'){res.writeHead(200);return res.end('ok')}
  if(u.pathname==='/api/ice')return json(res,{iceServers:iceList()});
  if(req.method==='POST'&&u.pathname==='/api/rooms/create'){
    if(Object.keys(rooms).length>=MAX_ROOMS)return json(res,{error:'Server is full, try later.'},503);
    const c=newCode();if(!c)return json(res,{error:'No codes free'},503);
    rooms[c]={store:{},token:crypto.randomBytes(8).toString('hex'),last:Date.now()};save();
    return json(res,{code:c,token:rooms[c].token})}
  if(u.pathname==='/api/rooms/check'){const c=(u.searchParams.get('code')||'').toUpperCase(),r=rooms[c];return json(res,r?{ok:true,players:players(r)}:{ok:false})}
  if(u.pathname==='/api/state'){if(!R)return json(res,{error:'no room'},404);return json(res,R.store)}
  if(u.pathname==='/api/whoami'){if(!R)return json(res,{error:'no room'},404);return json(res,{host:u.searchParams.get('token')===R.token})}
  if(u.pathname==='/api/events'){
    if(!R)return json(res,{error:'no room'},404);
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive','x-accel-buffering':'no'});
    res.write(': hi\n\n');(live[code]=live[code]||new Set()).add(res);
    const k=setInterval(()=>res.write(': ping\n\n'),20000);
    req.on('close',()=>{clearInterval(k);live[code].delete(res)});return}
  if(req.method==='POST'&&(u.pathname==='/api/write'||u.pathname==='/api/msg')){
    let b;try{b=await body(req)}catch(e){return json(res,{error:'bad body'},400)}
    const c=String(b.room||'').toUpperCase(),r=rooms[c];if(!r)return json(res,{error:'no room'},404);
    r.last=Date.now();
    if(u.pathname==='/api/msg'){send(c,'room',{topic:String(b.topic||''),data:b.data===undefined?null:b.data,from:b.from||null});return json(res,{ok:true})}
    if(!PATH_OK.test(b.path||''))return json(res,{error:'bad path'},400);
    if(ADMIN.test(b.path)&&b.token!==r.token)return json(res,{error:'host only'},403);
    if(!(b.path in r.store)&&Object.keys(r.store).length>=MAX_DOCS)return json(res,{error:'full'},507);
    if(b.op==='delete')delete r.store[b.path];
    else if(b.op==='update')r.store[b.path]=Object.assign({},r.store[b.path]||{},b.data||{});
    else if(b.op==='set')r.store[b.path]=b.data||{};
    else return json(res,{error:'bad op'},400);
    save();send(c,'change',{path:b.path,data:r.store[b.path]===undefined?null:r.store[b.path]});return json(res,{ok:true})}
  let f=path.normalize(path.join(PUB,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname)));
  if(!f.startsWith(PUB))return json(res,{error:'no'},403);
  fs.readFile(f,(e,d)=>{if(e)return json(res,{error:'not found'},404);res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});res.end(d)})
}
const cert=path.join(__dirname,'cert.pem'),key=path.join(__dirname,'key.pem');
const tls=fs.existsSync(cert)&&fs.existsSync(key);
const srv=tls?https.createServer({cert:fs.readFileSync(cert),key:fs.readFileSync(key)},handler):http.createServer(handler);
srv.listen(PORT,'0.0.0.0',()=>{const p=tls?'https':'http',base=process.env.PUBLIC_URL?process.env.PUBLIC_URL.replace(/\/$/,''):p+'://localhost:'+PORT;
  console.log('\nAvalon Online is running: '+base+'/\n');
  console.log('Open it, press "Create a room", and share the 4-letter room code or invite link.');
  console.log('Whoever creates a room is its host.\n');
  if(!tls&&!process.env.PUBLIC_URL)console.log('Note: other devices need HTTPS for roles/voice/video to work. See README.md.\n')});
