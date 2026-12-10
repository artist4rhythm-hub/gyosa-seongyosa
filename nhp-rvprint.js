/* ═══════════════════════════════════════════════════════════
   🖨 nhp-rvprint.js — 나학평 «검토용 출력» (v255 · v256 칸 묶음 · 학생 골라 뽑기)
   · 선생님이 맡은 칸(내가 쓸 칸) · 내 차례로 온 칸(내가 검토할 칸)만 — 다른 선생님 칸은 나오지 않음
   · 모양 두 가지
       A 칸마다 — 한 칸(과목 · 반)에 그 칸 학생을 줄줄이 (회의 · 검토용 · 종이 적게)
       B 학생마다 — 실제 나학평 모양 그대로, 고른 칸만 (표지 · 다른 칸 · 확인 칸 없음)
   · 모든 쪽에 흐린 «검토용» 글씨 + 위 오른쪽 «검토용 · 승인 전 · 학부모 배부 금지» 띠 — 학부모 원본과 섞이지 않게
   · 읽기만 함 (입력 · 상태는 바꾸지 않음)
   ═══════════════════════════════════════════════════════════ */
const MARK = '검토용';
const BAND = '검토용 · 승인 전 · 학부모 배부 금지';
const BAND_DONE = '검토용 · 학부모 배부 금지';      // 고른 칸이 모두 승인된 쪽
/* 칸 이름 — 교과는 이름 그대로(«영어 (초급)» 괄호도) · 담임 칸은 «출결 (…)» 설명 괄호를 뺌 */
const lab = (A, s) => { const t = A.subLabel(s) || s.name || ''; return s.kind === 'subj' ? t : t.replace(/\s*\(.*\)$/, ''); };

/* 칸 목록 — mine 내가 맡은 칸 · turn 지금 내 차례(검토 · 최종 승인)로 온 칸 */
export function lists(A){
  const uid = A.CU && A.CU.uid;
  const live = (A.SUBS || []).filter(s => !s.removed);
  const mine = live.filter(s => (s.teacherUids || []).includes(uid));
  const turn = live.filter(s => (s.state === 'review' || s.state === 'final') && (s.turn || []).includes(uid) && !mine.includes(s));
  return { mine, turn };
}
/* 이 선생님이 검토용으로 뽑을 수 있는 칸인지 (맡은 칸 · 내 차례 칸) */
export function canPrint(A, s){
  if(!s || s.removed) return false;
  const L = lists(A);
  return L.mine.includes(s) || L.turn.includes(s);
}

const secOfStu = (A, sid) => ((A.TERM && A.TERM.sections) || []).find(x => (x.students || []).includes(sid)) || null;
const gradeNo = (A, s) => { const sec = s.grp ? null : A.secOf(s.secId); return (sec && sec.gradeNo) || (s.grp ? 98 : 99); };
const sortSubs = (A, arr) => arr.slice().sort((a, b) => gradeNo(A, a) - gradeNo(A, b) || (a.order || 0) - (b.order || 0) || String(a.name || '').localeCompare(String(b.name || ''), 'ko'));

/* 블록 안의 id 를 학생마다 다르게 (한 문서에 같은 칸이 여러 번 들어가므로) */
function reId(x, sfx){
  if(Array.isArray(x)) return x.map(v => reId(v, sfx));
  if(x && typeof x === 'object'){ const o = {}; for(const k in x) o[k] = (k === 'id' || k === 'tid') && typeof x[k] === 'string' ? x[k] + '~' + sfx : reId(x[k], sfx); return o; }
  return x;
}

/* keep: 지금 열려 있는 칸 — 화면의 입력(저장 대기 중인 것 포함)을 그대로 씀 (새로 읽어 덮지 않음) */
async function loadEntries(A, subs, keep){
  const ids = new Set(); keep = new Set(keep || []);
  subs.forEach(s => { ids.add(s.id); (A.jointIds ? A.jointIds(s) : []).forEach(j => ids.add(j)); });
  await Promise.all([...ids].map(id => A.getEntry(id, !(keep.has(id) && A.ENT[id]))));
  const out = {}; subs.forEach(s => { out[s.id] = A.ENT[s.id]; });
  return out;
}
const rep = (A, C, sec, sid, subs, entries) => C.buildReport({ term: A.TERM, sec, stu: { id: sid, name: A.stuName(sid), studentNo: (A.STU[sid] || {}).studentNo }, subs, entries, lists: A.LISTS, staffName: A.staffName, actGroupOf: A.actGroupOf, jointFor: A.jointParts, showIx: true });
const today = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()}`; };
const tNames = (A, s) => (s.teacherUids || []).map(u => A.staffName(u)).filter(Boolean).join(', ');

/* A 칸마다 — 칸 하나 = 문서 하나 (학생 줄줄이) */
export async function pagesByCell(A, C, subs, entries, step, only){
  const sets = [];
  const themed = A.design().inner !== 'old';      // A · C 속지는 칸마다 번호(01 02 …)를 스스로 붙임
  for(let n = 0; n < subs.length; n++){
    const s = subs[n];
    const sids = A.subStudents(s).filter(id => !only || only.has(id));
    const where = A.whereOf(s);
    const label = lab(A, s);
    const ent = (entries[s.id] && entries[s.id].rows) || {};
    step && step(n + 1, subs.length, label);
    const blocks = [{ id: 'rv_h', k: 'sec', h: { t: 'fixed', x: `${label} · ${where}${tNames(A, s) ? ' — ' + tNames(A, s) : ''} · ${C.stateOf(s).ko}${only ? ` · 고른 학생 ${sids.length}명` : ''}` }, tables: [] }];
    sids.forEach((sid, i) => {
      const sec = s.grp ? secOfStu(A, sid) : A.secOf(s.secId);
      let bs = [];
      try{ bs = rep(A, C, sec, sid, [s], entries).blocks.filter(b => b.k !== 'sec'); }catch(e){ console.warn('검토용 출력', e); }
      const head = { t: 'fixed', x: themed ? A.stuName(sid) : `${i + 1}. ${A.stuName(sid)}` };
      if(!bs.length){ blocks.push({ id: 'rv_' + i, k: 'stu', h: head, tables: [], notes: [{ p: (ent[sid] && ent[sid].off) ? '(이 칸 출력에서 뺀 학생)' : '(아직 입력 없음)' }] }); return; }
      bs.forEach((b, j) => { const x = reId(b, i + '_' + j); blocks.push(Object.assign(x, { k: 'stu', h: j ? x.h : head })); });
    });
    if(!sids.length) blocks.push({ id: 'rv_none', k: 'stu', h: { t: 'fixed', x: '학생 없음' }, tables: [], notes: [{ p: '이 칸에 든 학생이 없어요.' }] });
    const doc = { v: 1, lang: 'ko', termId: A.TERM && A.TERM.id, sid: '', cover: { term: C.termLabel(A.TERM), cls: where, grade: '', name: `${label} 검토용`, no: '' }, blocks };
    const fin = s.state === 'done';
    sets.push(await A.pagesOf(doc, { cover: false, draft: !fin, sign: null, noStrip: true, mark: MARK, markBand: fin ? BAND_DONE : BAND, footR: `${label} · ${where} · 검토용 ${today()}` }));
  }
  return sets;
}

const NOSEC = { id: '_nosec', name: '반 없음', gradeNo: 999, students: [] };
/* B 학생마다 — 반마다 학생 한 명씩, 고른 칸만 */
export async function pagesByStudent(A, C, subs, entries, step, only){
  const bySec = new Map();
  subs.forEach(s => {
    const sids = A.subStudents(s).filter(id => !only || only.has(id));
    sids.forEach(sid => { const sec = (s.grp ? secOfStu(A, sid) : A.secOf(s.secId)) || NOSEC;      // 반에 없는 학생(조별 칸)도 빠지지 않게
      if(!bySec.has(sec.id)) bySec.set(sec.id, { sec, sids: new Set(), subs: new Set() });
      const g = bySec.get(sec.id); g.sids.add(sid); g.subs.add(s); });
  });
  const groups = [...bySec.values()].sort((a, b) => (a.sec.gradeNo || 99) - (b.sec.gradeNo || 99));
  const total = groups.reduce((t, g) => t + g.sids.size, 0);
  const sets = []; let k = 0;
  for(const g of groups){
    const order = (g.sec.students || []).filter(id => g.sids.has(id));
    [...g.sids].forEach(id => { if(!order.includes(id)) order.push(id); });
    order.sort((a, b) => String((A.STU[a] || {}).studentNo || 'z').localeCompare(String((A.STU[b] || {}).studentNo || 'z')));
    const ss = [...g.subs];
    for(const sid of order){
      step && step(++k, total, A.stuName(sid));
      const doc = rep(A, C, g.sec === NOSEC ? null : g.sec, sid, ss, entries);
      if(!doc.blocks.length) doc.blocks.push({ id: 'rv_e', k: 'stu', h: { t: 'fixed', x: A.stuName(sid) }, tables: [], notes: [{ p: '(고른 칸에 아직 입력 없음)' }] });
      const fin = ss.every(s => s.state === 'done');
      sets.push(await A.pagesOf(doc, { cover: false, draft: !fin, sign: null, mark: MARK, markBand: fin ? BAND_DONE : BAND, footR: `${A.stuName(sid)} · 검토용 ${today()}` }));
    }
  }
  return sets;
}

/* 고르기 창 — opt.only: [칸 id] 이 칸만 골라 둠 · opt.set: 'mine' | 'turn'
   v256: ① 칸 탭 — 과목별 · 반별로 묶어 접고 펴기, 묶음 머리 체크 한 번 = 그 묶음 칸 전부
         ② 학생 탭 — 모든 학생 / 골라서 (반마다 모두 · 비우기, 이름 찾기) */
const grpKey = (A, C, s, by) => by === 'sec'
  ? (s.grp ? 'g:' + (s.grp.setName || '조 편성') : 's:' + (s.secId || ''))
  : 'n:' + lab(A, s);
const grpName = (A, C, s, by) => by === 'sec' ? (s.grp ? `${s.grp.setName || '조 편성'} (조별)` : (C.secLabel(A.secOf(s.secId)) || '반 없음')) : lab(A, s);
export function groupCells(A, C, arr, by){
  const m = new Map();
  arr.forEach(s => { const k = grpKey(A, C, s, by); if(!m.has(k)) m.set(k, { k, name: grpName(A, C, s, by), subs: [] }); m.get(k).subs.push(s); });
  return [...m.values()];      // arr 가 이미 학년 · 순서대로 → 묶음도 그 순서
}
/* 고른 칸의 학생 — 반마다 (조별 칸 학생은 그 학생의 반, 반이 없으면 «반 없음») */
export function studentsBySec(A, subs){
  const m = new Map();
  subs.forEach(s => A.subStudents(s).forEach(sid => {
    const sec = (s.grp ? secOfStu(A, sid) : A.secOf(s.secId)) || NOSEC;
    if(!m.has(sec.id)) m.set(sec.id, { sec, sids: new Set() });
    m.get(sec.id).sids.add(sid);
  }));
  const no = id => String((A.STU[id] || {}).studentNo || 'z');
  return [...m.values()].sort((a, b) => (a.sec.gradeNo || 99) - (b.sec.gradeNo || 99) || String(a.sec.name || '').localeCompare(String(b.sec.name || ''), 'ko'))
    .map(g => ({ sec: g.sec, sids: [...g.sids].sort((a, b) => no(a).localeCompare(no(b)) || A.stuName(a).localeCompare(A.stuName(b), 'ko')) }));
}

export function open(A, C, P, opt){
  opt = opt || {};
  const esc = C.esc;
  if(!A.TERM){ A.toast('학기를 먼저 골라 주세요.', 'err'); return; }
  const L = lists(A);
  const mine = sortSubs(A, L.mine), turn = sortSubs(A, L.turn);
  if(!mine.length && !turn.length){ A.toast('검토용으로 뽑을 칸이 없어요 — 내가 맡은 칸이나 내 차례로 온 칸만 뽑을 수 있어요.', 'err'); return; }
  const only = opt.only ? new Set(opt.only) : null;
  const on = s => only ? only.has(s.id) : (opt.set === 'turn' ? turn.includes(s) : mine.includes(s));
  /* 상태 — 화면을 다시 그려도 그대로 */
  const PICK = new Set([...mine, ...turn].filter(on).map(s => s.id));
  let BY = 'subj';
  const OPEN = new Set();      // 펼친 칸 묶음 (list:key)
  let SMODE = 'all';
  const SP = new Set();        // 골라 둔 학생
  const SOPEN = new Set();     // 펼친 반 묶음
  let Q = '';
  let TAB = 1;
  const total = mine.length + turn.length;
  const isOpen = (lk, g) => OPEN.has(lk + ':' + g.k);
  // 처음 — 골라 둔 칸이 든 묶음은 펼쳐 둠
  const seedOpen = () => { [['mine', mine], ['turn', turn]].forEach(([lk, arr]) => { if(total <= 8) groupCells(A, C, arr, BY).forEach(g => OPEN.add(lk + ':' + g.k)); });
    [['mine', mine], ['turn', turn]].forEach(([lk, arr]) => groupCells(A, C, arr, BY).forEach(g => { if(g.subs.some(s => PICK.has(s.id))) OPEN.add(lk + ':' + g.k); })); };
  seedOpen();

  const row = s => { const st = C.stateOf(s); const n = A.subStudents(s).length;
    const main = BY === 'sec' ? lab(A, s) : (s.grp ? A.whereOf(s) : (C.secLabel(A.secOf(s.secId)) || A.whereOf(s)));
    const side = BY === 'sec' && s.grp ? `<span>${esc(s.grp.name || '')}</span>` : '';
    return `<label class="rv-c${side ? '' : ' rv-c3'}"><input type="checkbox" data-rvs="${esc(s.id)}"${PICK.has(s.id) ? ' checked' : ''}><b>${esc(main)}</b>${side}<span class="ch ${st.k === 'done' ? 'ok' : st.k === 'redo' ? 'err' : 'warn'}">${esc(st.ko)}</span><small>${n}명</small></label>`; };
  const uid = 'rv' + Math.random().toString(36).slice(2, 8);
  const cellGroups = (arr, lk) => groupCells(A, C, arr, BY).map((g, gi) => {
    const op = isOpen(lk, g);
    const n = g.subs.filter(s => PICK.has(s.id)).length;
    const bid = `${uid}-${lk}-${gi}`;
    return `<div class="rv-sg" data-rvk="${esc(lk + ':' + g.k)}"><div class="rv-sgh"><input type="checkbox" data-rvgg="${esc(lk + ':' + g.k)}" aria-label="${esc(g.name)} 칸 모두"${n && n === g.subs.length ? ' checked' : ''}>
      <button type="button" class="rv-sgt" data-rvfold="${esc(lk + ':' + g.k)}" aria-expanded="${op}" aria-controls="${bid}"><b>${esc(g.name)}</b><small data-rvgn>${g.subs.length}칸${n ? ` · ${n}칸 고름` : ''}</small><span class="nh-sp"></span><span class="rv-fd">${op ? '접기 ▴' : '펼치기 ▾'}</span></button></div>
      <div class="rv-sgb" id="${bid}"${op ? '' : ' hidden'}>${g.subs.map(row).join('')}</div></div>`;
  }).join('');
  const list = (t, arr, k) => arr.length ? `<div class="rv-g"><div class="rv-gh"><b>${t}</b><small>${arr.length}칸</small><span class="nh-sp"></span><button class="nh-btn xs ghost" data-rvall="${k}">모두</button><button class="nh-btn xs ghost" data-rvnone="${k}">비우기</button></div><div data-rvg="${k}">${cellGroups(arr, k)}</div></div>` : '';
  const pane1 = () => `<div class="rv-by" role="group" aria-label="칸 묶기"><span>묶기</span><button type="button" class="rv-chip${BY === 'subj' ? ' on' : ''}" data-rvby="subj" aria-pressed="${BY === 'subj'}">과목별</button><button type="button" class="rv-chip${BY === 'sec' ? ' on' : ''}" data-rvby="sec" aria-pressed="${BY === 'sec'}">반별</button></div>
    ${list('✍️ 내가 맡은 칸', mine, 'mine')}${list('🧐 내가 검토할 칸', turn, 'turn')}`;

  const pickedSubs = () => [...mine, ...turn].filter(s => PICK.has(s.id));      // mine · turn 은 처음부터 내 칸만 (미리보기 때 canPrint 로 한 번 더)
  const secName = g => g.sec === NOSEC ? '반 없음' : C.secLabel(g.sec);
  const SEEN = new Set();      // 한 번 본 반 — 반이 두 개 이하면 처음에 펼쳐 둠 (그 뒤엔 접은 대로)
  const hitFn = () => { const q = Q.trim(); return sid => !q || A.stuName(sid).includes(q); };
  const listHTML = () => {
    const G = studentsBySec(A, pickedSubs());
    G.forEach(g => { if(!SEEN.has(g.sec.id)){ SEEN.add(g.sec.id); if(G.length <= 2) SOPEN.add(g.sec.id); } });
    const q = Q.trim(); const hit = hitFn();
    if(!G.length) return '<p class="nh-desc">먼저 ① 칸에서 칸을 골라 주세요.</p>';
    return G.map((g, gi) => {
      const ids = g.sids.filter(hit); if(!ids.length) return '';
      const n = g.sids.filter(id => SP.has(id)).length;
      const op = !!q || SOPEN.has(g.sec.id);
      const bid = `${uid}-s${gi}`;
      return `<div class="rv-sg" data-rvsk="${esc(g.sec.id)}"><div class="rv-sgh"><input type="checkbox" data-rvsg="${esc(g.sec.id)}" aria-label="${esc(secName(g))} 학생 모두${q ? ' (찾은 학생만)' : ''}"${n && n === g.sids.length ? ' checked' : ''}>
        <button type="button" class="rv-sgt" data-rvsfold="${esc(g.sec.id)}" aria-expanded="${op}" aria-controls="${bid}"><b>${esc(secName(g))}</b><small data-rvsn>${g.sids.length}명${n ? ` · ${n}명 고름` : ''}</small><span class="nh-sp"></span><span class="rv-fd">${op ? '접기 ▴' : '펼치기 ▾'}</span></button></div>
        <div class="rv-sgb rv-stus" id="${bid}"${op ? '' : ' hidden'}>${ids.map(sid => `<label><input type="checkbox" data-rvst="${esc(sid)}"${SP.has(sid) ? ' checked' : ''}><span>${esc(A.stuName(sid))}</span></label>`).join('')}</div></div>`;
    }).join('') || '<p class="nh-desc">찾는 이름이 없어요.</p>';
  };
  /* 학생 탭 — 위(모든 학생/골라서 · 찾기 칸)는 한 번만 만들고, 목록만 다시 그림 (한글 입력이 끊기지 않게) */
  const pane2 = `<div class="rv-seg" role="radiogroup" aria-label="학생"><label><input type="radio" name="rvsm" value="all" checked><span>모든 학생 (<b data-rvsa>0</b>명)</span></label><label><input type="radio" name="rvsm" value="pick"><span>골라서</span></label></div>
      <div data-rvstu hidden>
        <div class="rv-sq"><input type="search" class="nh-in" data-rvq placeholder="🔍 이름으로 찾기" aria-label="학생 이름으로 찾기" autocomplete="off"><button class="nh-btn xs ghost" data-rvsall>전부</button><button class="nh-btn xs ghost" data-rvsnone>비우기</button></div>
        <div data-rvsl></div></div>`;
  const modeBox = `<div class="rv-g"><div class="rv-gh"><b>모양</b></div>
      <label class="rv-m"><input type="radio" name="rvm" value="cell" checked><span><b>칸마다</b> — 한 칸에 학생을 줄줄이 <small>회의 · 검토할 때 · 종이 적게</small></span></label>
      <label class="rv-m"><input type="radio" name="rvm" value="stu"><span><b>학생마다</b> — 실제 나학평 모양 그대로 (고른 칸만) <small>학생 한 명씩 이어서</small></span></label></div>`;

  const m = A.modal('🖨 검토용 출력 <small style="font-weight:500;color:var(--sub,#667)">내 칸만 · 읽기만</small>', `
    <p class="nh-desc" style="margin-top:0">고른 칸만 뽑아요 — <b>다른 선생님 칸은 나오지 않아요.</b> 모든 쪽에 <b>«검토용 · 승인 전»</b> 표시가 붙어 학부모 원본과 섞이지 않아요.</p>
    <div class="rv-tabs" role="tablist"><button type="button" role="tab" id="${uid}-t1" aria-controls="${uid}-p1" class="rv-tab on" data-rvtab="1" aria-selected="true">① 칸 <small data-rvt1></small></button><button type="button" role="tab" id="${uid}-t2" aria-controls="${uid}-p2" class="rv-tab" data-rvtab="2" aria-selected="false" tabindex="-1">② 학생 <small data-rvt2></small></button></div>
    <div data-rvpane="1" role="tabpanel" id="${uid}-p1" aria-labelledby="${uid}-t1">${pane1()}</div>
    <div data-rvpane="2" role="tabpanel" id="${uid}-p2" aria-labelledby="${uid}-t2" hidden><div data-rvp2>${pane2}</div>${modeBox}</div>`,
    `<span class="nh-desc" style="margin:0" data-rvn></span><span class="nh-sp"></span><button class="nh-btn" data-x2>닫기</button><button class="nh-btn" data-rvnext>학생<span class="rv-wide"> 고르기</span> ▸</button><button class="nh-btn p" data-rvgo>👀 미리보기</button>`, 'rv-box');
  const box = m.box;
  let BUSY = false;      // 미리보기를 만드는 중 — 두 번 눌러도 한 번만
  const $ = q => box.querySelector(q);
  const allStu = subs => { const S = new Set(); (subs || pickedSubs()).forEach(s => A.subStudents(s).forEach(id => S.add(id))); return S; };
  const chosenStu = subs => { if(SMODE !== 'pick') return null; const S = allStu(subs); return new Set([...SP].filter(id => S.has(id))); };
  const picked = () => pickedSubs();
  const redraw1 = () => { $('[data-rvpane="1"]').innerHTML = pane1(); };
  const drawList = () => { $('[data-rvsl]').innerHTML = listHTML(); };
  const fillStu = () => box.querySelectorAll('[data-rvst]').forEach(i => { i.checked = SP.has(i.dataset.rvst); });      // 다시 그리지 않고 체크만 (누른 곳에 그대로 머묾)
  const mixed = (h, n, all) => { h.checked = n > 0 && n === all; h.indeterminate = n > 0 && n < all; h.setAttribute('aria-checked', h.indeterminate ? 'mixed' : String(h.checked)); };
  const sync = () => {
    const subs = picked(); const ch = chosenStu(subs); const all = allStu(subs).size;
    // 칸 묶음 머리 — 모두 · 일부(–) · 없음
    box.querySelectorAll('[data-rvk]').forEach(g => { const cs = [...g.querySelectorAll('[data-rvs]')]; const n = cs.filter(i => i.checked).length;
      mixed(g.querySelector('[data-rvgg]'), n, cs.length); g.querySelector('[data-rvgn]').textContent = `${cs.length}칸${n ? ` · ${n}칸 고름` : ''}`; });
    const SG = box.querySelector('[data-rvsk]') ? studentsBySec(A, subs) : [];
    box.querySelectorAll('[data-rvsk]').forEach(g => { const grp = SG.find(x => x.sec.id === g.dataset.rvsk); if(!grp) return;
      const n = grp.sids.filter(s => SP.has(s)).length; mixed(g.querySelector('[data-rvsg]'), n, grp.sids.length);
      g.querySelector('[data-rvsn]').textContent = `${grp.sids.length}명${n ? ` · ${n}명 고름` : ''}`; });
    $('[data-rvsa]').textContent = all;
    $('[data-rvt1]').textContent = subs.length ? `${subs.length}칸` : '';
    $('[data-rvt2]').textContent = ch ? `${ch.size}명 고름` : (all ? `모두 ${all}명` : '');
    const ok = subs.length && (!ch || ch.size);
    $('[data-rvn]').textContent = !subs.length ? '칸을 골라 주세요' : ch && !ch.size ? `${subs.length}칸 · 학생을 골라 주세요` : `${subs.length}칸 · 학생 ${ch ? ch.size + '명 고름' : all + '명'}`;
    $('[data-rvgo]').disabled = !ok;
    $('[data-rvnext]').style.display = TAB === 1 ? '' : 'none';
  };
  const tab = (n, focus) => { TAB = n; box.querySelectorAll('[data-rvtab]').forEach(b => { const on = b.dataset.rvtab === String(n); b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if(on && focus) b.focus(); });
    box.querySelectorAll('[data-rvpane]').forEach(p => { p.hidden = p.dataset.rvpane !== String(n); }); if(n === 2) drawList(); sync(); };
  box.addEventListener('change', e => {
    const t = e.target;
    if(t.matches('[data-rvs]')){ t.checked ? PICK.add(t.dataset.rvs) : PICK.delete(t.dataset.rvs); }
    else if(t.matches('[data-rvgg]')){ const g = t.closest('[data-rvk]'); g.querySelectorAll('[data-rvs]').forEach(i => { i.checked = t.checked; t.checked ? PICK.add(i.dataset.rvs) : PICK.delete(i.dataset.rvs); }); }
    else if(t.matches('[data-rvst]')){ t.checked ? SP.add(t.dataset.rvst) : SP.delete(t.dataset.rvst); }
    else if(t.matches('[data-rvsg]')){ const grp = studentsBySec(A, pickedSubs()).find(x => x.sec.id === t.dataset.rvsg);
      if(grp) grp.sids.filter(hitFn()).forEach(id => t.checked ? SP.add(id) : SP.delete(id));      // 찾는 중이면 찾은 학생만
      fillStu(); }
    else if(t.matches('[name=rvsm]')){ SMODE = t.value; $('[data-rvstu]').hidden = SMODE !== 'pick'; }
    sync();
  });
  const onSearch = el => { Q = el.value; drawList(); sync(); };
  box.addEventListener('input', e => { if(e.target.matches('[data-rvq]') && !e.isComposing) onSearch(e.target); });
  box.addEventListener('compositionend', e => { if(e.target.matches('[data-rvq]')) onSearch(e.target); });
  // 찾기 칸에서 Esc — 글자 조합 취소 · 찾기 지우기만 (창은 닫지 않음)
  box.addEventListener('keydown', e => {
    if(e.key === 'Escape' && (e.isComposing || (e.target.matches && e.target.matches('[data-rvq]')))){ e.stopPropagation(); if(!e.isComposing && e.target.value){ e.preventDefault(); e.target.value = ''; onSearch(e.target); } }
    if((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.matches && e.target.matches('[data-rvtab]')){ e.preventDefault(); tab(TAB === 1 ? 2 : 1, true); }
  }, true);
  box.addEventListener('click', async e => {
    const t = e.target.closest('[data-rvall],[data-rvnone],[data-x2],[data-rvgo],[data-rvby],[data-rvfold],[data-rvsfold],[data-rvtab],[data-rvnext],[data-rvsall],[data-rvsnone]'); if(!t) return;
    if(t.dataset.rvall || t.dataset.rvnone){ const k = t.dataset.rvall || t.dataset.rvnone; box.querySelectorAll(`[data-rvg="${k}"] [data-rvs]`).forEach(i => { i.checked = !!t.dataset.rvall; i.checked ? PICK.add(i.dataset.rvs) : PICK.delete(i.dataset.rvs); }); sync(); return; }
    if(t.dataset.rvby){ if(BY !== t.dataset.rvby){ BY = t.dataset.rvby; OPEN.clear(); seedOpen(); redraw1(); sync(); } return; }
    if(t.dataset.rvfold){ const k = t.dataset.rvfold; const b = t.closest('[data-rvk]').querySelector('.rv-sgb'); const op = b.hidden; op ? OPEN.add(k) : OPEN.delete(k); b.hidden = !op; t.setAttribute('aria-expanded', String(op)); t.querySelector('.rv-fd').textContent = op ? '접기 ▴' : '펼치기 ▾'; return; }
    if(t.dataset.rvsfold){ const k = t.dataset.rvsfold; const b = t.closest('[data-rvsk]').querySelector('.rv-sgb'); const op = b.hidden; op ? SOPEN.add(k) : SOPEN.delete(k); b.hidden = !op; t.setAttribute('aria-expanded', String(op)); t.querySelector('.rv-fd').textContent = op ? '접기 ▴' : '펼치기 ▾'; return; }
    if(t.dataset.rvtab){ tab(+t.dataset.rvtab); return; }
    if(t.hasAttribute('data-rvnext')){ tab(2); return; }
    if(t.hasAttribute('data-rvsall') || t.hasAttribute('data-rvsnone')){ const on = t.hasAttribute('data-rvsall'); const q = Q.trim();
      allStu().forEach(id => { if(q && !A.stuName(id).includes(q)) return; on ? SP.add(id) : SP.delete(id); }); fillStu(); sync(); return; }
    if(t.hasAttribute('data-x2')){ m.close(); return; }
    const subs = sortSubs(A, picked().filter(s => canPrint(A, s))); if(!subs.length || BUSY) return;
    const stu = chosenStu(); if(stu && !stu.size){ A.toast('학생을 골라 주세요.', 'err'); return; }
    BUSY = true; t.disabled = true;
    const mode = (box.querySelector('[name=rvm]:checked') || {}).value || 'cell';
    window.showLoading && showLoading('검토용 문서를 만드는 중…');
    try{
      const use = stu ? subs.filter(s => A.subStudents(s).some(id => stu.has(id))) : subs;      // 고른 학생이 없는 칸은 뺌
      const entries = await loadEntries(A, use, opt.keep);
      const step = (i, n, nm) => window.setLoadStep && setLoadStep(`만드는 중… ${i}/${n} ${nm || ''}`, Math.round(i / n * 100));
      const sets = mode === 'stu' ? await pagesByStudent(A, C, use, entries, step, stu) : await pagesByCell(A, C, use, entries, step, stu);
      window.hideLoading && hideLoading();
      const pages = sets.flat();
      if(!pages.length){ A.toast('뽑을 내용이 없어요.', 'err'); return; }
      // 읽기 실패는 빈 칸처럼 보임 — 저장된 줄 수(cnt)가 있는데 읽은 입력이 비면 알림
      const lost = use.filter(s => Number(s.cnt && s.cnt.done) > 0 && !Object.keys((entries[s.id] && entries[s.id].rows) || {}).length);
      if(lost.length) A.toast(`${lost.map(s => lab(A, s)).join(', ')} — 입력을 읽지 못했을 수 있어요. 인터넷을 확인하고 다시 해 주세요.`, 'err');
      show(A, C, P, sets, use, mode, stu);
    }catch(e){ window.hideLoading && hideLoading(); A.toast('검토용 문서를 만들지 못했어요 — ' + (A.errText ? A.errText(e) : (e.message || e)), 'err'); console.error(e); }
    finally{ BUSY = false; sync(); }
  });
  sync();
  return m;
}

/* 미리보기 — PDF · 인쇄 (출력 모양 고르기는 없음: 정해진 모양 그대로) */
function show(A, C, P, sets, subs, mode, stu){
  const pages = sets.flat();
  let nm = subs.length === 1 ? lab(A, subs[0]) + ' ' + A.whereOf(subs[0]) : `${subs.length}칸`;
  if(stu) nm += stu.size === 1 ? ' ' + A.stuName([...stu][0]) : ` 학생 ${stu.size}명`;
  const fin = subs.every(s => s.state === 'done');
  const m = A.modal(`🖨 검토용 — ${C.esc(nm)} <span class="ch warn">${fin ? '검토용' : '검토용 · 승인 전'}</span>`, `<div class="pv-bar"><button class="nh-btn sm g" data-x-pdf>📄 PDF 받기</button><button class="nh-btn sm" data-x-print>🖨 인쇄</button>
      <span class="nh-desc" style="margin:0">${mode === 'stu' ? '학생마다' : '칸마다'} · 학부모 배부 금지</span>
      <span class="nh-sp"></span><span class="nh-desc" style="margin:0">${pages.length}쪽</span>
      <select class="nh-sel" data-x-zoom style="height:32px"><option value="0.6">작게</option><option value="0.8" selected>보통</option><option value="1">크게</option></select></div>
    <div class="pv-pages"><div class="np-pages" style="--np-zoom:.8"></div></div>`, '', 'wide');
  const holder = m.box.querySelector('.np-pages');
  pages.forEach(p => holder.appendChild(p));
  if(innerWidth < 900){ holder.style.setProperty('--np-zoom', String(Math.max(0.35, (innerWidth - 60) / 794))); m.box.querySelector('[data-x-zoom]').style.display = 'none'; }
  m.box.querySelector('[data-x-zoom]').onchange = e => holder.style.setProperty('--np-zoom', e.target.value);
  const fname = ['나학평 검토용', C.termLabel(A.TERM), nm];
  m.box.querySelector('[data-x-print]').onclick = () => P.printPages(pages, fname);
  m.box.querySelector('[data-x-pdf]').onclick = async () => {
    window.showLoading && showLoading('PDF를 만드는 중…');
    try{ await P.pdfPages(sets, window.FN ? FN.make(fname, { ext: '.pdf' }) : '나학평 검토용.pdf', { onStep: (i, n) => window.setLoadStep && setLoadStep(`PDF ${i} / ${n}쪽`, Math.round(i / n * 100)) }); }
    catch(e){ A.toast('PDF를 만들지 못했어요 — ' + (e.message || e), 'err'); }
    window.hideLoading && hideLoading();
  };
  return m;
}
