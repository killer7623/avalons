// Gives the game the same window.claude API it used on claude.ai, backed by server.js, with room codes.
(function(){
  let uid=localStorage.getItem('av_uid');if(!uid){uid='u'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('av_uid',uid)}
  let RC='',tok='',cache={},ls=[],rl={},opened=null,isHost=null,done;
  const chosen=new Promise(r=>done=r);
  const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
  const get=u=>fetch(u).then(r=>r.json());
  const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
  const ready=f=>document.body?f():document.addEventListener('DOMContentLoaded',f);
  const copy=t=>{try{navigator.clipboard.writeText(t)}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(x){}a.remove()}};
  const base=()=>location.origin+location.pathname;
  function leave(){location.href=location.pathname}
  function bar(){ready(()=>{
    const b=document.createElement('div');
    b.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));background:rgba(12,14,12,.92);color:#eee;font:600 13px system-ui,sans-serif';
    b.innerHTML='<span>Room <b style="font-size:18px;letter-spacing:3px;color:#ffd166">'+RC+'</b></span><button id="av-cp">Copy invite link</button><button id="av-ch" style="display:none">Copy host link</button><button id="av-lv">Leave room</button>';
    b.querySelectorAll('button').forEach(x=>x.style.cssText='padding:6px 10px;border-radius:8px;border:1px solid #555;background:#26262e;color:#eee;font:inherit;cursor:pointer');
    document.body.appendChild(b);document.body.style.paddingBottom='64px';
    const flash=(el,t)=>{const o=el.textContent;el.textContent=t;setTimeout(()=>el.textContent=o,1500)};
    b.querySelector('#av-cp').onclick=e=>{copy(base()+'?room='+RC);flash(e.target,'Copied!')};
    b.querySelector('#av-lv').onclick=leave;
    user.canEdit().then(h=>{if(h){const x=b.querySelector('#av-ch');x.style.display='';x.onclick=e=>{copy(base()+'?room='+RC+'&host='+tok);flash(e.target,'Copied!')}}});
  })}
  function enter(code,token){RC=code;tok=token||localStorage.getItem('av_tok_'+code)||'';localStorage.setItem('av_last',code);history.replaceState(null,'','?room='+code);bar();done()}
  function landing(msg){ready(()=>{
    const last=localStorage.getItem('av_last')||'',o=document.createElement('div');
    o.style.cssText='position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(10,14,10,.88);padding:16px;font-family:system-ui,sans-serif;color:#eee';
    o.innerHTML='<div style="background:#1c1b29;border:1px solid #3a3850;border-radius:16px;padding:22px;width:100%;max-width:340px;text-align:center"><h2 style="margin:0 0 4px">Avalon <span style="color:#ffd166">Online</span></h2><p style="color:#b9b7cc;margin:0 0 16px">Create a room, or join one with a code.</p><button id="av-mk" class="b" style="background:#ffd166;color:#111">Create a room</button><p style="color:#b9b7cc;margin:14px 0 8px">or enter a room code</p><input id="av-cd" maxlength="4" placeholder="ABCD" style="width:100%;padding:12px;border-radius:10px;border:1px solid #3a3850;background:#13121c;color:#fff;font:700 22px system-ui;text-align:center;letter-spacing:6px;text-transform:uppercase"><button id="av-jn" class="b" style="margin-top:10px">Join room</button>'+(last?'<button id="av-rj" class="b" style="margin-top:8px">Rejoin '+last+'</button>':'')+'<p id="av-er" style="color:#ff6b9a;min-height:20px;margin:10px 0 0">'+(msg||'')+'</p></div>';
    o.querySelectorAll('.b').forEach(x=>{x.style.cssText+='width:100%;padding:12px;border-radius:10px;border:1px solid #3a3850;background-color:'+(x.id==='av-mk'?'#ffd166':'#26262e')+';color:'+(x.id==='av-mk'?'#111':'#eee')+';font:700 15px system-ui;cursor:pointer'});
    document.body.appendChild(o);
    const er=t=>o.querySelector('#av-er').textContent=t;
    const join=async code=>{code=(code||'').toUpperCase().trim();if(code.length!==4)return er('Enter the 4-letter code.');const c=await get('/api/rooms/check?code='+code);if(!c.ok)return er('No room with that code.');o.remove();enter(code)};
    o.querySelector('#av-mk').onclick=async()=>{const r=await post('/api/rooms/create',{});if(r.error)return er(r.error);localStorage.setItem('av_tok_'+r.code,r.token);o.remove();enter(r.code,r.token)};
    o.querySelector('#av-jn').onclick=()=>join(o.querySelector('#av-cd').value);
    o.querySelector('#av-cd').onkeydown=e=>{if(e.key==='Enter')join(e.target.value)};
    if(last)o.querySelector('#av-rj').onclick=()=>join(last);
  })}
  (async function boot(){
    const q=new URLSearchParams(location.search),qc=(q.get('room')||'').toUpperCase(),qh=q.get('host');
    if(!qc)return landing('');
    try{const c=await get('/api/rooms/check?code='+qc);if(c.ok){if(qh)localStorage.setItem('av_tok_'+qc,qh);return enter(qc)}}catch(e){}
    landing('Room '+qc+' was not found.')})();
  const fireAll=()=>ls.forEach(l=>l.fire()),fireFor=p=>ls.forEach(l=>{if(l.match(p))l.fire()});
  function init(){
    if(opened)return opened;
    opened=new Promise(res=>{
      const es=new EventSource('/api/events?room='+RC);
      es.addEventListener('change',e=>{const d=JSON.parse(e.data);if(d.data==null)delete cache[d.path];else cache[d.path]=d.data;fireFor(d.path)});
      es.addEventListener('room',e=>{const m=JSON.parse(e.data);(rl[m.topic]||[]).forEach(f=>f({topic:m.topic,data:m.data,isMe:m.from===uid}))});
      es.onopen=async()=>{try{cache=await get('/api/state?room='+RC)}catch(x){}fireAll();res()};
      es.onerror=async()=>{try{const c=await get('/api/rooms/check?code='+RC);if(!c.ok){es.close();alert('This room has closed.');leave()}}catch(x){}};
    });
    return opened;
  }
  const snap=p=>({id:p.split('/').pop(),exists:p in cache,data:()=>clone(cache[p]),metadata:{fromCache:false,hasPendingWrites:false}});
  function write(op,path,data){
    if(op==='delete')delete cache[path];else if(op==='update')cache[path]=Object.assign({},cache[path]||{},clone(data));else cache[path]=clone(data);
    fireFor(path);
    return post('/api/write',{room:RC,op,path,data,token:tok}).then(r=>{if(r&&r.error){get('/api/state?room='+RC).then(st=>{cache=st;fireAll()})}return r});
  }
  function docRef(path){return{id:path.split('/').pop(),path,
    get:async()=>{await init();return snap(path)},
    set:d=>write('set',path,d),update:d=>write('update',path,d),delete:()=>write('delete',path),
    onSnapshot(next){const l={match:p=>p===path,fire:()=>next(snap(path))};ls.push(l);init().then(l.fire);return()=>{ls=ls.filter(x=>x!==l)}}}}
  function colRef(name){return{doc:id=>docRef(name+'/'+id),
    onSnapshot(next){const l={match:p=>p.startsWith(name+'/')&&p.split('/').length===2,fire:()=>{const docs=Object.keys(cache).filter(l.match).map(snap);next({docs,size:docs.length,empty:!docs.length,metadata:{}})}};ls.push(l);init().then(l.fire);return()=>{ls=ls.filter(x=>x!==l)}}}}
  const db={collection:colRef,doc:docRef};
  const user={id:async()=>uid,canEdit:async()=>{await chosen;if(isHost===null){try{isHost=(await get('/api/whoami?room='+RC+'&token='+encodeURIComponent(tok))).host}catch(e){isHost=false}}return isHost},isOwner:async()=>user.canEdit()};
  const roomApi={emit:(topic,data)=>post('/api/msg',{room:RC,topic,data,from:uid}),
    on(topic,fn){(rl[topic]=rl[topic]||[]).push(fn);init();return()=>{rl[topic]=(rl[topic]||[]).filter(f=>f!==fn)}}};
  window.claude={use:async n=>{await chosen;return ({db,user,room:roomApi})[n]||null}};
})();
