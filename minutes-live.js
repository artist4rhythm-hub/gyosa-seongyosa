/* minutes-live.js — 🔴 v291 실시간 회의 (회의록 · 주임 회의록)
   · 본문은 작성자만 쓴다 (작성자 기준은 회의록과 같음 — 그 기관에 쓸 수 있는 사람 / 주임 회의록은 관리자 · 작성자)
   · 그 회의록을 볼 수 있는 선생님은 쓰는 내용을 바로 보고, 주제마다 이모지 · 의견 · 질문을 남긴다
   · 보관함: mtgLive/{회의록 id} (주임: leadLive/{id}) = 알림용 작은 문서 — 아래에 b/main(본문) · p(보는 사람) · r(이모지) · c(의견)  · 보안 규칙 v77
     (본문을 따로 둔 까닭: 목록을 열어 둔 모든 선생님이 2.5초마다 본문 전체를 다시 받지 않게)
   · 혼자 쓰는 «내 임시 저장»은 그대로 나만 본다 — 작성자가 «실시간 회의»를 켰을 때만 열린다
   · 주임 회의록 것은 주임 멤버만 (leadLive) · 잔디 · 공개 폴더로는 아무것도 가지 않는다 */
const EMO = ['👍', '🙏', '❤️', '✅', '🤔', '👀'];
const ALIVE = 100000;      // 보는 사람 — 100초 안에 신호가 온 사람
const AWAY = 100000;       // 작성자 신호가 이만큼 끊기면 «잠시 자리를 비웠어요»
const GONE = 30 * 60000;   // 이만큼 끊기면 본문을 가리고, 작성자 쪽에서 저절로 마침
const BANNER = 300000;     // 목록 알림 띠 — 작성자 신호가 5분 안
const RESUME = 6 * 3600000;
const PUSH = 2500, HB = 30000, MAXB = 900000, OPMAX = 500;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const liveCol = lead => lead ? 'leadLive' : 'mtgLive';
const bytes = o => { try{ return new TextEncoder().encode(JSON.stringify(o)).length; }catch(e){ return JSON.stringify(o).length * 3; } };
const minsOf = ms => Math.max(0, Math.floor((Date.now() - (ms || Date.now())) / 60000));
const hm = ms => { const d = new Date(ms || Date.now()); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const ini = nm => { nm = String(nm || '?').trim(); return nm.length >= 3 ? nm.slice(-2) : nm; };
const TINT = ['#D4E9E2', '#F5E6C8', '#E3E0F5', '#FBE3E0', '#DCE9F7', '#E8E5DD'];
const tint = u => { let h = 0; for(const c of String(u || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return TINT[h % TINT.length]; };
export const fresh = (l, ms) => !!(l && l.on && Math.abs(Date.now() - (l.hbMs || 0)) < (ms || BANNER));

let S = null;      // 지금 이어진 실시간 회의 (보는 화면이든 쓰는 화면이든 한 번에 하나)
function connect(ctx, id, on){
  disconnect();
  const { db, FS } = ctx, col = liveCol(ctx.LEAD);
  const s = S = { ctx, id, col, ref: FS.doc(db, col, id), live: undefined, body: undefined, P: [], R: [], Cm: [], uns: [], on, tab: 'op', tgt: '', tgtSet: false, seen: Date.now() };
  s.uns.push(FS.onSnapshot(s.ref, d => { s.live = d.exists() ? d.data() : null; if(S === s) s.on('live'); }, e => { s.live = null; s.err = e; if(S === s) s.on('live'); }));
  return s;
}
/* 보는 사람 · 이모지 · 의견 — 회의 문서가 있을 때부터 듣는다 (규칙이 회의 문서의 기관을 보고 정함) */
function subAll(s){
  if(s.subbed) return; s.subbed = true;
  const { db, FS } = s.ctx;
  const sub = (name, key) => s.uns.push(FS.onSnapshot(FS.collection(db, s.col, s.id, name), q => { s[key] = q.docs.map(d => ({ id: d.id, ...d.data() })); if(S === s) s.on(key); }, e => { s[key] = []; }));
  sub('p', 'P'); sub('r', 'R'); sub('c', 'Cm');
  s.uns.push(FS.onSnapshot(FS.doc(db, s.col, s.id, 'b', 'main'), d => { s.body = d.exists() ? d.data() : null; if(S === s) s.on('B'); }, e => { s.body = null; if(S === s) s.on('B'); }));
}
function beat(s){
  if(s.pb) return;
  const { db, FS, CU } = s.ctx;
  const f = () => { if(document.hidden) return; FS.setDoc(FS.doc(db, s.col, s.id, 'p', CU.uid), { uid: CU.uid, name: CU.name || '', atMs: Date.now() }).catch(() => {}); };
  f(); s.pb = setInterval(f, HB);
  s.vis = () => { if(!document.hidden) f(); }; document.addEventListener('visibilitychange', s.vis);
  s.bye = () => { try{ FS.deleteDoc(FS.doc(db, s.col, s.id, 'p', CU.uid)); }catch(e){} }; window.addEventListener('pagehide', s.bye);
}
function stopBeat(s){      // «보는 사람» 신호 멈춤 — 듣던 것도 거두고 내 칸을 지움
  if(!s.pb) return;
  clearInterval(s.pb); s.pb = null;
  if(s.vis){ document.removeEventListener('visibilitychange', s.vis); s.vis = null; }
  if(s.bye){ window.removeEventListener('pagehide', s.bye); s.bye(); s.bye = null; }
}
function disconnect(){
  const s = S; if(!s) return; S = null;
  s.uns.forEach(u => { try{ u(); }catch(e){} });
  clearInterval(s.tick); stopBeat(s);
}
const topicsOf = s => { const t = s.body && s.body.data && s.body.data.topics; return Array.isArray(t) ? t : []; };
const curOf = s => (s.live && s.live.on && s.body && typeof s.body.cur === 'string') ? s.body.cur : '';
const awayMs = L => Math.abs(Date.now() - ((L && L.hbMs) || 0));
const alive = s => s.P.filter(p => Math.abs(Date.now() - (p.atMs || 0)) < ALIVE);
const ops = s => s.Cm.filter(c => !c.del).sort((a, b) => (a.atMs || 0) - (b.atMs || 0));
function rxOf(s, tid){
  const me = s.ctx.CU.uid, m = new Map();
  for(const r of s.R){ const a = (r.m || {})[tid]; for(const e of (Array.isArray(a) ? a : [])){ if(!EMO.includes(e)) continue; const o = m.get(e) || { n: 0, mine: false, who: [] }; o.n++; o.who.push(r.name || ''); if(r.id === me) o.mine = true; m.set(e, o); } }
  return m;
}
async function toggleRx(s, tid, emo){
  if(!EMO.includes(emo) || !s.live || !s.live.on) return;
  const { db, FS, CU } = s.ctx;
  const mine = s.R.find(r => r.id === CU.uid) || { m: {} };
  const m = JSON.parse(JSON.stringify(mine.m || {})); const a = (Array.isArray(m[tid]) ? m[tid] : []).filter(e => EMO.includes(e));
  m[tid] = a.includes(emo) ? a.filter(e => e !== emo) : a.concat(emo); if(!m[tid].length) delete m[tid];
  try{ await FS.setDoc(FS.doc(db, s.col, s.id, 'r', CU.uid), { uid: CU.uid, name: CU.name || '', m, atMs: Date.now() }); }
  catch(e){ s.ctx.toast('이모지를 남기지 못했어요 — 잠시 뒤 다시 해 주세요', 'err'); }
}
async function addOp(s, text, q){
  text = String(text || '').replace(/\s+\n/g, '\n').trim().slice(0, OPMAX); if(!text) return false;
  if(!s.live || !s.live.on){ s.ctx.toast('회의가 끝나서 의견을 남길 수 없어요', 'err'); return false; }
  const { db, FS, CU } = s.ctx; const ts = topicsOf(s), i = ts.findIndex(t => t.id === s.tgt);
  try{ await FS.addDoc(FS.collection(db, s.col, s.id, 'c'), { uid: CU.uid, name: CU.name || '', tid: i >= 0 ? s.tgt : '', ttl: i >= 0 ? `${i + 1}. ${String(ts[i].title || '(제목 없음)').slice(0, 60)}` : '', text, q: !!q, del: false, atMs: Date.now() }); return true; }
  catch(e){ s.ctx.toast('의견을 남기지 못했어요 — 잠시 뒤 다시 해 주세요', 'err'); return false; }
}

/* ═══ 의견판 (보는 화면 오른쪽 · 쓰는 화면의 뜬 창) ═══ */
const sideHTML = () => `<div class="lv-tabs" role="tablist"><button type="button" role="tab" data-lt="op" class="on">의견 <b>0</b></button><button type="button" role="tab" data-lt="q">질문 <b>0</b></button></div>
  <div class="lv-ops" aria-live="polite"></div>
  <form class="lv-cmp" autocomplete="off">
    <select class="lv-tsel" id="lv-tsel" aria-label="어느 주제에 남길지"></select>
    <div class="lv-emo no-gx" role="group" aria-label="이모지 남기기">${EMO.map(e => `<button type="button" data-emo="${e}" aria-label="${e} 남기기">${e}</button>`).join('')}</div>
    <div class="lv-in"><label class="lv-q"><input type="checkbox" id="lv-isq"> 질문</label><input type="text" id="lv-txt" class="lv-txt" maxlength="${OPMAX}" placeholder="의견 남기기" aria-label="의견"><button type="submit" class="mt-btn p">남기기</button></div>
  </form>`;
function bindSide(s, el){
  s.side = el;
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-lt]'); if(t){ s.tab = t.dataset.lt; paintSide(s); return; }
    const em = e.target.closest('[data-emo]'); if(em){ if(!s.tgt) return s.ctx.toast('이모지는 주제를 골라서 남겨요', 'err'); toggleRx(s, s.tgt, em.dataset.emo); return; }
    const d = e.target.closest('[data-opdel]'); if(d){ if(confirm('이 의견을 지울까요?')) s.ctx.FS.updateDoc(s.ctx.FS.doc(s.ctx.db, s.col, s.id, 'c', d.dataset.opdel), { del: true, text: '' }).catch(() => s.ctx.toast('지우지 못했어요', 'err')); return; }
    const g = e.target.closest('[data-optid]'); if(g && s.jump) s.jump(g.dataset.optid);
  });
  el.querySelector('.lv-tsel').addEventListener('change', e => { s.tgt = e.target.value; s.tgtSet = true; paintSide(s); });
  el.querySelector('.lv-cmp').addEventListener('submit', async e => {
    e.preventDefault(); const i = el.querySelector('.lv-txt'), q = el.querySelector('#lv-isq'); if(s.sending) return;
    s.sending = true; const ok = await addOp(s, i.value, q.checked); s.sending = false;
    if(ok){ i.value = ''; q.checked = false; s.stick = true; }
  });
  paintSide(s);
}
function paintSide(s){
  const el = s.side; if(!el || !el.isConnected) return;
  const ts = topicsOf(s), on = !!(s.live && s.live.on), me = s.ctx.CU.uid;
  if(!s.tgtSet || (s.tgt && !ts.some(t => t.id === s.tgt))){ const cu = curOf(s); s.tgt = (cu && ts.some(t => t.id === cu)) ? cu : (ts[0] ? ts[0].id : ''); if(!ts.some(t => t.id === s.tgt)) s.tgtSet = false; }
  const sel = el.querySelector('.lv-tsel');
  const opt = ts.map((t, i) => `<option value="${esc(t.id)}">${i + 1}. ${esc(String(t.title || '(제목 없음)').slice(0, 40))}${curOf(s) === t.id ? ' · 지금 쓰는 중' : ''}</option>`).join('') + '<option value="">회의 전체에</option>';
  if(sel._h !== opt){ sel.innerHTML = opt; sel._h = opt; } sel.value = s.tgt;
  const all = ops(s), list = s.tab === 'q' ? all.filter(c => c.q) : all;
  el.querySelectorAll('[data-lt]').forEach(b => { b.classList.toggle('on', b.dataset.lt === s.tab); b.setAttribute('aria-selected', b.dataset.lt === s.tab); b.querySelector('b').textContent = b.dataset.lt === 'q' ? all.filter(c => c.q).length : all.length; });
  const box = el.querySelector('.lv-ops'), near = s.stick || box.scrollHeight - box.scrollTop - box.clientHeight < 60; s.stick = false;
  box.innerHTML = list.length ? list.map(c => `<div class="lv-op${c.uid === (s.live && s.live.uid) ? ' wr' : ''}">
      <span class="lv-av" style="background:${tint(c.uid)}" aria-hidden="true">${esc(ini(c.name))}</span>
      <div class="lv-ob"><div class="lv-oh"><b>${esc(c.name || '')}</b>${c.uid === (s.live && s.live.uid) ? '<i class="lv-wr">작성자</i>' : ''}${c.q ? '<i class="lv-qq">질문</i>' : ''}<span>${hm(c.atMs)}</span>${c.uid === me && on ? `<button type="button" class="lv-x" data-opdel="${esc(c.id)}" aria-label="내 의견 지우기">지우기</button>` : ''}</div>
      ${c.ttl ? `<button type="button" class="lv-ot" data-optid="${esc(c.tid)}">${esc(c.ttl)}</button>` : ''}<div class="lv-tx">${esc(c.text)}</div></div></div>`).join('')
    : `<div class="lv-none"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3v-3H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>${s.tab === 'q' ? '아직 질문이 없어요' : '아직 의견이 없어요 — 첫 의견을 남겨 보세요'}</div>`;
  if(near) box.scrollTop = box.scrollHeight;
  el.querySelector('.lv-cmp').classList.toggle('off', !on);
  el.querySelectorAll('.lv-cmp input, .lv-cmp button, .lv-cmp select').forEach(x => x.disabled = !on);
  const mine = s.tgt ? rxOf(s, s.tgt) : new Map();
  el.querySelectorAll('[data-emo]').forEach(b => { const o = mine.get(b.dataset.emo); b.classList.toggle('on', !!(o && o.mine)); b.setAttribute('aria-pressed', !!(o && o.mine)); });
}

/* ═══ 보는 화면 — «?live=회의록 id» ═══ */
export function openLive(ctx, id){
  css();
  const root = ctx.root;
  root.innerHTML = `<div class="lv"><div class="lv-top"><button type="button" class="mt-btn" data-lv="back" aria-label="목록으로">‹<span class="lb"> 목록</span></button><div class="lv-tt"><b>실시간 회의</b></div><span class="lv-pill" hidden></span><div class="mt-sp"></div><div class="lv-who"></div><span class="lv-act"></span></div>
    <div class="lv-chips" role="group" aria-label="주제로 가기"></div>
    <div class="lv-cols"><main class="lv-main"><div class="lv-meta"></div><div class="lv-paper"><div class="lv-doc"><div class="lv-wait">실시간 회의를 여는 중…</div></div></div>
      <div class="lv-lock"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>본문은 작성자만 쓸 수 있어요 · 참석자는 이모지와 의견으로 함께해요</div></main>
      <aside class="lv-side" aria-label="의견">${sideHTML()}</aside></div></div>`;
  const s = connect(ctx, id, key => paintView(s, key));
  s.root = root.querySelector('.lv');
  s.jump = tid => { const t = s.root.querySelector(`.md-t[data-tid="${CSS.escape(tid)}"]`); if(t) t.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  bindSide(s, s.root.querySelector('.lv-side'));
  s.root.addEventListener('click', e => {
    const b = e.target.closest('[data-lv]');
    if(b){ const a = b.dataset.lv;
      if(a === 'back') return ctx.go({});
      if(a === 'doc') return ctx.go({ m: id });
      if(a === 'write') return ctx.go(s.live && s.live.isNew ? { edit: id, draft: 1 } : { edit: id });
      if(a === 'end'){ if(confirm('이 실시간 회의를 마칠까요?\n\n작성자의 신호가 끊겨 있어요. 마치면 참석자 화면이 닫히고, 쓰던 내용은 작성자의 «내 임시 저장»에 그대로 있어요.')) endLive(ctx, id, ops(s).length).then(ok => { if(!ok) ctx.toast('마치지 못했어요', 'err'); }); return; }
    }
    const c = e.target.closest('[data-chip]'); if(c) return s.jump(c.dataset.chip);
    const r = e.target.closest('[data-rx]'); if(r) return toggleRx(s, r.closest('[data-rxt]').dataset.rxt, r.dataset.rx);
    const p = e.target.closest('[data-rxadd]'); if(p){ const w = p.closest('.lv-rx'); w.classList.toggle('open'); p.setAttribute('aria-expanded', w.classList.contains('open')); return; }
    const o = e.target.closest('[data-rxop]'); if(o){ s.tgt = o.dataset.rxop; s.tgtSet = true; paintSide(s); const i = s.side.querySelector('.lv-txt'); if(i && !i.disabled) i.focus(); }
  });
  s.tick = setInterval(() => { paintTop(s); paintMeta(s); }, 20000);
  return s;
}
export function closeLive(){ disconnect(); }
function paintView(s, key){
  if(!s.root || !s.root.isConnected) return;
  if(key === 'live'){
    if(s.live === undefined) return;
    if(s.live){ subAll(s); if(s.live.on) beat(s); else stopBeat(s); }      // 끝난 회의에서는 «보는 사람» 신호를 멈춤
    paintTop(s); paintMeta(s); paintDoc(s); paintSide(s); return;
  }
  if(key === 'B'){ paintMeta(s); paintDoc(s); return paintSide(s); }
  if(key === 'P') return paintTop(s);
  if(key === 'R'){ paintRx(s); return paintSide(s); }
  if(key === 'Cm'){ paintRx(s); return paintSide(s); }
}
function paintTop(s){
  const L = s.live, r = s.root, me = s.ctx.CU.uid; if(!r || L === undefined) return;
  r.querySelector('.lv-tt b').textContent = L ? (L.title || '실시간 회의') : '실시간 회의';
  const pill = r.querySelector('.lv-pill'); pill.hidden = !L;
  if(L){ pill.className = 'lv-pill' + (L.on ? '' : ' off'); pill.innerHTML = L.on ? `<i></i>실시간 회의 중 · ${minsOf(L.startedAt)}분` : '끝난 회의'; }
  const P = L && L.on ? alive(s).sort((a, b) => (b.id === L.uid) - (a.id === L.uid) || String(a.name).localeCompare(String(b.name))) : [];
  r.querySelector('.lv-who').innerHTML = P.length ? `<span class="lv-wn">보는 사람 ${P.length}</span><span class="lv-avs">${P.slice(0, 5).map(p => `<span class="lv-av${p.id === L.uid ? ' w' : ''}" style="background:${tint(p.id)}" title="${esc(p.name || '')}${p.id === L.uid ? ' (작성자)' : ''}">${esc(ini(p.name))}</span>`).join('')}${P.length > 5 ? `<span class="lv-av more">+${P.length - 5}</span>` : ''}</span>` : '';
  const can = L && s.ctx.canWrite(L.org), away = L && L.on && awayMs(L) > AWAY;
  r.querySelector('.lv-act').innerHTML = !L ? '' : L.on && L.uid === me ? `<button type="button" class="mt-btn p" data-lv="write">✏️ 이어서 쓰기</button>` : L.on && away && can ? `<button type="button" class="mt-btn" data-lv="end">회의 마치기</button>` : '';
}
function paintMeta(s){
  const L = s.live, el = s.root && s.root.querySelector('.lv-meta'); if(!el || !L) return;
  const away = L.on && awayMs(L) > AWAY;
  el.innerHTML = `<span class="lv-wrc">작성자 · ${esc(L.name || '')}</span>${L.on ? (away ? `<span class="lv-away">작성자가 잠시 자리를 비웠어요 — 돌아오면 이어져요</span>` : `<span class="lv-ing"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>${esc(L.name || '')} 선생님이 쓰는 중${s.body && s.body.atMs ? ' · ' + hm(s.body.atMs) : ''}</span>`) : ''}`;
}
function paintDoc(s){
  const L = s.live, box = s.root.querySelector('.lv-doc'), C = s.ctx.C;
  s.root.classList.toggle('ended', !(L && L.on));
  if(!L){ box.innerHTML = `<div class="lv-end"><b>열려 있는 실시간 회의가 없어요</b><span>${s.err && s.err.code === 'permission-denied' ? '이 회의를 볼 수 있는 권한이 없거나, 보안 규칙 v77 게시 전이에요.' : '작성자가 «실시간 회의»를 시작하면 목록 위에 알림이 떠요.'}</span><button type="button" class="mt-btn" data-lv="back">목록으로</button></div>`; s.root.querySelector('.lv-chips').innerHTML = ''; s.docKey = ''; return; }
  if(!L.on){
    if(s.docKey !== 'end'){ s.docKey = 'end';
      box.innerHTML = `<div class="lv-end"><b>실시간 회의가 끝났어요</b><span>회의 중에 남긴 의견은 옆에 그대로 있어요. 회의록은 작성자가 게시하면 볼 수 있어요.</span><span class="lv-endb"><button type="button" class="mt-btn" data-lv="back">목록으로</button></span></div>`;
      s.root.querySelector('.lv-chips').innerHTML = '';
      s.ctx.FS.getDoc(s.ctx.FS.doc(s.ctx.db, s.ctx.COLm, s.id)).then(d => { const b = box.querySelector('.lv-endb'); if(b && d.exists() && !d.data().deleted) b.insertAdjacentHTML('afterbegin', '<button type="button" class="mt-btn p" data-lv="doc">게시된 회의록 보기</button>'); }).catch(() => {});
    }
    return;
  }
  if(awayMs(L) > GONE){ if(s.docKey !== 'gone'){ s.docKey = 'gone'; box.innerHTML = `<div class="lv-end"><b>작성자가 오래 자리를 비웠어요</b><span>작성자가 돌아와 이어 쓰면 다시 보여요.</span></div>`; s.root.querySelector('.lv-chips').innerHTML = ''; } return; }
  const B = s.body, cu = curOf(s);
  if(!B || !B.data){ if(s.docKey !== 'wait'){ s.docKey = 'wait'; box.innerHTML = '<div class="lv-wait">작성자가 쓰는 내용을 기다리는 중…</div>'; } return; }
  const key = (B.atMs || 0) + '|' + cu;
  if(s.docKey === key) return; s.docKey = key;
  const open = [...box.querySelectorAll('.lv-rx.open')].map(x => x.dataset.rxt);      // 열어 둔 이모지 고르기는 그대로
  const m = { ...B.data, id: s.id, org: L.org };
  box.innerHTML = C.renderDoc(m, { ...(s.ctx.SAFE || {}), files: Object.fromEntries((s.ctx.STORE && s.ctx.STORE.cache) || []) });
  const ts = topicsOf(s);
  box.querySelectorAll('.md-t[data-tid]').forEach(t => { if(t.dataset.tid === cu){ t.classList.add('lv-cur'); t.querySelector('.md-th').insertAdjacentHTML('beforeend', '<span class="lv-now">지금 쓰는 중</span>'); } t.insertAdjacentHTML('beforeend', `<div class="lv-rx no-gx${open.includes(t.dataset.tid) ? ' open' : ''}" data-rxt="${esc(t.dataset.tid)}"></div>`); });
  if(s.ctx.STORE) box.querySelectorAll('.md-ph[data-fid]').forEach(async ph => { try{ const src = await s.ctx.STORE.getImage(ph.dataset.fid); if(src && ph.isConnected){ const im = document.createElement('img'); im.src = src; im.alt = ''; ph.replaceWith(im); } }catch(e){} });
  s.root.querySelector('.lv-chips').innerHTML = ts.length > 1 ? ts.map((t, i) => `<button type="button" data-chip="${esc(t.id)}" class="${t.id === cu ? 'on' : ''}">${i + 1} ${esc(String(t.title || '주제').slice(0, 14))}</button>`).join('') : '';
  paintRx(s);
}
function paintRx(s){
  if(!s.root) return; const on = !!(s.live && s.live.on), cm = ops(s);
  s.root.querySelectorAll('.lv-rx[data-rxt]').forEach(el => {
    const tid = el.dataset.rxt, m = rxOf(s, tid), n = cm.filter(c => c.tid === tid).length, open = el.classList.contains('open');
    el.innerHTML = EMO.filter(e => m.has(e)).map(e => { const o = m.get(e); return `<button type="button" class="lv-chip${o.mine ? ' on' : ''}" data-rx="${e}" aria-pressed="${o.mine}" title="${esc(o.who.filter(Boolean).join(', '))}"${on ? '' : ' disabled'}>${e} <b>${o.n}</b></button>`; }).join('')
      + `<button type="button" class="lv-chip c" data-rxop="${esc(tid)}" aria-label="이 주제에 의견 남기기">💬 <b>${n}</b></button>`
      + (on ? `<button type="button" class="lv-chip add" data-rxadd aria-label="이모지 달기" aria-expanded="${open}">+</button><span class="lv-pick">${EMO.filter(e => !m.has(e)).map(e => `<button type="button" class="lv-chip" data-rx="${e}" aria-label="${e} 남기기">${e}</button>`).join('')}</span>` : '');
  });
}

/* 마치기 — 알림 문서를 끄고 본문을 지운다 (의견 · 이모지는 남김). 의견 수를 모르면 세어서 적는다 */
export async function endLive(ctx, id, nOp){
  const { db, FS } = ctx, col = liveCol(ctx.LEAD);
  try{
    if(typeof nOp !== 'number'){ try{ const q = await FS.getDocs(FS.collection(db, col, id, 'c')); nOp = q.docs.filter(d => !d.data().del).length; }catch(e){ nOp = 0; } }
    await FS.updateDoc(FS.doc(db, col, id), { on: false, endedAt: Date.now(), atMs: Date.now(), nOp: nOp | 0 });
    FS.deleteDoc(FS.doc(db, col, id, 'b', 'main')).catch(() => {});
    return true;
  }catch(e){ return false; }
}
/* 내가 켜 둔 회의 정리 — 임시 저장을 버렸을 때 · 오래(30분) 자리를 비웠을 때 */
export async function endMine(ctx, id){
  try{ const d = await ctx.FS.getDoc(ctx.FS.doc(ctx.db, liveCol(ctx.LEAD), id)); if(d.exists() && d.data().on && d.data().uid === ctx.CU.uid) return endLive(ctx, id); }catch(e){}
  return false;
}
export const gone = l => !!(l && l.on && awayMs(l) > GONE);

/* ═══ 쓰는 화면(편집기)에서 — 시작 · 내보내기 · 마치기 ═══ */
let W = null;
const wRef = () => W.X.FS.doc(W.X.db, liveCol(W.E.org === 'lead'), W.id);
const wBody = () => W.X.FS.doc(W.X.db, liveCol(W.E.org === 'lead'), W.id, 'b', 'main');
const wCtx = () => ({ db: W.X.db, FS: W.X.FS, C: W.X.C, CU: W.X.CU, LEAD: W.E.org === 'lead', toast: W.X.toast, canWrite: () => true });
export async function wInit(X, E, getData, root, onStart){
  wStop(); css();
  const w = W = { X, E, getData, root, onStart, id: E.id, on: false, other: '', busy: true };      // id 는 처음 것으로 굳힘 (쓰는 중에 편집기의 id 가 바뀌어도 같은 회의로) · 확인이 끝날 때까지 시작 단추는 잠깐 기다림
  wPaint();
  try{ const d = await X.FS.getDoc(wRef()); if(W !== w || !d.exists()) return; const L = d.data();
    if(L.on && L.uid === X.CU.uid){ if(awayMs(L) < RESUME){ w.org = L.org; w.startedAt = L.startedAt; w.title = L.title; wGo(); } else endLive(wCtx(), w.id); }
    else if(fresh(L)){ w.other = L.name || '다른 선생님'; wPaint(); }
  }catch(e){}
  finally{ w.busy = false; }
}
function wGo(){
  const w = W; w.on = true; w.fail = 0;
  w.s = connect(wCtx(), w.id, key => { if(W !== w) return; if(key === 'live' && w.s.live !== undefined && !(w.s.live && w.s.live.on && w.s.live.uid === w.X.CU.uid) && w.on){ const L2 = w.s.live, took = !!(L2 && L2.on); wClean(); if(took) w.other = L2.name || '다른 선생님'; w.X.toast(took ? '다른 작성자가 실시간 회의를 넘겨받았어요' : '실시간 회의가 끝났어요', 'ok'); } wPaint(); if(w.s && w.s.side) paintSide(w.s); });
  subAll(w.s); beat(w.s);
  w.hb = setInterval(() => { if(w.on) w.X.FS.updateDoc(wRef(), { hbMs: Date.now() }).catch(() => {}); }, HB);
  w.foc = e => { const et = e.target.closest && e.target.closest('.et'); if(et && et.dataset.tid && et.dataset.tid !== w.cur){ w.cur = et.dataset.tid; wTouch(); } };
  w.root.addEventListener('focusin', w.foc);
  wPush(); wPaint();
}
function wClean(){
  const w = W; if(!w) return; w.on = false;
  clearInterval(w.hb); clearTimeout(w.pt); w.pt = null;
  if(w.foc) w.root.removeEventListener('focusin', w.foc);
  if(w.s && S === w.s) disconnect(); w.s = null;
  document.querySelectorAll('.lv-wp').forEach(x => x.remove());
}
const within = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]);
export async function wStart(){
  const w = W; if(!w || w.on || w.busy) return;
  const X = w.X; w.busy = true;
  try{
    if(!w.other) w.id = w.E.id;
    const ref = wRef(), bref = wBody(), ctx = wCtx(), id = w.id;      // 기다리는 사이 편집기가 닫혀도 같은 문서로
    let prev = null; try{ const d = await within(X.FS.getDoc(ref), 9000); prev = d.exists() ? d.data() : null; }catch(e){}
    if(W !== w) return;
    if(prev && prev.uid !== X.CU.uid && fresh(prev)){ w.other = prev.name || '다른 선생님'; X.toast(`${w.other} 선생님이 이 회의록으로 실시간 회의 중이에요`, 'err'); return; }      // 다른 작성자가 하는 중
    w.other = '';
    const data = w.getData(), now = Date.now();
    if(prev && prev.org !== data.org){ X.toast('이 회의록은 다른 기관으로 실시간 회의를 한 적이 있어요 — 기관을 바꿔서는 다시 열 수 없어요', 'err'); return; }
    if(bytes(data) > MAXB){ X.toast('회의록이 너무 커서 실시간으로 보여 줄 수 없어요 — 큰 표 · 문서를 나눠 주세요', 'err'); return; }
    if(!confirm('실시간 회의를 시작할까요?\n\n이 회의록을 볼 수 있는 선생님들이 지금 쓰는 내용을 바로 보고, 주제마다 이모지 · 의견을 남길 수 있어요.\n본문은 작성자만 써요. «회의 마치기»나 «게시»를 누르면 끝나요.')) return;
    const et = document.activeElement && document.activeElement.closest && document.activeElement.closest('.et'); w.cur = (et && et.dataset.tid) || (data.topics[0] && data.topics[0].id) || '';
    w.title = String(X.C.titleOf(data) || '').slice(0, 200);
    await within(X.FS.setDoc(ref, { meetingId: id, org: data.org, book: w.E.org === 'lead' ? 'lead' : '', uid: X.CU.uid, name: X.CU.name || '', on: true, isNew: !!w.E.isNew,
      startedAt: now, endedAt: 0, title: w.title, date: data.date || '', atMs: now, hbMs: now, nOp: 0 }), 12000);
    try{ await within(X.FS.setDoc(bref, { uid: X.CU.uid, data, cur: w.cur, atMs: now }), 12000); }
    catch(e){ endLive(ctx, id, 0); throw e; }      // 본문을 못 올렸으면 켜 둔 것도 거둠
    if(W !== w){ endLive(ctx, id, 0); return; }      // 그 사이 편집기를 닫았으면 열어 두지 않음
    w.org = data.org; w.startedAt = now; w.pAt = now;
    if(typeof X.log === 'function'){ try{ X.log('실시간 회의 시작', { ...data, id }); }catch(e){} }
    wGo(); X.toast('실시간 회의를 시작했어요 — 목록 위에 알림이 떠요', 'ok'); if(typeof w.onStart === 'function'){ try{ w.onStart(); }catch(e){} }
  }catch(e){ X.toast(e && e.code === 'permission-denied' ? '실시간 회의를 시작하지 못했어요 — 보안 규칙 v77 게시 뒤에 돼요' : '실시간 회의를 시작하지 못했어요 — 인터넷을 확인해 주세요', 'err'); }
  finally{ w.busy = false; if(W === w) wPaint(); }
}
/* 글이 바뀔 때마다 — 2.5초에 한 번만 내보낸다 (앞의 것이 아직 가는 중이면 끝난 뒤에 한 번 더) */
export function wTouch(){ const w = W; if(!w || !w.on || w.pt) return; w.pt = setTimeout(() => { w.pt = null; wPush(); }, Math.max(500, PUSH - (Date.now() - (w.pAt || 0)))); }
async function wPush(){
  const w = W; if(!w || !w.on || !w.root.querySelector('.ed')) return;
  if(w.pushing){ w.again = true; return; }
  let data; try{ data = w.getData(); }catch(e){ return; }
  if(data.org !== w.org){ w.X.toast('기관을 바꿔서 실시간 회의를 마쳤어요 — 이 회의록으로는 다시 열 수 없어요', 'err'); return wEnd('org'); }
  if(bytes(data) > MAXB){ if(!w.big){ w.big = true; w.X.toast('회의록이 너무 커져서 실시간 화면이 멈췄어요 — 큰 표 · 문서를 나눠 주세요', 'err'); } return; }
  w.big = false; w.pAt = Date.now(); w.pushing = true;
  try{
    await within(w.X.FS.setDoc(wBody(), { uid: w.X.CU.uid, data, cur: w.cur || '', atMs: w.pAt }), 12000);
    w.fail = 0;
    const title = String(w.X.C.titleOf(data) || '').slice(0, 200);
    if(W === w && w.on && title !== w.title){ w.title = title; w.X.FS.updateDoc(wRef(), { title, date: data.date || '', hbMs: Date.now() }).catch(() => {}); }      // 알림 문서는 제목이 바뀔 때만
  }catch(e){ if(++w.fail === 3 && W === w) w.X.toast('실시간 화면에 내보내지 못하고 있어요 — 인터넷을 확인해 주세요 (쓰는 내용은 임시 저장돼요)', 'err'); }
  finally{ w.pushing = false; if(w.again){ w.again = false; if(W === w) wTouch(); } }
}
/* 마치기 — «회의 마치기» · 게시 · 버리기 (기다리지 않아도 되게 — 화면은 바로 정리) */
export async function wEnd(why){
  const w = W; if(!w || !w.on) return;
  const X = w.X, ctx = wCtx(), id = w.id, nOp = w.s ? ops(w.s).length : 0; wClean(); wPaint();
  if(typeof X.log === 'function'){ try{ X.log('실시간 회의 마침', { id, org: w.org, date: w.E.date, title: w.E.title, type: w.E.type }, { detail: why === 'pub' ? '게시하며' : why === 'drop' ? '버리며' : why === 'org' ? '기관을 바꿔서' : '' }); }catch(e){} }
  if(!why) X.toast('실시간 회의를 마쳤어요 — 회의록은 «게시»해야 모두에게 보여요', 'ok');
  await endLive(ctx, id, nOp);
}
/* 편집기를 떠날 때 — 회의는 켜 둔 채 손만 뗀다 (다시 들어오면 이어짐) */
export function wStop(){ if(W){ wClean(); W = null; } }
export const wOn = () => !!(W && W.on);
export function wPaint(){
  const w = W, el = w && w.root.querySelector('#ed-lvw'); if(!el) return;
  if(w.other){ el.innerHTML = `<button type="button" class="mt-btn lv-ed o" data-e="live" title="다른 작성자가 이 회의록으로 실시간 회의를 하고 있어요 — 끝났으면 눌러서 다시 확인해요"><i></i>${esc(w.other)} 실시간 회의 중</button>`; return; }
  if(!w.on){ el.innerHTML = `<button type="button" class="mt-btn lv-go" data-e="live" title="참석자가 쓰는 내용을 바로 보고 이모지 · 의견을 남겨요 (본문은 작성자만)"><i class="lv-dot"></i><span class="lb"> 실시간 회의</span></button>`; return; }
  const s = w.s, n = s ? alive(s).filter(p => p.id !== w.X.CU.uid).length : 0, all = s ? ops(s) : [], nw = all.filter(c => c.uid !== w.X.CU.uid && (c.atMs || 0) > s.seen).length;
  el.innerHTML = `<span class="lv-ed"><i></i>실시간<span class="lb"> · 보는 사람 ${n}</span></span><button type="button" class="mt-btn lv-opb${nw ? ' new' : ''}" data-e="liveops" aria-label="의견 ${all.length}개${nw ? ` · 새 의견 ${nw}개` : ''}">💬 <b>${all.length}</b>${nw ? '<u></u>' : ''}</button><button type="button" class="mt-btn" data-e="liveend">회의 마치기</button>`;
}
/* 쓰는 화면의 의견 창 (오른쪽 아래에 뜸) */
export function wOps(){
  const w = W; if(!w || !w.on || !w.s) return;
  const old = document.querySelector('.lv-wp'); if(old){ old.remove(); w.s.side = null; return; }
  const p = document.createElement('aside'); p.className = 'lv-wp lv-side'; p.setAttribute('aria-label', '회의 중 의견');
  p.innerHTML = `<div class="lv-wph"><b>회의 중 의견</b><button type="button" class="lv-x" data-wpx aria-label="닫기">닫기</button></div>${sideHTML()}`;
  document.body.appendChild(p);
  p.querySelector('[data-wpx]').onclick = () => { p.remove(); w.s.side = null; w.s.seen = Date.now(); wPaint(); };
  w.s.seen = Date.now(); bindSide(w.s, p); wPaint();
}

/* ═══ 목록 위 알림 띠 ═══ */
export function watchLives(ctx, orgs, cb){
  const { db, FS } = ctx, col = liveCol(ctx.LEAD), parts = {};
  const out = () => cb(Object.values(parts).flat());
  const uns = orgs.map(o => FS.onSnapshot(FS.query(FS.collection(db, col), FS.where('org', '==', o), FS.where('on', '==', true)), q => { parts[o] = q.docs.map(d => ({ id: d.id, ...d.data() })); out(); }, e => { parts[o] = []; out(); }));
  return () => uns.forEach(u => { try{ u(); }catch(e){} });
}
export function livesHTML(list, me, orgName){
  css();
  return (list || []).filter(l => fresh(l)).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0)).map(l => `<button type="button" class="lv-ban" data-live="${esc(l.id)}"${l.uid === me ? ` data-mine="${l.isNew ? 'new' : 'old'}"` : ''}>
    <span class="lv-pill"><i></i>실시간 회의 중</span><span class="lv-bt"><b>${esc(l.title || '회의')}</b><small>${esc(orgName ? orgName(l.org) : '')}${orgName && orgName(l.org) ? ' · ' : ''}작성자 ${esc(l.name || '')} · ${minsOf(l.startedAt)}분째</small></span>
    <u>${l.uid === me ? '이어서 쓰기' : '들어가기'} ›</u></button>`).join('');
}

function css(){
  if(document.getElementById('lv-css')) return;
  const st = document.createElement('style'); st.id = 'lv-css'; st.textContent = CSS_TXT; document.head.appendChild(st);
}
const CSS_TXT = `
.lv{--lv-g:var(--brand,#00704A);--lv-red:#D93025;display:flex;flex-direction:column;gap:12px}
.lv-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:44px}
.lv-tt b{font-size:18px;font-weight:800;color:var(--ink)}
.lv-pill{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border-radius:999px;background:#FBE9E7;color:#B3261E;font-size:13px;font-weight:800;white-space:nowrap}
.lv-pill[hidden]{display:none}
.lv-pill i,.lv-ed i,.lv-dot{width:8px;height:8px;border-radius:50%;background:#D93025;display:inline-block;animation:lv-pulse 1.6s infinite;flex:none}
.lv-pill.off{background:var(--bg,#F2F0EB);color:var(--ink-2)}
@keyframes lv-pulse{0%,100%{opacity:1}50%{opacity:.35}}
.lv-who{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink-2)}
.lv-avs{display:flex}.lv-avs .lv-av{margin-left:-8px;border:2px solid var(--surface,#fff)}.lv-avs .lv-av:first-child{margin-left:0}
.lv-av{width:32px;height:32px;flex:none;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#1E3932}
.lv-av.w{box-shadow:0 0 0 2px var(--lv-g)}.lv-av.more{background:#1E3932;color:#fff}
.lv-chips{display:none;gap:6px;overflow-x:auto;padding-bottom:2px}
.lv-chips button{flex:none;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer}
.lv-chips button.on{border-color:var(--lv-g);color:var(--lv-g)}
.lv-cols{display:flex;gap:16px;align-items:flex-start}
.lv-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}
.lv-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;color:var(--ink-2);min-height:26px}
.lv-wrc{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:999px;background:var(--mint,#D4E9E2);color:#1E3932;font-weight:800}
.lv-ing{display:inline-flex;align-items:center;gap:6px;color:var(--ink);font-weight:700;margin-left:auto}.lv-ing svg{color:var(--lv-g)}
.lv-away{color:#8A5A00;font-weight:700;margin-left:auto}
.lv-paper{--ink:#1F2320;--ink-2:#4B5A55;--ink-3:#6B7773;--line:#DDD9CE;--surface:#fff;--bg:#F2F0EB;--mint:#D4E9E2;background:#fff;color:#1F2320;border:1px solid #DDD9CE;border-radius:14px;box-shadow:0 1px 3px rgba(30,57,50,.08);padding:22px 26px;min-height:240px;overflow-wrap:anywhere}
.lv-doc .md-t{border-radius:12px;padding:8px 12px;margin-left:-12px;margin-right:-12px;transition:background .3s,box-shadow .3s;scroll-margin:90px}
.lv-doc .md-t.lv-cur{background:rgba(0,112,74,.06);box-shadow:0 0 0 2px var(--lv-g)}
.lv-now{margin-left:8px;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;background:var(--lv-g);color:#fff;font-size:11.5px;font-weight:800;white-space:nowrap}
.lv-rx{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
.lv-chip{height:30px;min-width:30px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:var(--bg,#F2F0EB);color:var(--ink);font:inherit;font-size:13px;display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.lv-chip:active{transform:scale(.96)}.lv-chip.on{background:var(--mint,#D4E9E2);border-color:var(--lv-g);color:#1E3932}.lv-chip.c{background:var(--surface)}
.lv-chip.add{border-style:dashed;background:var(--surface);color:var(--ink-2);justify-content:center;padding:0;width:30px;font-size:16px}
.lv-chip[disabled]{cursor:default;opacity:.8}
.lv-pick{display:none;gap:6px}.lv-rx.open .lv-pick{display:inline-flex;flex-wrap:wrap}
.lv-lock{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--bg,#F2F0EB);border:1px solid var(--line);font-size:13px;color:var(--ink-2)}
.lv.ended .lv-lock,.lv.ended .lv-meta .lv-ing{display:none}
.lv-wait,.lv-end{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:48px 12px;color:var(--ink-2);font-size:14px}
.lv-end b{font-size:17px;color:var(--ink)}.lv-endb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px}
.lv-side{width:360px;flex:none;background:var(--surface,#fff);border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 3px rgba(30,57,50,.08);display:flex;flex-direction:column;position:sticky;top:76px;max-height:calc(100vh - 100px);overflow:hidden}
.lv-tabs{display:flex;padding:6px 10px 0;border-bottom:1px solid var(--line)}
.lv-tabs button{flex:1;height:40px;border:0;border-bottom:2px solid transparent;background:none;font:inherit;font-size:14px;font-weight:700;color:var(--ink-2);cursor:pointer}
.lv-tabs button.on{border-bottom-color:var(--lv-g);color:var(--ink)}
.lv-ops{flex:1;min-height:140px;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:12px}
.lv-op{display:flex;gap:10px}.lv-ob{flex:1;min-width:0}
.lv-oh{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--ink)}.lv-oh span{color:var(--ink-3);font-size:12px}
.lv-oh i{font-style:normal;height:20px;padding:0 6px;border-radius:6px;font-size:11px;font-weight:800;display:inline-flex;align-items:center}
.lv-wr{background:var(--mint,#D4E9E2);color:#1E3932}.lv-qq{background:#FFF4D6;color:#7A5200}
.lv-x{margin-left:auto;border:0;background:none;color:var(--ink-3);font:inherit;font-size:12px;text-decoration:underline;cursor:pointer;padding:4px}
.lv-ot{display:inline-block;margin-top:3px;border:0;background:none;padding:0;font:inherit;font-size:12px;font-weight:700;color:var(--ink-2);text-decoration:underline;text-underline-offset:2px;cursor:pointer;text-align:left}
.lv-tx{font-size:14px;line-height:1.55;color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere;margin-top:2px}
.lv-op.wr .lv-tx{background:rgba(0,112,74,.07);border-radius:10px;padding:6px 10px}
.lv-none{margin:auto;display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--ink-3);font-size:13px;text-align:center;padding:20px 0}
.lv-cmp{border-top:1px solid var(--line);padding:10px 12px;display:flex;flex-direction:column;gap:8px}
.lv-cmp.off{opacity:.55}
.lv-tsel{height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:13px;font-weight:700;padding:0 8px;min-width:0;width:100%}
.lv-emo{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.lv-emo button{height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:17px;cursor:pointer}
.lv-emo button.on{background:var(--mint,#D4E9E2);border-color:var(--lv-g)}.lv-emo button:active{transform:scale(.95)}
.lv-in{display:flex;gap:8px;align-items:center}
.lv-q{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:700;color:var(--ink-2);white-space:nowrap;cursor:pointer}
.lv-q input{width:16px;height:16px}
.lv-txt{flex:1;min-width:0;height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:0 12px;font:inherit;font-size:14px}
.lv-ban{width:100%;display:flex;align-items:center;gap:12px;padding:12px 16px;margin:0 0 10px;border-radius:14px;border:1px solid #F3C5BF;background:var(--surface,#fff);box-shadow:0 1px 3px rgba(30,57,50,.08);font:inherit;text-align:left;cursor:pointer;color:var(--ink)}
.lv-ban:hover{border-color:#D93025}.lv-bt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.lv-bt b{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lv-bt small{font-size:12.5px;color:var(--ink-2)}
.lv-ban u{text-decoration:none;font-size:13px;font-weight:800;color:var(--brand,#00704A);white-space:nowrap}
.lv-ed{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 12px;border-radius:10px;background:#FBE9E7;color:#B3261E;font-size:13px;font-weight:800;white-space:nowrap}
.lv-ed.o{background:var(--bg,#F2F0EB);color:var(--ink-2)}
#ed-lvw{display:inline-flex;align-items:center;gap:6px}
.lv-opb{position:relative}.lv-opb u{position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:#D93025}
.lv-wp{position:fixed;right:16px;bottom:16px;z-index:60;width:min(360px,calc(100vw - 32px));height:min(520px,calc(100vh - 120px));top:auto;max-height:none;box-shadow:0 12px 32px rgba(30,57,50,.22)}
.lv-wph{display:flex;align-items:center;padding:10px 14px 0;font-size:14px;color:var(--ink)}
@media (max-width:900px){
  .lv-cols{flex-direction:column}.lv-side{width:100%;position:static;max-height:none;overflow:visible}
  .lv-ops{max-height:320px}.lv-chips{display:flex}
  .lv-side:not(.lv-wp) .lv-cmp{order:1;border-top:0;border-bottom:1px solid var(--line)}.lv-side:not(.lv-wp) .lv-ops{order:2;min-height:80px}
  .lv-paper{padding:16px 16px}.lv-emo button{height:44px;font-size:20px}.lv-txt,.lv-tsel{height:44px;font-size:15px}.lv-chip{height:34px}
  .lv-ing,.lv-away{margin-left:0}.lv-top .lb{display:none}
}
@media (prefers-reduced-motion: reduce){.lv-pill i,.lv-ed i,.lv-dot{animation:none}.lv-doc .md-t{transition:none}}
`;
