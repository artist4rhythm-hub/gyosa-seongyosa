/* ═══════════════════════════════════════════════════════════
   🖨 nhp-rvprint.js — 나학평 «검토용 출력» (v255)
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
const rep = (A, C, sec, sid, subs, entries) => C.buildReport({ term: A.TERM, sec, stu: { id: sid, name: A.stuName(sid), studentNo: (A.STU[sid] || {}).studentNo }, subs, entries, lists: A.LISTS, staffName: A.staffName, actGroupOf: A.actGroupOf, jointFor: A.jointParts });
const today = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()}`; };
const tNames = (A, s) => (s.teacherUids || []).map(u => A.staffName(u)).filter(Boolean).join(', ');

/* A 칸마다 — 칸 하나 = 문서 하나 (학생 줄줄이) */
export async function pagesByCell(A, C, subs, entries, step){
  const sets = [];
  const themed = A.design().inner !== 'old';      // A · C 속지는 칸마다 번호(01 02 …)를 스스로 붙임
  for(let n = 0; n < subs.length; n++){
    const s = subs[n];
    const sids = A.subStudents(s);
    const where = A.whereOf(s);
    const label = lab(A, s);
    const ent = (entries[s.id] && entries[s.id].rows) || {};
    step && step(n + 1, subs.length, label);
    const blocks = [{ id: 'rv_h', k: 'sec', h: { t: 'fixed', x: `${label} · ${where}${tNames(A, s) ? ' — ' + tNames(A, s) : ''} · ${C.stateOf(s).ko}` }, tables: [] }];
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
export async function pagesByStudent(A, C, subs, entries, step){
  const bySec = new Map();
  subs.forEach(s => {
    const sids = A.subStudents(s);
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

/* 고르기 창 — opt.only: [칸 id] 이 칸만 골라 둠 · opt.set: 'mine' | 'turn' */
export function open(A, C, P, opt){
  opt = opt || {};
  const esc = C.esc;
  if(!A.TERM){ A.toast('학기를 먼저 골라 주세요.', 'err'); return; }
  const L = lists(A);
  const mine = sortSubs(A, L.mine), turn = sortSubs(A, L.turn);
  if(!mine.length && !turn.length){ A.toast('검토용으로 뽑을 칸이 없어요 — 내가 맡은 칸이나 내 차례로 온 칸만 뽑을 수 있어요.', 'err'); return; }
  const only = opt.only ? new Set(opt.only) : null;
  const on = s => only ? only.has(s.id) : (opt.set === 'turn' ? turn.includes(s) : mine.includes(s));
  const row = s => { const st = C.stateOf(s); const n = A.subStudents(s).length;
    return `<label class="rv-c"><input type="checkbox" data-rvs="${esc(s.id)}"${on(s) ? ' checked' : ''}><b>${esc(lab(A, s))}</b><span>${esc(A.whereOf(s))}</span><span class="ch ${st.k === 'done' ? 'ok' : st.k === 'redo' ? 'err' : 'warn'}">${esc(st.ko)}</span><small>${n}명</small></label>`; };
  const grp = (t, arr, k) => arr.length ? `<div class="rv-g"><div class="rv-gh"><b>${t}</b><small>${arr.length}칸</small><span class="nh-sp"></span><button class="nh-btn xs ghost" data-rvall="${k}">모두</button><button class="nh-btn xs ghost" data-rvnone="${k}">비우기</button></div><div data-rvg="${k}">${arr.map(row).join('')}</div></div>` : '';
  const m = A.modal('🖨 검토용 출력 <small style="font-weight:500;color:var(--sub,#667)">내 칸만 · 읽기만</small>', `
    <p class="nh-desc" style="margin-top:0">고른 칸만 뽑아요 — <b>다른 선생님 칸은 나오지 않아요.</b> 모든 쪽에 <b>«검토용 · 승인 전»</b> 표시가 붙어 학부모 원본과 섞이지 않아요.</p>
    ${grp('✍️ 내가 맡은 칸', mine, 'mine')}${grp('🧐 내가 검토할 칸', turn, 'turn')}
    <div class="rv-g"><div class="rv-gh"><b>모양</b></div>
      <label class="rv-m"><input type="radio" name="rvm" value="cell" checked><span><b>칸마다</b> — 한 칸에 학생을 줄줄이 <small>회의 · 검토할 때 · 종이 적게</small></span></label>
      <label class="rv-m"><input type="radio" name="rvm" value="stu"><span><b>학생마다</b> — 실제 나학평 모양 그대로 (고른 칸만) <small>학생 한 명씩 이어서</small></span></label></div>`,
    `<span class="nh-desc" style="margin:0" data-rvn></span><span class="nh-sp"></span><button class="nh-btn" data-x2>닫기</button><button class="nh-btn p" data-rvgo>👀 미리보기</button>`, 'rv-box');
  const box = m.box;
  let BUSY = false;      // 미리보기를 만드는 중 — 두 번 눌러도 한 번만
  const picked = () => [...box.querySelectorAll('[data-rvs]:checked')].map(i => A.subOf(i.dataset.rvs)).filter(s => s && canPrint(A, s));
  const count = () => { const n = picked().length; box.querySelector('[data-rvn]').textContent = n ? `${n}칸 골랐어요` : '칸을 골라 주세요'; box.querySelector('[data-rvgo]').disabled = !n; };
  box.addEventListener('change', count); count();
  box.addEventListener('click', async e => {
    const t = e.target.closest('[data-rvall],[data-rvnone],[data-x2],[data-rvgo]'); if(!t) return;
    if(t.dataset.rvall || t.dataset.rvnone){ const k = t.dataset.rvall || t.dataset.rvnone; box.querySelectorAll(`[data-rvg="${k}"] [data-rvs]`).forEach(i => { i.checked = !!t.dataset.rvall; }); count(); return; }
    if(t.hasAttribute('data-x2')){ m.close(); return; }
    const subs = sortSubs(A, picked()); if(!subs.length || BUSY) return;
    BUSY = true; t.disabled = true;
    const mode = (box.querySelector('[name=rvm]:checked') || {}).value || 'cell';
    window.showLoading && showLoading('검토용 문서를 만드는 중…');
    try{
      const entries = await loadEntries(A, subs, opt.keep);
      const step = (i, n, nm) => window.setLoadStep && setLoadStep(`만드는 중… ${i}/${n} ${nm || ''}`, Math.round(i / n * 100));
      const sets = mode === 'stu' ? await pagesByStudent(A, C, subs, entries, step) : await pagesByCell(A, C, subs, entries, step);
      window.hideLoading && hideLoading();
      const pages = sets.flat();
      if(!pages.length){ A.toast('뽑을 내용이 없어요.', 'err'); return; }
      // 읽기 실패는 빈 칸처럼 보임 — 저장된 줄 수(cnt)가 있는데 읽은 입력이 비면 알림
      const lost = subs.filter(s => Number(s.cnt && s.cnt.done) > 0 && !Object.keys((entries[s.id] && entries[s.id].rows) || {}).length);
      if(lost.length) A.toast(`${lost.map(s => lab(A, s)).join(', ')} — 입력을 읽지 못했을 수 있어요. 인터넷을 확인하고 다시 해 주세요.`, 'err');
      show(A, C, P, sets, subs, mode);
    }catch(e){ window.hideLoading && hideLoading(); A.toast('검토용 문서를 만들지 못했어요 — ' + (A.errText ? A.errText(e) : (e.message || e)), 'err'); console.error(e); }
    finally{ BUSY = false; t.disabled = !picked().length; }
  });
  return m;
}

/* 미리보기 — PDF · 인쇄 (출력 모양 고르기는 없음: 정해진 모양 그대로) */
function show(A, C, P, sets, subs, mode){
  const pages = sets.flat();
  const nm = subs.length === 1 ? lab(A, subs[0]) + ' ' + A.whereOf(subs[0]) : `${subs.length}칸`;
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
