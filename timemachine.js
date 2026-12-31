/* ═══════════════════════════════════════════════════════════════
   ⏱ 타임머신 (timemachine.js)
   ───────────────────────────────────────────────────────────────
   저장을 하기 «직전»의 데이터를 자동으로 보관해 두었다가,
   실수했을 때 그 시점으로 되돌릴 수 있게 해 주는 공용 장치.

   · 우측 패널(RightPanel): 화면 오른쪽에 열고 닫는 서랍.
     앞으로 다른 기능도 RightPanel.register()로 칸을 추가할 수 있다.
   · 스냅샷 엔진(TM): 문서 하나(snapDoc) 또는 컬렉션 묶음(snapBundle)을
     snapshots 컬렉션에 보관하고, 문서당 최근 15개만 남긴다.
   · 되돌리기: 되돌리기 직전 상태도 자동 보관되므로 «되돌리기 자체도 되돌릴 수» 있다.

   각 페이지 연결 방법:
     TM.init({ page, pageLabel, F:{doc,getDoc,setDoc,addDoc,deleteDoc,
               getDocs,collection,Timestamp}, db, me:()=>({uid,name}),
               canRestore:()=>bool, targets:[…], onRestored:async()=>{} });
     저장 함수 안에서:  await TM.snapDoc('컬렉션','문서ID','라벨');
                       await TM.snapBundle('컬렉션',{scope…},'라벨');
   ═══════════════════════════════════════════════════════════════ */
(function(){
'use strict';
const KEEP = 15;   // 대상(key)마다 보관할 스냅샷 수
const say = (msg, type)=>{ try{ if(typeof window.toast==='function') window.toast(msg, type); else console.log('[TM]', msg); }catch(e){} };

/* ───────────────────────── 우측 패널 ───────────────────────── */
const RightPanel = {
  _secs: [],
  _open: false,
  register(sec){            // {id, title, render(el)}
    const i = this._secs.findIndex(s=>s.id===sec.id);
    if(i>=0) this._secs[i]=sec; else this._secs.push(sec);
    this._ensureDom();
  },
  _ensureDom(){
    if(this._btn || document.getElementById('rp-handle')){ this._dock(); return; }
    const css = document.createElement('style');
    css.textContent = `
      #rp-handle{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:800;
        writing-mode:vertical-rl;background:var(--gd,#14392b);color:#fff;border:none;cursor:pointer;
        padding:14px 7px;border-radius:10px 0 0 10px;font-family:inherit;font-size:12.5px;font-weight:800;
        letter-spacing:.12em;box-shadow:-2px 2px 10px rgba(0,0,0,.18);opacity:.92}
      #rp-handle:hover{opacity:1}
      #rp-wrap{position:fixed;inset:0;z-index:900;display:none}
      #rp-wrap.open{display:block}
      #rp-bk{position:absolute;inset:0;background:rgba(10,20,15,.35)}
      #rp-panel{position:absolute;right:0;top:0;bottom:0;width:min(400px,94vw);
        background:var(--wh,#fff);box-shadow:-8px 0 28px rgba(0,0,0,.18);
        display:flex;flex-direction:column;transform:translateX(100%);transition:transform .22s ease}
      #rp-wrap.open #rp-panel{transform:translateX(0)}
      #rp-head{display:flex;align-items:center;gap:8px;padding:14px 16px;
        border-bottom:1px solid var(--ivd,#e5e1d8);flex:none}
      #rp-head b{font-size:15px;color:var(--gd,#14392b)}
      #rp-close{margin-left:auto;border:none;background:var(--iv,#f4f1ea);border-radius:8px;
        width:30px;height:30px;cursor:pointer;font-size:14px;color:var(--ts,#555);font-family:inherit}
      #rp-body{flex:1;overflow-y:auto;padding:14px 16px 24px}
      .rp-sec{margin-bottom:20px}
      .rp-sec-t{font-size:13px;font-weight:800;color:var(--gd,#14392b);margin-bottom:8px;
        padding-bottom:5px;border-bottom:2px solid var(--gp,#e8efe9)}
      .tm-grp{margin-bottom:14px}
      .tm-grp-t{font-size:12.5px;font-weight:800;color:var(--gm,#2c6e54);margin-bottom:5px}
      .tm-item{display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--ivd,#e5e1d8);
        border-radius:9px;margin-bottom:5px;background:var(--wh,#fff)}
      .tm-item .tm-i-b{flex:1;min-width:0}
      .tm-item .tm-lb{font-size:12.5px;font-weight:700;color:var(--gd,#14392b);
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .tm-item .tm-mt{font-size:10.5px;color:var(--tl,#999)}
      .tm-btn{flex:none;font-family:inherit;font-size:11px;font-weight:800;padding:6px 10px;
        border:1.5px solid var(--gm,#2c6e54);border-radius:7px;background:var(--wh,#fff);
        color:var(--gm,#2c6e54);cursor:pointer;white-space:nowrap}
      .tm-btn:hover{background:var(--gm,#2c6e54);color:#fff}
      .tm-item.v2{align-items:flex-start}.tm-item.v2 .tm-lb{white-space:normal}.tm-item .tm-mt b{color:var(--gm,#2c6e54)}
      .tm-acts{display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex:none}
      .tm-btn.p{background:var(--gd,#14392b);border-color:var(--gd,#14392b);color:#fff;min-height:34px}.tm-btn.p:hover{opacity:.9}.tm-btn:disabled{opacity:.45;cursor:default}
      .tm-bad{color:var(--danger,#c0392b)}
      .tm-all{border:none;background:none;font-family:inherit;font-size:11px;color:var(--ts,#666);text-decoration:underline;cursor:pointer;padding:5px 2px;min-height:28px}
      .tm-bin{border:2px solid #C98A6E;border-radius:12px;overflow:hidden;margin-bottom:16px}
      .tm-bin-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:9px 12px;background:#FFF8F4;color:#9A3412;font-size:13.5px}.tm-bin-h span{font-size:11px;color:var(--ts,#666)}
      .tm-bin-i{display:flex;align-items:center;gap:8px;padding:8px 12px;border-top:1px solid #F1D9CC}.tm-bin-i .tm-i-b{flex:1;min-width:0}
      .tm-bin-i .tm-lb{font-size:13px;font-weight:800;color:var(--gd,#14392b)}.tm-bin-i .tm-lb i{font-style:normal;font-size:10.5px;font-weight:800;background:#EEF0EE;color:#44524C;border-radius:999px;padding:1px 7px;margin-right:6px}
      .tm-bin-i .tm-mt{font-size:11px;color:var(--ts,#666);white-space:normal}.tm-bin-i .tm-btn{min-height:34px}
      #tm-pick{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:14px}
      #tm-pick .tmp-bk{position:absolute;inset:0;background:rgba(10,20,15,.45)}
      #tm-pick .tmp-box{position:relative;width:min(760px,100%);max-height:92vh;background:var(--wh,#fff);border-radius:16px;box-shadow:0 16px 40px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden}
      #tm-pick .tmp-h{display:flex;align-items:flex-start;gap:10px;padding:14px 18px;border-bottom:1px solid var(--ivd,#e5e1d8)}#tm-pick .tmp-h>div{flex:1;min-width:0}
      #tm-pick .tmp-h b{display:block;font-size:16px;color:var(--gd,#14392b)}#tm-pick .tmp-h small{font-size:12px;color:var(--ts,#666)}
      #tm-pick .tmp-x{border:none;background:var(--iv,#f4f1ea);border-radius:999px;width:34px;height:34px;cursor:pointer;font-family:inherit;color:var(--ts,#555)}
      #tm-pick .tmp-b{padding:12px 18px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:8px}
      #tm-pick .tmp-t{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:800;color:var(--gd,#14392b);margin-top:4px}#tm-pick .tmp-t.bad{color:#9A3412}
      #tm-pick .tmp-t small{font-weight:500;font-size:11.5px;color:var(--ts,#666)}#tm-pick .tmp-t .tm-btn{margin-left:auto}
      #tm-pick .tmp-i{display:grid;grid-template-columns:22px minmax(0,1fr);gap:10px;align-items:start;border:1px solid var(--ivd,#e5e1d8);border-radius:11px;padding:9px 11px;cursor:pointer}
      #tm-pick .tmp-i.on{border:1.5px solid var(--gm,#2c6e54);background:#F4FBF8}#tm-pick .tmp-i input{width:18px;height:18px;accent-color:#2c6e54;margin-top:1px}
      #tm-pick .nm{font-size:13.5px;font-weight:800;color:var(--gd,#14392b)}#tm-pick .nm small{font-weight:500;font-size:11.5px;color:var(--ts,#666)}
      #tm-pick .ds{font-size:12px;color:var(--ts,#666);margin-top:2px}
      #tm-pick .df{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;margin-top:4px}#tm-pick .df .f{color:var(--ts,#666);min-width:70px}
      #tm-pick .df .b{background:var(--gp,#e8efe9);color:var(--gm,#2c6e54);font-weight:800;border-radius:999px;padding:1px 8px}#tm-pick .df .a{background:#EEF0EE;color:#44524C;border-radius:999px;padding:1px 8px}#tm-pick .df .ar{color:var(--ts,#666)}
      #tm-pick .tmp-n{background:var(--iv,#f4f1ea);border-radius:10px;padding:9px 11px;font-size:12px;color:var(--ts,#555);margin-top:4px}
      #tm-pick .tmp-f{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:11px 18px;border-top:1px solid var(--ivd,#e5e1d8)}#tm-pick .tmp-f span{flex:1;min-width:140px;font-size:12px;color:var(--ts,#666)}
      #tm-pick .tmp-f .tm-btn{min-height:40px;padding:8px 14px;font-size:12.5px}
      .tm-empty{font-size:12px;color:var(--tl,#999);padding:4px 2px}
      .tm-note{font-size:11px;color:var(--tl,#999);line-height:1.6;margin-top:2px}
      @media (max-width:600px){ #rp-handle{padding:11px 6px;font-size:11.5px} }
      /* 🧭 v318 위 막대가 있는 화면에서는 떠 있는 꼬리표 대신 위 막대 오른쪽의 아이콘으로 (글 · 단추를 가리지 않게) */
      #rp-handle.rp-dock{position:static;transform:none;writing-mode:horizontal-tb;width:34px;height:34px;min-width:34px;padding:0;margin:0;border-radius:9px;
        background:transparent;color:var(--ink-2,#4D5852);box-shadow:none;opacity:1;letter-spacing:0;display:inline-flex;align-items:center;justify-content:center;flex:none;top:auto;bottom:auto}
      #rp-handle.rp-dock:hover{background:var(--sb-mint-2,#E4F1EA);color:var(--sb-green,#00704A)}
      #rp-handle.rp-dock:focus-visible{outline:2px solid var(--sb-green,#00704A);outline-offset:1px}
      #rp-handle.rp-dock .material-symbols-rounded{font-size:21px}
      html[data-theme="dark"] #rp-handle.rp-dock{color:#C8D3CE}
      html[data-theme="dark"] #rp-handle.rp-dock:hover{background:#20352C;color:#7FD9B0}
      @media print{ #rp-handle{display:none !important} }
      /* 📱 v180 패드 · 폰 · 좁은 창 — 글자 없이 ⏱ 만 (오른쪽 끝 칸 · 달력 토요일 칸을 가리지 않게) */
      @media (max-width:1100px), (pointer:coarse){ #rp-handle{padding:9px 4px;font-size:13px;letter-spacing:0;opacity:.78;top:auto;bottom:calc(140px + env(safe-area-inset-bottom));transform:none} #rp-handle .lb{display:none} }
    `;
    document.head.appendChild(css);
    const btn = document.createElement('button');
    btn.id = 'rp-handle'; btn.type='button';
    btn.innerHTML = '⏱<span class="lb"> 타임머신</span>'; btn.title = '타임머신 — 저장 직전 모습으로 되돌리기'; btn.setAttribute('aria-label', '타임머신');
    btn.onclick = ()=>this.open();
    document.body.appendChild(btn);
    this._btn = btn; this._btnHtml = btn.innerHTML;
    this._dock();
    if(!this._dockT) this._dockT = setInterval(()=>this._dock(), 1200);   // 위 막대가 늦게 생기거나 다시 그려져도 제자리로
    const wrap = document.createElement('div');
    wrap.id = 'rp-wrap';
    wrap.innerHTML = `
      <div id="rp-bk"></div>
      <div id="rp-panel">
        <div id="rp-head"><span style="font-size:17px">⏱</span><b>타임머신</b>
          <button id="rp-close" title="닫기">✕</button></div>
        <div id="rp-body"></div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector('#rp-bk').onclick = ()=>this.close();
    wrap.querySelector('#rp-close').onclick = ()=>this.close();
  },
  /* 🧭 v318 위 막대(#tb .tb-right)가 있으면 그 안의 아이콘으로, 없으면(공유 화면 등) 예전처럼 화면 오른쪽 꼬리표로 */
  _dock(){
    const b = this._btn; if(!b) return;
    const r = document.querySelector('#tb .tb-right');
    if(r && r.getClientRects().length){
      if(b.parentNode !== r){ r.insertBefore(b, r.querySelector('a.tb-ic') || null); }
      if(!b.classList.contains('rp-dock')){ b.classList.add('rp-dock'); b.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">history</span>'; }
    }else if(b.parentNode !== document.body || b.classList.contains('rp-dock')){
      b.classList.remove('rp-dock'); b.innerHTML = this._btnHtml; document.body.appendChild(b);
    }
  },
  open(){
    this._ensureDom();
    const body = document.getElementById('rp-body');
    body.innerHTML = '';
    this._secs.forEach(s=>{
      const el = document.createElement('div');
      el.className = 'rp-sec';
      el.innerHTML = `<div class="rp-sec-t">${s.title}</div><div class="rp-sec-b"></div>`;
      body.appendChild(el);
      try { s.render(el.querySelector('.rp-sec-b')); } catch(e){ console.error(e); }
    });
    document.getElementById('rp-wrap').classList.add('open');
    this._open = true;
  },
  close(){
    document.getElementById('rp-wrap')?.classList.remove('open');
    this._open = false;
  },
  refresh(){ if(this._open) this.open(); }
};
window.RightPanel = RightPanel;

/* ───────────────────────── 스냅샷 엔진 ───────────────────────── */
const TM = {
  _cfg: null,

  init(cfg){
    this._cfg = cfg;
    RightPanel.register({
      id: 'tm',
      title: `⏱ 되돌리기 — ${cfg.pageLabel||cfg.page}`,
      render: (el)=>this._renderSection(el)
    });
  },

  _me(){ const m = this._cfg?.me?.(); return {byUid: m?.uid||'', byName: m?.name||''}; },
  _key(col, docIdOrScope){
    return typeof docIdOrScope === 'string'
      ? col + '/' + docIdOrScope
      : col + '|' + JSON.stringify(docIdOrScope||{});
  },

  /* 문서 하나 — 저장 «직전»에 부른다. DB에서 지금 상태를 읽어 보관한다.
     opt.minGapSec: 자동 저장처럼 잦은 저장은 이 간격 안에서는 한 번만 보관 */
  async snapDoc(col, docId, label, opt){
    const c = this._cfg; if(!c) return;
    const F = c.F;
    try {
      if(opt && opt.minGapSec){
        const prev = await this.list(this._key(col, docId));
        if(prev[0] && (Date.now()/1000 - (prev[0].at?.seconds||0)) < opt.minGapSec) return;
      }
      const g = await F.getDoc(F.doc(c.db, col, docId));
      if(!g.exists()) return;   // 처음 만드는 문서면 보관할 이전이 없다
      await this._store({
        key: this._key(col, docId), col, docId, label: label||'변경 전',
        data: JSON.stringify(g.data())
      });
    } catch(e){ /* 보관 실패가 저장을 막으면 안 된다 */ }
  },

  /* 컬렉션 묶음 — scope(필드 일치 조건)에 맞는 문서 전체를 통째로 보관.
     scope 예: {year:2026, org__in:['daniel']} · 빈 {}면 컬렉션 전체 */
  /* 이미 화면에 있는 자료로 보관 — 서버를 다시 읽지 않아 저장이 즉시 끝난다 */
  async snapData(col, scope, label, docs){
    const c = this._cfg; if(!c) return;
    try {
      await this._store({
        key: this._key(col, scope), col, bundle: true,
        scope: JSON.stringify(scope||{}), label: label||'변경 전',
        data: JSON.stringify(docs||[])
      });
    } catch(e){}
  },

  async snapBundle(col, scope, label){
    const c = this._cfg; if(!c) return;
    const F = c.F;
    try {
      // 등호 조건은 서버에서 거른다 — 컬렉션이 커져도 저장이 느려지지 않는다
      let src = F.collection(c.db, col);
      if(F.query && F.where && scope){
        const eqs = Object.keys(scope).filter(k => !k.endsWith('__in'));
        if(eqs.length) src = F.query(src, ...eqs.map(k => F.where(k, '==', scope[k])));
      }
      const snap = await F.getDocs(src);
      const docs = [];
      snap.forEach(d=>{
        const v = d.data();
        if(this._inScope(v, scope)) docs.push({id:d.id, ...v});
      });
      await this._store({
        key: this._key(col, scope), col, bundle: true,
        scope: JSON.stringify(scope||{}), label: label||'변경 전',
        data: JSON.stringify(docs)
      });
    } catch(e){}
  },

  _inScope(v, scope){
    for(const k of Object.keys(scope||{})){
      if(k.endsWith('__in')){
        const f = k.slice(0,-4);
        if(!(scope[k]||[]).includes(v[f])) return false;
      } else if(v[k] !== scope[k]) return false;
    }
    return true;
  },

  /* ── v224 보관함 읽기 — 그 묶음(key)만 (예전에는 저장할 때마다 보관함 전체를 읽었음) ── */
  async _byKey(field, val){
    const c = this._cfg; const F = c.F; const out = [];
    let src = F.collection(c.db, 'snapshots');
    if(F.query && F.where) src = F.query(src, F.where(field, '==', val));
    const all = await F.getDocs(src);
    all.forEach(d=>{ const v = d.data(); if(v[field] === val) out.push({id:d.id, ...v}); });
    return out;
  },
  _bytes(s){ try{ return new TextEncoder().encode(s).length; }catch(e){ return String(s).length * 3; } },

  async _store(rec){
    const c = this._cfg; const F = c.F;
    const base = { ...rec, page: c.page, pageLabel: c.pageLabel||c.page, at: F.Timestamp.now(), ...this._me() };
    // 문서 하나는 1MB 까지 — 큰 묶음은 여러 조각으로 나눠 보관 (예전에는 넘치면 소리 없이 보관이 안 됐음)
    const LIMIT = 800000;
    if(rec.bundle && this._bytes(rec.data) > LIMIT){
      const docs = JSON.parse(rec.data); const parts = [[]]; let size = 2;
      for(const d of docs){ const b = this._bytes(JSON.stringify(d)) + 1;
        if(size + b > LIMIT && parts[parts.length-1].length){ parts.push([]); size = 2; }
        parts[parts.length-1].push(d); size += b; }
      const gid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      // 조각을 먼저, 머리(목록에 보이는 것)를 마지막에 — 도중에 끊겨도 «쓸 수 없는 보관본»이 목록에 남지 않게
      for(let i=1;i<parts.length;i++) await F.addDoc(F.collection(c.db,'snapshots'), { key: rec.key + '#part', gid, part: i, col: rec.col, page: c.page, at: base.at, data: JSON.stringify(parts[i]) });
      await F.addDoc(F.collection(c.db,'snapshots'), { ...base, data: JSON.stringify(parts[0]), gid, parts: parts.length, n: docs.length });
    } else {
      await F.addDoc(F.collection(c.db,'snapshots'), base);
    }
    if(rec.trash) return;                       // 지운 것은 15개 제한 없이 계속 보관
    // 오래된 것 정리 (대상마다 최근 KEEP개)
    try {
      const mine = (await this._byKey('key', rec.key)).map(v=>({id:v.id, at:v.at?.seconds||0, gid:v.gid||''}));
      mine.sort((a,b)=>b.at-a.at);
      const old = mine.slice(KEEP); const gids = new Set(old.map(o=>o.gid).filter(Boolean));
      for(const o of old) await F.deleteDoc(F.doc(c.db,'snapshots',o.id));
      if(gids.size){ const ps = await this._byKey('key', rec.key + '#part'); for(const p of ps) if(gids.has(p.gid)) await F.deleteDoc(F.doc(c.db,'snapshots',p.id)); }
    } catch(e){}
  },

  async list(key){
    const out = await this._byKey('key', key);
    out.sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0));
    return out;
  },

  /* 보관된 묶음의 문서들 (조각으로 나뉜 것은 이어 붙임) */
  async _docsOf(s, cache){
    let docs = JSON.parse(s.data||'[]');
    if(s.parts > 1 && s.gid){
      const pk = s.key + '#part';
      const all = (cache && cache[pk]) || await this._byKey('key', pk); if(cache) cache[pk] = all;
      const ps = all.filter(p=>p.gid===s.gid).sort((a,b)=>a.part-b.part);
      if(ps.length !== s.parts - 1) throw new Error('보관본의 일부를 찾을 수 없어요.');
      for(const p of ps) docs = docs.concat(JSON.parse(p.data||'[]'));
    }
    return docs;
  },
  /* 보관할 때 글자로 바뀐 시각({seconds,nanoseconds})을 다시 시각으로 */
  _revive(v){
    const T = this._cfg.F.Timestamp;
    if(Array.isArray(v)) return v.map(x=>this._revive(x));
    if(v && typeof v === 'object'){
      const k = Object.keys(v);
      if((k.length === 2 || (k.length === 3 && typeof v.type === 'string')) && typeof v.seconds === 'number' && typeof v.nanoseconds === 'number' && T){ try{ return new T(v.seconds, v.nanoseconds); }catch(e){} }
      const o = {}; k.forEach(x=>{ o[x] = this._revive(v[x]); }); return o;
    }
    return v;
  },
  /* 같은 보관함이 targets 와 trash 에 함께 있으면 칸마다 정한 쪽을 씀 (예: 학사일정 — 묶음 target 에는 name/sub 가 없고 trash 에 있음) */
  _target(col){ const all = (this._cfg.targets||[]).concat(this._cfg.trash||[]).filter(t=>t.col===col); if(!all.length) return {};
    const out = {}; for(const k of ['name','sub','warn','fields','fmt','ignore','label','ok','scope','docId']){ const h = all.find(t=>t[k] != null); if(h) out[k] = h[k]; } out.col = col; return out; },
  _nameOf(col, d){ const t = this._target(col); try{ if(t.name) return String(t.name(d)||''); }catch(e){} return String(d.name || d.title || d.label || d.id || ''); },
  _subOf(col, d){ const t = this._target(col); try{ if(t.sub) return String(t.sub(d)||''); }catch(e){} return ''; },
  async _current(col, scope){
    const c = this._cfg; const F = c.F;
    let src = F.collection(c.db, col);
    if(F.query && F.where && scope){
      const eqs = Object.keys(scope).filter(k => !k.endsWith('__in'));
      if(eqs.length) src = F.query(src, ...eqs.map(k => F.where(k, '==', scope[k])));
    }
    const snap = await F.getDocs(src); const out = [];
    snap.forEach(d=>{ const v = d.data(); if(this._inScope(v, scope)) out.push(JSON.parse(JSON.stringify({id:d.id, ...v}))); });
    return out;
  },
  _same(a, b){ return JSON.stringify(this._norm(a)) === JSON.stringify(this._norm(b)); },
  _norm(v){ if(Array.isArray(v)) return v.map(x=>this._norm(x)); if(v && typeof v === 'object'){ const o = {}; Object.keys(v).sort().forEach(k=>{ if(v[k] !== undefined) o[k] = this._norm(v[k]); }); return o; } return v; },
  _show(col, k, v, d){
    const t = this._target(col);
    try{ if(t.fmt){ const r = t.fmt(k, v, d); if(r != null) return String(r); } }catch(e){}
    if(v == null || v === '') return '(없음)';
    if(Array.isArray(v)) return v.length ? `${v.length}개` : '(없음)';
    if(typeof v === 'object') return v.seconds ? new Date(v.seconds*1000).toLocaleDateString('ko-KR') : '(내용 있음)';
    if(typeof v === 'boolean') return v ? '예' : '아니오';
    const s = String(v); return s.length > 40 ? s.slice(0, 40) + '…' : s;
  },
  /* 그때(보관본)와 지금을 견줌 — 지워진 것 · 바뀐 것(어느 칸이) · 그 뒤 새로 생긴 것 */
  _diff(col, saved, cur){
    const t = this._target(col); const ig = new Set(['id'].concat(t.ignore || ['updatedAt', 'history']));
    const C = new Map(cur.map(d=>[d.id, d])); const S = new Set(saved.map(d=>d.id));
    const gone = [], changed = [];
    for(const d of saved){
      const now = C.get(d.id);
      if(!now){ gone.push(d); continue; }
      const keys = [...new Set(Object.keys(d).concat(Object.keys(now)))].filter(k=>!ig.has(k) && !this._same(d[k], now[k]));
      if(keys.length) changed.push({ then: d, now, keys });
    }
    return { gone, changed, added: cur.filter(d=>!S.has(d.id)) };
  },

  /* 🗑 지운 것 — 지우기 «직전»에 부른다. 대상마다 최근 15개 제한과 따로, 되살릴 때까지 계속 보관 */
  async trashDoc(col, docId, info){
    const c = this._cfg; if(!c) return false;
    const F = c.F;
    try {
      const g = await F.getDoc(F.doc(c.db, col, docId));
      if(!g.exists()) return 'gone';                 // 이미 없음(다른 분이 먼저 지움) — 보관할 것이 없으니 지우기는 그대로 진행
      const d = { id: docId, ...g.data() };
      /* v226 함께 지우는 문서(예: 행사에 딸린 쉬는 날)도 같은 보관본에 — 되살릴 때 함께 돌아옴 */
      const extra = [];
      for(const w of ((info && info.with) || [])){
        if(!w || !w.col || !w.id) continue;
        try{ const x = await F.getDoc(F.doc(c.db, w.col, w.id)); if(x.exists()) extra.push({ col: w.col, id: w.id, data: x.data() }); }
        catch(e){ throw new Error('함께 지울 것을 읽지 못했어요'); }
      }
      const rec = { key: 'trash|' + col + '|' + docId, col, docId, trash: true, label: (info && info.label) || '지움',
        name: String((info && info.name) || this._nameOf(col, d)).slice(0, 80), sub: String((info && info.sub) || this._subOf(col, d)).slice(0, 120),
        org: d.org || '', data: JSON.stringify(g.data()) };
      if(extra.length){ rec.extra = JSON.stringify(extra); rec.nExtra = extra.length; }
      if(this._bytes(JSON.stringify(rec)) > 900000) throw new Error('너무 커서 보관하지 못했어요');
      await this._store(rec);
      return true;
    } catch(e){ console.warn('[TM] 지운 것 보관 실패', e); return false; }
  },
  async trashList(){
    const c = this._cfg; const F = c.F;
    const T = c.trash || [];
    // «통째로» 되돌리며 지운 것은 «지운 것» 설정이 없는 화면에서도 그 화면 서랍에 보이게
    const auto = (c.targets||[]).filter(t=>t.scope && !T.some(x=>x.col===t.col));
    if(!T.length && !auto.length) return [];
    const rows = (await this._byKey('trash', true)).filter(r=>T.some(x=>x.col===r.col) || (r.page === c.page && auto.some(x=>x.col===r.col)));
    rows.sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0));
    const seen = new Set(), cand = [];
    for(const r of rows){
      const k = r.col + '/' + r.docId; if(seen.has(k)) continue; seen.add(k);
      const t = T.find(x=>x.col===r.col) || auto.find(x=>x.col===r.col); let d = {};
      try{ d = JSON.parse(r.data||'{}'); }catch(e){}
      try{ if(t.ok && T.includes(t) && !t.ok(d)) continue; }catch(e){ continue; }
      cand.push({ ...r, kind: T.includes(t) ? (t.label || r.col) : '지움' });
      if(cand.length >= 80) break;
    }
    // 이미 되살렸거나 다시 만든 것은 빼기 — 한꺼번에 확인
    const live = await Promise.all(cand.map(r=>F.getDoc(F.doc(c.db, r.col, r.docId)).then(g=>g.exists()).catch(()=>false)));
    return cand.filter((r,i)=>!live[i]);
  },
  async trashRestore(snapId){
    const c = this._cfg; const F = c.F;
    const g = await F.getDoc(F.doc(c.db,'snapshots',snapId));
    if(!g.exists()) throw new Error('보관본을 찾을 수 없습니다.');
    const s = g.data();
    const cur = await F.getDoc(F.doc(c.db, s.col, s.docId));
    if(cur.exists()) throw new Error('이미 있어요 — 되살릴 필요가 없어요.');
    try{ window.dropLists && window.dropLists(s.col); }catch(e){}
    /* 딸린 문서 먼저 (지금 없는 것만 · 이미 있는 것은 건드리지 않음) → 본 문서 */
    let ex = []; try{ ex = JSON.parse(s.extra || '[]'); }catch(e){ ex = []; }
    let back = 0, skip = 0;
    try{
      for(const x of ex){
        const g2 = await F.getDoc(F.doc(c.db, x.col, x.id));
        if(g2.exists()){ skip++; continue; }
        await F.setDoc(F.doc(c.db, x.col, x.id), this._revive(x.data || {})); back++;
        try{ window.dropLists && window.dropLists(x.col); }catch(e){}
      }
      await F.setDoc(F.doc(c.db, s.col, s.docId), this._revive(JSON.parse(s.data||'{}')));
    }catch(e){
      /* 딸린 것만 일부 돌아오고 멈춤 — 그대로 다시 «되살리기»를 누르면 이미 있는 것은 건너뛰고 이어서 됨 */
      throw new Error(back ? `함께 지운 것 ${back}개까지만 되살리고 멈췄어요 — 다시 «되살리기»를 누르면 이어서 돼요 (${e.message||''})` : (e.message || '되살리지 못했어요'));
    }
    try{ await F.deleteDoc(F.doc(c.db,'snapshots',snapId)); }catch(e){}
    try{ window.dropLists && window.dropLists(s.col); }catch(e){}
    return { col: s.col, id: s.docId, name: s.name || '', prev: [], extra: back, extraSkip: skip, extraCols: [...new Set(ex.map(x=>x.col))] };
  },

  /* 되돌리기(통째로) — 실행 전에 지금 상태를 «되돌리기 직전» 라벨로 한 번 더 보관한다.
     v224: 그 뒤에 새로 생긴 문서는 지우기 전에 «지운 것»으로 보관 · 시각 칸을 시각으로 되살림 */
  async restore(snapId){
    const c = this._cfg; const F = c.F;
    const g = await F.getDoc(F.doc(c.db,'snapshots',snapId));
    if(!g.exists()) throw new Error('스냅샷을 찾을 수 없습니다.');
    const s = { id: snapId, ...g.data() };
    try{ window.dropLists && window.dropLists(s.col); }catch(e){}   // 📉 v137 — 되돌리는 명단을 다른 화면이 기억해 둔 것 버리기 (끝난 뒤에도 한 번 더)
    try{
    if(s.bundle){
      const scope = JSON.parse(s.scope||'{}');
      const saved = await this._docsOf(s);
      const cur = await this._current(s.col, scope);
      // 지금 모습을 먼저 보관 — 보관이 안 되면 아무것도 건드리지 않는다
      await this._keepNow(s.col, scope, '되돌리기 직전 자동 보관', cur);
      const D = this._diff(s.col, saved, cur);
      // ① 지워진 것 · 바뀐 것만 그때 모습으로 (같은 것은 다시 쓰지 않음)
      const todo = D.gone.concat(D.changed.map(x=>x.then)); let k = 0;
      try{
        for(const d of todo){ const {id, ...rest} = d; await F.setDoc(F.doc(c.db, s.col, id), this._revive(rest)); k++; }
      }catch(e){ throw this._part(e, k, todo.length); }
      // ② 범위 안에서 그 뒤에 새로 생긴 문서는 «지운 것»으로 보관한 뒤 지운다 — 보관이 안 된 것은 지우지 않는다
      let removed = 0; const kept = [];
      for(const d of D.added){
        if(!(await this.trashDoc(s.col, d.id, { label: '통째로 되돌리며 지움' }))){ kept.push(d.id); continue; }
        try{ await F.deleteDoc(F.doc(c.db, s.col, d.id)); removed++; }catch(e){ kept.push(d.id); }
      }
      return {bundle:true, col:s.col, restored:todo.length, removed, kept:kept.length, ids: todo.map(d=>d.id).concat(D.added.map(d=>d.id)),
        prev: D.changed.map(x=>x.now).concat(D.added)};
    } else {
      await this.snapDoc(s.col, s.docId, '되돌리기 직전 자동 보관');
      await F.setDoc(F.doc(c.db, s.col, s.docId), this._revive(JSON.parse(s.data||'{}')));
      return {bundle:false, col:s.col, ids:[s.docId], prev:[]};
    }
    } finally { try{ window.dropLists && window.dropLists(s.col); }catch(e){} }
  },
  /* 지금 모습 보관 — 되돌리기 전용. 실패하면 던진다 (평소 저장용 snapBundle 은 저장을 막지 않으려고 삼킴) */
  async _keepNow(col, scope, label, cur){
    try{
      await this._store({ key: this._key(col, scope), col, bundle: true, scope: JSON.stringify(scope||{}), label, data: JSON.stringify(cur) });
    }catch(e){ throw new Error('지금 모습을 보관하지 못해 되돌리지 않았어요 — 아무것도 바뀌지 않았습니다. 잠시 뒤 다시 해 주세요.'); }
  },
  _part(e, k, n){ return new Error(k ? `${n}개 중 ${k}개만 되돌리고 멈췄어요 — 서랍 맨 위 «되돌리기 직전» 보관본으로 원래대로 돌릴 수 있어요. (${e.message||''})` : (e.message || '되돌리지 못했어요 — 아무것도 바뀌지 않았습니다.')); },
  /* 고른 것만 되돌리기 — ids 의 문서만 그때 모습으로 (지워진 것은 다시 넣음). 나머지는 건드리지 않음 */
  async restorePick(snapId, ids){
    const c = this._cfg; const F = c.F;
    const g = await F.getDoc(F.doc(c.db,'snapshots',snapId));
    if(!g.exists()) throw new Error('스냅샷을 찾을 수 없습니다.');
    const s = { id: snapId, ...g.data() }; if(!s.bundle) throw new Error('묶음 보관본이 아니에요.');
    const scope = JSON.parse(s.scope||'{}'); const pick = new Set(ids);
    const saved = (await this._docsOf(s)).filter(d=>pick.has(d.id));
    if(!saved.length) return { n: 0, ids: [], prev: [] };
    try{ window.dropLists && window.dropLists(s.col); }catch(e){}
    try{
      const cur = await this._current(s.col, scope);
      await this._keepNow(s.col, scope, `고른 ${saved.length}개 되돌리기 직전`, cur);
      let k = 0;
      try{ for(const d of saved){ const {id, ...rest} = d; await F.setDoc(F.doc(c.db, s.col, id), this._revive(rest)); k++; } }
      catch(e){ throw this._part(e, k, saved.length); }
      return { n: saved.length, ids: saved.map(d=>d.id), prev: cur.filter(d=>pick.has(d.id)) };
    } finally { try{ window.dropLists && window.dropLists(s.col); }catch(e){} }
  },
  /* 되돌리기 전에 알려 줄 것 (화면이 정함 — 예: 되살리는 반의 학생이 지금 다른 반에도 있음) */
  _warn(col, docs){ const t = this._target(col); try{ if(t.warn) return String(t.warn(docs)||''); }catch(e){} return ''; },
  async _after(col, ids, prev){ const c = this._cfg; try{ if(c.onRestoredDocs) await c.onRestoredDocs(col, ids||[], prev||[]); }catch(e){ console.warn(e); } try{ if(c.onRestored) await c.onRestored(); }catch(e){ console.warn(e); } RightPanel.refresh(); },

  _ago(at){
    const sec = at?.seconds ? (Date.now()/1000 - at.seconds) : 0;
    if(sec < 60) return '방금';
    if(sec < 3600) return Math.floor(sec/60)+'분 전';
    if(sec < 86400) return Math.floor(sec/3600)+'시간 전';
    const d = at.seconds ? new Date(at.seconds*1000) : new Date();
    return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  },
  _esc(x){ return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); },

  /* 페이지 패널 칸 */
  async _renderSection(el){
    const c = this._cfg;
    el.innerHTML = '<div class="tm-empty">불러오는 중…</div>';
    const canR = !c.canRestore || c.canRestore();
    let html = '';
    // 🗑 지운 것 — 맨 위
    let bin = [];
    try{ bin = await this.trashList(); }catch(e){ console.warn(e); }
    if(bin.length){
      html += `<div class="tm-bin"><div class="tm-bin-h"><b>🗑 지운 것 ${bin.length}</b><span>계속 보관 · 되살리면 그대로 돌아와요</span></div>
        ${bin.slice(0, 30).map(b=>`<div class="tm-bin-i"><div class="tm-i-b"><div class="tm-lb"><i>${this._esc(b.kind)}</i>${this._esc(b.name || '(이름 없음)')}</div>
          <div class="tm-mt">${this._ago(b.at)} · ${this._esc(b.byName||'')}${b.byName ? ' 선생님이 지움' : ''}${b.sub ? ' · ' + this._esc(b.sub) : ''}${b.nExtra ? ' · 함께 지운 것 ' + Number(b.nExtra) : ''}</div></div>
          ${canR?`<button class="tm-btn" data-tmbin="${this._esc(b.id)}">되살리기</button>`:''}</div>`).join('')}${bin.length > 30 ? `<div class="tm-mt" style="padding:6px 10px">외 ${bin.length - 30}개</div>` : ''}</div>`;
    }
    for(const t of (c.targets||[])){
      const docId = typeof t.docId === 'function' ? t.docId() : t.docId;
      const scope = typeof t.scope === 'function' ? t.scope() : t.scope;
      const key = scope ? this._key(t.col, scope) : this._key(t.col, docId);
      let items = [];
      try { items = await this.list(key); } catch(e){}
      html += `<div class="tm-grp"><div class="tm-grp-t">${this._esc(t.label)}</div>`;
      if(!items.length){
        html += `<div class="tm-empty">보관된 이전 버전이 아직 없어요. 다음 저장부터 자동으로 쌓입니다.</div>`;
      } else if(scope){
        let cur = null; try{ cur = await this._current(t.col, scope); }catch(e){}
        const rows = []; const pc = {};
        for(const it of items.slice(0,8)){
          let sum = '', bad = false;
          try{ if(cur){ const d = this._diff(t.col, await this._docsOf(it, pc), cur);
            sum = [d.gone.length ? `지워진 ${d.gone.length}` : '', d.changed.length ? `바뀐 ${d.changed.length}` : '', d.added.length ? `그 뒤 새로 생긴 ${d.added.length}` : ''].filter(Boolean).join(' · ') || '지금과 같아요'; } }catch(e){ sum = ''; bad = true; }
          rows.push(`<div class="tm-item v2"><div class="tm-i-b"><div class="tm-lb">${this._esc(it.label)}</div>
              <div class="tm-mt">${this._ago(it.at)} · ${this._esc(it.byName||'')}${sum ? ` · <b>${this._esc(sum)}</b>` : ''}${bad ? ' · <b class="tm-bad">보관본 일부가 없어 쓸 수 없어요</b>' : ''}</div></div>
            ${canR && !bad ? `<div class="tm-acts"><button class="tm-btn p" data-tmpick="${this._esc(it.id)}">비교해서 고르기</button><button class="tm-all" data-tmall="${this._esc(it.id)}">통째로</button></div>` : ''}</div>`);
        }
        html += rows.join('');
      } else {
        html += items.slice(0,8).map(it=>`
          <div class="tm-item">
            <div class="tm-i-b">
              <div class="tm-lb">${this._esc(it.label)}</div>
              <div class="tm-mt">${this._ago(it.at)} · ${this._esc(it.byName||'')}</div>
            </div>
            ${canR?`<button class="tm-btn" data-tmone="${this._esc(it.id)}">이 시점으로</button>`:''}
          </div>`).join('');
      }
      html += `</div>`;
    }
    html += `<div class="tm-note">저장할 때마다 «저장 직전» 모습이 자동으로 보관돼요 (대상마다 최근 ${KEEP}개 · 지운 것은 따로 계속 보관).
      <b>«비교해서 고르기»</b>는 고른 것만 그때 모습으로 돌리고, <b>«통째로»</b>는 전체를 그때로 덮어써요. 되돌리기 직전 모습도 보관되니 되돌린 것을 다시 되돌릴 수 있어요.</div>`;
    el.innerHTML = html;
    el.onclick = (ev)=>{ const b = ev.target.closest('button'); if(!b) return;
      if(b.dataset.tmbin) return this._doTrash(b.dataset.tmbin, b);
      if(b.dataset.tmpick) return this._openPick(b.dataset.tmpick);
      if(b.dataset.tmall) return this._doRestore(b.dataset.tmall, b, true);
      if(b.dataset.tmone) return this._doRestore(b.dataset.tmone, b); };
  },

  async _doTrash(snapId, btn){
    if(btn && btn.disabled) return;
    if(btn){ btn.disabled = true; btn.textContent = '…'; }
    let w = '', name = '';
    try{ const g = await this._cfg.F.getDoc(this._cfg.F.doc(this._cfg.db,'snapshots',snapId)); if(g.exists()){ const s = g.data(); name = s.name || ''; w = this._warn(s.col, [{ id: s.docId, ...JSON.parse(s.data||'{}') }]); } }catch(e){}
    if(!confirm(`«${name.trim() || '이것'}»을(를) 되살릴까요?\n지울 때 모습 그대로 돌아와요.` + (w ? '\n\n⚠ ' + w : ''))){ if(btn){ btn.disabled = false; btn.textContent = '되살리기'; } return; }
    try {
      const r = await this.trashRestore(snapId);
      say(`되살렸습니다 — ${r.name}${r.extra ? ` (함께 지운 것 ${r.extra}개도)` : ''}${r.extraSkip ? ` · ${r.extraSkip}개는 이미 있어 그대로` : ''}`, 'ok');
      for(const col of (r.extraCols || [])) try{ if(this._cfg.onRestoredDocs) await this._cfg.onRestoredDocs(col, [], []); }catch(e){}
      await this._after(r.col, [r.id], r.prev);
    } catch(e){
      say('되살리기 실패: '+(e.message||''),'err');
      if(btn){ btn.disabled=false; btn.textContent='되살리기'; }
    }
  },

  /* 비교해서 고르기 — 지워진 것 · 바뀐 것을 보여 주고 고른 것만 */
  async _openPick(snapId){
    const c = this._cfg; const F = c.F;
    const old = document.getElementById('tm-pick'); if(old) old.remove();
    const ov = document.createElement('div'); ov.id = 'tm-pick';
    ov.innerHTML = `<div class="tmp-bk"></div><div class="tmp-box" role="dialog" aria-modal="true" aria-label="비교해서 고르기"><div class="tmp-h"><div><b>비교해서 고르기</b><small data-sub></small></div><button class="tmp-x" aria-label="닫기">✕</button></div><div class="tmp-b"><div class="tm-empty">견주는 중…</div></div><div class="tmp-f"></div></div>`;
    document.body.appendChild(ov);
    const close = ()=>ov.remove();
    ov.querySelector('.tmp-bk').onclick = close; ov.querySelector('.tmp-x').onclick = close;
    let s, D;
    try{
      const g = await F.getDoc(F.doc(c.db,'snapshots',snapId)); if(!g.exists()) throw new Error('보관본을 찾을 수 없어요.');
      s = { id: snapId, ...g.data() };
      D = this._diff(s.col, await this._docsOf(s), await this._current(s.col, JSON.parse(s.scope||'{}')));
    }catch(e){ ov.querySelector('.tmp-b').innerHTML = `<div class="tm-empty">불러오지 못했어요 — ${this._esc(e.message||'')}</div>`; return; }
    const t = this._target(s.col); const L = t.fields || {}; const pick = new Set(D.gone.map(d=>d.id));
    ov.querySelector('[data-sub]').textContent = `«${s.label}» · ${this._ago(s.at)} · ${s.byName||''} — 저장하기 직전 모습`;
    const row = (d, body, cls)=>`<label class="tmp-i${pick.has(d.id) ? ' on' : ''}${cls||''}"><input type="checkbox" value="${this._esc(d.id)}"${pick.has(d.id) ? ' checked' : ''}><div><div class="nm">${this._esc(this._nameOf(s.col, d))} <small>${this._esc(this._subOf(s.col, d))}</small></div>${body}</div></label>`;
    const draw = ()=>{
      ov.querySelector('.tmp-b').innerHTML = (!D.gone.length && !D.changed.length) ? `<div class="tm-empty" style="padding:18px 4px">그때와 지금이 같아요 — 되돌릴 것이 없어요.${D.added.length ? ` (그 뒤에 새로 생긴 ${D.added.length}개는 그대로 둬요)` : ''}</div>` :
        (D.gone.length ? `<div class="tmp-t bad">그 뒤에 지워진 것 ${D.gone.length}</div>${D.gone.map(d=>row(d, `<div class="ds">지금은 없어요 → 그때 모습 그대로 다시 넣어요</div>`)).join('')}` : '')
        + (D.changed.length ? `<div class="tmp-t">그 뒤에 바뀐 것 ${D.changed.length}<small>체크한 것만 그때 모습으로 돌아가요</small><button class="tm-btn" data-all>${D.changed.every(x=>pick.has(x.then.id)) ? '모두 풀기' : '모두 고르기'}</button></div>
          ${D.changed.map(x=>row(x.then, x.keys.slice(0, 6).map(k=>`<div class="df"><span class="f">${this._esc(L[k] || k)}</span><span class="b">그때 ${this._esc(this._show(s.col, k, x.then[k], x.then))}</span><span class="ar">←</span><span class="a">지금 ${this._esc(this._show(s.col, k, x.now[k], x.now))}</span></div>`).join('') + (x.keys.length > 6 ? `<div class="ds">외 ${x.keys.length - 6}곳</div>` : ''))).join('')}` : '')
        + (D.added.length ? `<div class="tmp-n">그 뒤에 새로 생긴 ${D.added.length}개는 건드리지 않아요.</div>` : '');
      const nG = D.gone.filter(d=>pick.has(d.id)).length, nC = D.changed.filter(x=>pick.has(x.then.id)).length;
      ov.querySelector('.tmp-f').innerHTML = `<span>${pick.size ? `${pick.size}개 고름 — 되살리기 ${nG} · 그때 모습으로 ${nC}` : '되돌릴 것을 골라 주세요'}</span><button class="tm-btn" data-c>취소</button><button class="tm-btn p" data-go${pick.size ? '' : ' disabled'}>고른 ${pick.size}개만 되돌리기</button>`;
    };
    ov.onchange = (ev)=>{ const x = ev.target; if(x.type !== 'checkbox') return; if(x.checked) pick.add(x.value); else pick.delete(x.value); draw(); };
    ov.addEventListener('click', async (ev)=>{ const b = ev.target.closest('button'); if(!b) return;
      if('all' in b.dataset){ const all = D.changed.every(x=>pick.has(x.then.id)); D.changed.forEach(x=>{ if(all) pick.delete(x.then.id); else pick.add(x.then.id); }); return draw(); }
      if('c' in b.dataset) return close();
      if('go' in b.dataset){
        if(b.disabled) return;
        const w = this._warn(s.col, D.gone.concat(D.changed.map(x=>x.then)).filter(d=>pick.has(d.id)));
        if(w && !confirm('⚠ ' + w + '\n\n그래도 되돌릴까요?')) return;
        b.disabled = true; b.textContent = '되돌리는 중…';
        try{ const r = await this.restorePick(snapId, [...pick]); close(); say(`고른 ${r.n}개를 되돌렸습니다.`, 'ok'); await this._after(s.col, r.ids, r.prev); }
        catch(e){ say('되돌리기 실패: '+(e.message||''),'err'); draw(); }
      } });
    draw();
  },

  async _doRestore(snapId, btn, whole){
    if(btn && btn.disabled) return;
    const c = this._cfg; const F = c.F; let msg = '이 시점의 데이터로 되돌릴까요?\n(지금 상태도 자동 보관되어, 다시 되돌아올 수 있습니다)';
    const t0 = btn ? btn.textContent : '';
    if(btn){ btn.disabled = true; btn.textContent = '…'; }
    const back = ()=>{ if(btn){ btn.disabled = false; btn.textContent = t0; } };
    if(whole){
      try{ const g = await F.getDoc(F.doc(c.db,'snapshots',snapId)); const s = { id: snapId, ...g.data() };
        const D = this._diff(s.col, await this._docsOf(s), await this._current(s.col, JSON.parse(s.scope||'{}')));
        if(!D.gone.length && !D.changed.length && !D.added.length){ back(); return say('그때와 지금이 같아요 — 되돌릴 것이 없어요.'); }
        msg = `전체를 «${s.label}» 때 모습으로 통째로 덮어쓸까요?\n\n· 그 뒤에 바뀐 ${D.changed.length}개 → 모두 그때 모습으로 (그 뒤에 고친 내용이 사라져요)\n· 그 뒤에 지워진 ${D.gone.length}개 → 다시 생겨요\n· 그 뒤에 새로 생긴 ${D.added.length}개 → 지워져요 (서랍 맨 위 «지운 것»에 보관)\n\n몇 개만 되돌리려면 «취소»하고 «비교해서 고르기»를 쓰세요.\n(지금 모습도 보관되어 다시 되돌아올 수 있습니다)`;
      }catch(e){ back(); return say('되돌리기 실패: ' + (e.message||'보관본을 읽지 못했어요'), 'err'); }
    }
    if(!confirm(msg)){ back(); return; }
    try {
      const r = await this.restore(snapId);
      say(r.bundle ? `되돌렸습니다 — ${r.restored}개 복원${r.removed?` · ${r.removed}개 정리`:''}${r.kept?` · ${r.kept}개는 보관이 안 돼 지우지 않고 남겨 뒀어요`:''}` : '되돌렸습니다.', r.kept ? 'err' : 'ok');
      await this._after(r.col || '', r.ids, r.prev);
    } catch(e){
      say('되돌리기 실패: '+(e.message||''),'err');
      back(); try{ RightPanel.refresh(); }catch(_){}
    }
  },

  /* ── 관리자 전체 브라우저 (관리자 > 보안·기록 > 타임머신) ── */
  async renderAdminList(el){
    const c = this._cfg; const F = c.F;
    el.innerHTML = '<p class="empty">불러오는 중…</p>';
    let rows = [];
    try {
      const all = await F.getDocs(F.collection(c.db,'snapshots'));
      all.forEach(d=>{ const v = d.data(); if(!v.part && !v.log) rows.push({id:d.id, ...v}); });   // v312 변경 이력 기록(log)은 되돌릴 자료가 아니라 여기서 뺌
    } catch(e){ el.innerHTML = `<p class="empty">불러올 수 없습니다: ${this._esc(e.message)}</p>`; return; }
    rows.sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0));
    const pages = Array.from(new Set(rows.map(r=>r.pageLabel||r.page))).filter(Boolean);
    const draw = (filter)=>{
      const list = filter ? rows.filter(r=>(r.pageLabel||r.page)===filter) : rows;
      const body = list.slice(0,200).map(r=>`
        <div class="tm-item" style="margin-bottom:6px">
          <div class="tm-i-b">
            <div class="tm-lb">[${this._esc(r.pageLabel||r.page)}] ${this._esc(r.label)}</div>
            <div class="tm-mt">${this._esc(r.key)} · ${this._ago(r.at)} · ${this._esc(r.byName||'')}</div>
          </div>
          ${r.trash ? `<button class="tm-btn" onclick="TM._doTrash('${r.id}', this)">되살리기</button>` : `<button class="tm-btn" onclick="TM._doRestore('${r.id}', this, ${r.bundle ? 'true' : 'false'})">이 시점으로</button>`}
          <button class="tm-btn" style="border-color:var(--danger,#c0392b);color:var(--danger,#c0392b)"
            onclick="TM._delSnap('${r.id}', this)">삭제</button>
        </div>`).join('');
      el.querySelector('#tm-adm-list').innerHTML = body || '<p class="empty">보관된 스냅샷이 없습니다.</p>';
      el.querySelector('#tm-adm-cnt').textContent = `${list.length}개`;
    };
    el.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
        <select id="tm-adm-filter" style="height:36px;border:1.5px solid var(--ivd);border-radius:8px;padding:0 10px;font-size:13px;font-family:inherit;background:var(--iv)">
          <option value="">전체 화면</option>
          ${pages.map(p=>`<option value="${this._esc(p)}">${this._esc(p)}</option>`).join('')}
        </select>
        <span id="tm-adm-cnt" style="font-size:12px;color:var(--tl)"></span>
      </div>
      <div id="tm-adm-list"></div>`;
    el.querySelector('#tm-adm-filter').onchange = (ev)=>draw(ev.target.value);
    draw('');
  },
  async _delSnap(id, btn){
    if(!confirm('이 스냅샷을 삭제할까요? (복원용 보관본이 사라집니다)')) return;
    const c = this._cfg; const F = c.F;
    try {
      let head = null; try{ const g = await F.getDoc(F.doc(c.db,'snapshots',id)); if(g.exists()) head = g.data(); }catch(e){}
      await F.deleteDoc(F.doc(c.db,'snapshots',id));
      if(head && head.gid && head.parts > 1){ try{ const ps = await this._byKey('key', head.key + '#part'); for(const p of ps) if(p.gid === head.gid) await F.deleteDoc(F.doc(c.db,'snapshots',p.id)); }catch(e){} }
      btn?.closest('.tm-item')?.remove();
      say('삭제했습니다.');
    } catch(e){ say('삭제 실패: '+(e.message||''),'err'); }
  }
};
window.TM = TM;
})();
