// Gives the game the same window.claude API it used on claude.ai, backed by server.js
(function(){
  let uid=localStorage.getItem('av_uid');if(!uid){uid='u'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('av_uid',uid)}
  const q=new URLSearchParams(location.search);
  if(q.get('host'))localStorage.setItem('av_host',q.get('host'));
  const tok=localStorage.getItem('av_host')||'';
  let cache={},ls=[],rl={},opened=null,isHost=null;
  const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
  const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
  const fireAll=()=>ls.forEach(l=>l.fire());
  const fireFor=p=>ls.forEach(l=>{if(l.match(p))l.fire()});
  function init(){
    if(opened)return opened;
    opened=new Promise(res=>{
      const es=new EventSource('/api/events');
      es.addEventListener('change',e=>{const d=JSON.parse(e.data);if(d.data==null)delete cache[d.path];else cache[d.path]=d.data;fireFor(d.path)});
      es.addEventListener('room',e=>{const m=JSON.parse(e.data);(rl[m.topic]||[]).forEach(f=>f({topic:m.topic,data:m.data,isMe:m.from===uid}))});
      es.onopen=async()=>{try{cache=await (await fetch('/api/state')).json()}catch(x){}fireAll();res()};
    });
    return opened;
  }
  const snap=p=>({id:p.split('/').pop(),exists:p in cache,data:()=>clone(cache[p]),metadata:{fromCache:false,hasPendingWrites:false}});
  function write(op,path,data){
    if(op==='delete')delete cache[path];else if(op==='update')cache[path]=Object.assign({},cache[path]||{},clone(data));else cache[path]=clone(data);
    fireFor(path);
    return post('/api/write',{op,path,data,token:tok}).then(r=>{if(r&&r.error){fetch('/api/state').then(x=>x.json()).then(st=>{cache=st;fireAll()})}return r});
  }
  function docRef(path){return{
    id:path.split('/').pop(),path,
    get:async()=>{await init();return snap(path)},
    set:d=>write('set',path,d),update:d=>write('update',path,d),delete:()=>write('delete',path),
    onSnapshot(next){const l={match:p=>p===path,fire:()=>next(snap(path))};ls.push(l);init().then(l.fire);return()=>{ls=ls.filter(x=>x!==l)}}}}
  function colRef(name){return{
    doc:id=>docRef(name+'/'+id),
    onSnapshot(next){const l={match:p=>p.startsWith(name+'/')&&p.split('/').length===2,fire:()=>{const docs=Object.keys(cache).filter(l.match).map(snap);next({docs,size:docs.length,empty:!docs.length,metadata:{}})}};ls.push(l);init().then(l.fire);return()=>{ls=ls.filter(x=>x!==l)}}}}
  const db={collection:colRef,doc:docRef};
  const user={id:async()=>uid,canEdit:async()=>{if(isHost===null){try{isHost=(await (await fetch('/api/whoami?token='+encodeURIComponent(tok))).json()).host}catch(e){isHost=false}}return isHost},isOwner:async()=>user.canEdit()};
  const room={
    emit:(topic,data)=>post('/api/room',{topic,data,from:uid}),
    on(topic,fn){(rl[topic]=rl[topic]||[]).push(fn);init();return()=>{rl[topic]=(rl[topic]||[]).filter(f=>f!==fn)}}};
  window.claude={use:async n=>({db,user,room})[n]||null};
})();
