// Avalon Online: tiny dependency-free server (Node 18+)
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),DATA=process.env.DATA_DIR||__dirname,DBF=path.join(DATA,'data.json'),TF=path.join(DATA,'host-token.txt');
let store={};try{store=JSON.parse(fs.readFileSync(DBF,'utf8'))}catch(e){}
let TOKEN=process.env.HOST_TOKEN||'';if(!TOKEN){try{TOKEN=fs.readFileSync(TF,'utf8').trim()}catch(e){TOKEN=crypto.randomBytes(8).toString('hex');try{fs.writeFileSync(TF,TOKEN)}catch(x){}}}
const clients=new Set();let st;
const save=()=>{clearTimeout(st);st=setTimeout(()=>fs.writeFile(DBF,JSON.stringify(store),()=>{}),300)};
const send=(ev,o)=>{const s='event: '+ev+'\ndata: '+JSON.stringify(o)+'\n\n';clients.forEach(r=>r.write(s))};
const PATH_OK=/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.:~@+-]+$/,ADMIN=/^(game|deals)\//;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function body(req){return new Promise((ok,no)=>{let b='';req.on('data',c=>{b+=c;if(b.length>1e6){no();req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(b||'{}'))}catch(e){no(e)}})})}
const json=(res,o,c)=>{res.writeHead(c||200,{'content-type':'application/json'});res.end(JSON.stringify(o))};
async function handler(req,res){
  const u=new URL(req.url,'http://x');
  if(u.pathname==='/healthz'){res.writeHead(200);return res.end('ok')}
  if(u.pathname==='/api/state')return json(res,store);
  if(u.pathname==='/api/whoami')return json(res,{host:u.searchParams.get('token')===TOKEN});
  if(u.pathname==='/api/events'){
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive','x-accel-buffering':'no'});
    res.write(': hi\n\n');clients.add(res);
    const k=setInterval(()=>res.write(': ping\n\n'),20000);
    req.on('close',()=>{clearInterval(k);clients.delete(res)});return}
  if(req.method==='POST'&&u.pathname==='/api/write'){
    let b;try{b=await body(req)}catch(e){return json(res,{error:'bad body'},400)}
    if(!PATH_OK.test(b.path||''))return json(res,{error:'bad path'},400);
    if(ADMIN.test(b.path)&&b.token!==TOKEN)return json(res,{error:'host only'},403);
    if(!(b.path in store)&&Object.keys(store).length>=2000)return json(res,{error:'full'},507);
    if(b.op==='delete')delete store[b.path];
    else if(b.op==='update')store[b.path]=Object.assign({},store[b.path]||{},b.data||{});
    else if(b.op==='set')store[b.path]=b.data||{};
    else return json(res,{error:'bad op'},400);
    save();send('change',{path:b.path,data:store[b.path]===undefined?null:store[b.path]});return json(res,{ok:true})}
  if(req.method==='POST'&&u.pathname==='/api/room'){
    let b;try{b=await body(req)}catch(e){return json(res,{error:'bad body'},400)}
    send('room',{topic:String(b.topic||''),data:b.data===undefined?null:b.data,from:b.from||null});return json(res,{ok:true})}
  let f=path.normalize(path.join(PUB,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname)));
  if(!f.startsWith(PUB))return json(res,{error:'no'},403);
  fs.readFile(f,(e,d)=>{if(e)return json(res,{error:'not found'},404);res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});res.end(d)})
}
const cert=path.join(__dirname,'cert.pem'),key=path.join(__dirname,'key.pem');
const tls=fs.existsSync(cert)&&fs.existsSync(key);
const srv=tls?https.createServer({cert:fs.readFileSync(cert),key:fs.readFileSync(key)},handler):http.createServer(handler);
srv.listen(PORT,'0.0.0.0',()=>{const p=tls?'https':'http',base=process.env.PUBLIC_URL?process.env.PUBLIC_URL.replace(/\/$/,''):null;
  console.log('\nAvalon Online is running.\n');
  console.log('HOST link (keep private):  '+(base||p+'://localhost:'+PORT)+'/?host='+TOKEN);
  console.log('PLAYER link (share this):  '+(base||p+'://<your-address>:'+PORT)+'/\n');
  if(!tls&&!base)console.log('Note: other devices need HTTPS for roles/voice/video to work. See README.md.\n')});
