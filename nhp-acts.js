/* ═══════════════════════════════════════════════════════════
   🎉 nhp-acts.js — 특별활동 한 곳에서 · 출석부와 맞추기 · v201 (v207: 🎨 모든 반 동아리 줄 맞추기 · v209: 📅 학사일정에서 · 📋 한 표에서 → nhp-acts-cal.js)
   · 활동(이름 · 날짜 · 활동 사항 · 대상 반)은 한 사람이 한 번만 — nhpLists/<학기>.activities (예전과 같은 자리 · from · to 날짜가 더해짐)
   · 반마다 칸(nhpEntries/<특별활동 칸>)에는 «빠진 학생»만 — rows.<학생>.no.<활동> (고른 학생만 활동은 yes)
   · 출석부: 활동 날짜에 정상 출석이 아닌 학생(결석 · 병결 · 체험학습 · 지각 · 조퇴 · 휴학)을 사유와 함께 보여 줌
       수업일 모두 자리에 없었으면(결석 · 병결 · 체험학습 · 휴학) 자동으로 뺌 — rows.<학생>.au.<활동> = 'att' (출석부가 바뀌면 다시 넣음)
       며칠만 빠졌으면 빼지 않고 «확인» 표시만 · 손으로 바꾼 학생(rows.<학생>.mn.<활동>)은 그대로 둠
   · 저장되는 새 자리는 nhpEntries 안쪽뿐 — 보안 규칙은 그대로 (v55)
   ═══════════════════════════════════════════════════════════ */
import * as CLUBS from './nhp-clubs.js?v=207';
import * as CAL from './nhp-acts-cal.js?v=238';
let A = null, C = null, esc = null, FS = null;
const bind = a => { A = a; C = a.C; esc = a.esc; FS = a.FS; };
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const md = ds => `${+ds.slice(5, 7)}/${+ds.slice(8, 10)}`;

/* 출력에 보일 일시 — 10월 21일 · 10월 21일 ~ 23일 · 10월 30일 ~ 11월 1일 */
export function whenText(from, to){
  if(!isDate(from)) return '';
  const f = `${+from.slice(5, 7)}월 ${+from.slice(8, 10)}일`;
  if(!isDate(to) || to <= from) return f;
  return from.slice(0, 7) === to.slice(0, 7) ? `${f} ~ ${+to.slice(8, 10)}일` : `${f} ~ ${+to.slice(5, 7)}월 ${+to.slice(8, 10)}일`;
}
export const hasDates = a => !!a && isDate(a.from);
/* 담임 확인(meta.ack.<활동>) — v209 부터는 확인한 때의 날짜(«시작|끝»)를 적어, 그 뒤 활동 날짜가 바뀌면 «날짜 바뀌기 전 확인»으로 보임 (예전 true 는 그대로 확인으로 봄) */
export const ackVal = a => hasDates(a) ? `${a.from}|${isDate(a.to) && a.to > a.from ? a.to : ''}` : true;
export const ackOf = (v, a) => !v ? '' : (typeof v === 'string' && v !== ackVal(a)) ? 'old' : 'ok';
const rangeOf = a => { const f = a.from, t = isDate(a.to) && a.to >= a.from ? a.to : a.from; return [f, t]; };

/* ── 출석부 읽기 (학기 한 번 · 5분 동안 다시 읽지 않음) ── */
const ATT = {};
export const attReady = () => !!(A && A.TERM && ATT[A.TERM.id] && ATT[A.TERM.id].ok);
export const attFailed = () => !!(A && A.TERM && ATT[A.TERM.id] && ATT[A.TERM.id].err);
export async function loadAtt(a, fresh){
  bind(a);
  const id = A.TERM.id; const cur = ATT[id];
  if(cur && cur.p && !fresh) return cur.p;
  if(cur && cur.ok && !fresh && Date.now() - cur.at < 300000) return cur;
  const T = ATT[id] = { ok: false, err: false, at: Date.now() };
  T.p = (async () => {
    try{
      const term = { start: A.TERM.start, end: A.TERM.end, org: C.ORG };
      const [ty, hs, wp, q] = await Promise.all([
        FS.getDocs(FS.collection(A.db, 'attendTypes')), FS.getDocs(FS.collection(A.db, 'holidays')), FS.getDocs(FS.collection(A.db, 'workPeriods')),
        FS.getDocs(FS.query(FS.collection(A.db, 'studentAttendance'), FS.where('date', '>=', term.start), FS.where('date', '<=', term.end)))]);
      const types = {}; ty.forEach(d => { types[d.id] = d.data(); });
      const hol = []; hs.forEach(d => hol.push(d.data()));
      const wps = []; wp.forEach(d => wps.push(d.data()));
      T.days = new Set(C.schoolDays(term, hol, wps));
      T.by = {};
      q.forEach(d => { const x = d.data(); if(x.org !== C.ORG || !x.studentId || !x.date) return;
        const tid = (Array.isArray(x.typeIds) && x.typeIds.length) ? x.typeIds[0] : x.typeId; const ty1 = types[tid];
        if(!ty1 || /^출석/.test(String(ty1.name || ''))) return;      // «출석»만 정상 — 지각 · 조퇴 · 체험학습을 «출석 인정»으로 둔 학교도 사유는 보여 줌
        (T.by[x.studentId] = T.by[x.studentId] || {})[x.date] = { name: ty1.name || '기타', reason: x.reason || '', memo: x.memo || x.note || '' }; });
      T.ok = true;
    }catch(e){ T.err = true; console.warn('출석부 읽기', e); }
    T.p = null; T.at = Date.now();
    return T;
  })();
  return T.p;
}
/* 활동 날짜 가운데 수업일 (수업일이 하나도 없으면 — 주말 캠프 등 — 그 날짜 모두 · 62일까지) */
function daysOf(a){
  const T = ATT[A.TERM.id]; const [f, t] = rangeOf(a); const all = [];
  const d = new Date(f + 'T00:00:00'), end = new Date(t + 'T00:00:00');
  for(let i = 0; d <= end && i < 62; i++){ all.push(ymd(d)); d.setDate(d.getDate() + 1); }
  const sch = all.filter(x => T && T.days && T.days.has(x));
  return sch.length ? sch : all;
}
const AWAY = n => /결석|병결|체험/.test(n) || n === '결';      // 출결 항목 이름으로만 판단 (사유 글은 보지 않음)
/* 한 학생의 그 활동 날짜 출결 — 정상이면 null
   { all: 수업일 모두 자리에 없음 · part: 며칠만 없음 · away · days · text: «결석(질병) 10/21, 10/22 · 조퇴 10/23» · short: «결석» } */
export function attOf(a, sid){
  const T = A && A.TERM && ATT[A.TERM.id];
  if(!T || !T.ok || !hasDates(a)) return null;
  const days = daysOf(a); const st = A.STU[sid] || {}; const rec = T.by[sid] || {};
  const g = {}; let away = 0;
  days.forEach(ds => {
    let lab = '', gone = false;
    if(window.StuStatus && StuStatus.onLeave(st, ds)){ lab = '휴학'; gone = true; }
    else if(rec[ds]){ const r = rec[ds]; lab = r.name === '병결' ? '결석(질병)' : r.name + (r.reason ? `(${r.reason})` : ''); gone = AWAY(String(r.name || '')); }
    if(!lab) return;
    if(gone) away++;
    (g[lab] = g[lab] || []).push(ds);
  });
  const labs = Object.keys(g); if(!labs.length) return null;
  const one = days.length === 1;
  const text = labs.map(l => one ? l : `${l} ${g[l].length === days.length ? `${g[l].length}일 모두` : g[l].map(md).join(', ')}`).join(' · ');
  return { all: away === days.length, part: away > 0 && away < days.length, away, days: days.length, text, short: labs[0].replace(/\(.*$/, '') + (labs.length > 1 ? ' 외' : '') };
}
/* 출석부대로 맞추려면 — off: 뺄 학생 · on: 다시 넣을 학생 (출석부로 뺐는데 출석부가 바뀜) · check: 며칠만 빠져 확인할 학생 */
export function plan(a, sids, rows){
  const out = { off: [], on: [], check: [] };
  if(!attReady() || !hasDates(a) || a.def === 'none') return out;
  (sids || []).forEach(sid => {
    const r = (rows || {})[sid] || {}; const no = !!(r.no || {})[a.id], au = !!(r.au || {})[a.id], mn = !!(r.mn || {})[a.id];
    const t = attOf(a, sid);
    if(t && t.all && !no && !mn && !au) out.off.push(sid);      // au 인데 참여 = 되돌리기 · 기록에서 되돌린 학생 — 손으로 바꾼 것으로 보고 다시 빼지 않음
    else if((!t || !t.all) && no && au && !mn) out.on.push(sid);
    if(t && t.part && !no && !mn) out.check.push(sid);
  });
  return out;
}

/* ═══════════ 특별활동 한 곳에서 (나학평 담당 · 목록 담당) ═══════════ */
export const canLists = a => !!(a && a.TERM && (a.isMgr || (a.TERM.listEditors || []).includes(a.CU.uid)));
const deptsOf = t => (Array.isArray(t.depts) && t.depts.length ? t.depts : [{ id: 'd1', name: '초등부', from: 1, to: 5 }, { id: 'd2', name: '중등부', from: 6, to: 9 }, { id: 'd3', name: '고등부', from: 10, to: 12 }]);
const secsSorted = () => (A.TERM.sections || []).slice().sort((x, y) => (x.gradeNo || 99) - (y.gradeNo || 99) || String(C.secLabel(x)).localeCompare(String(C.secLabel(y)), 'ko'));
const actCell = secId => A.SUBS.find(s => s.kind === 'act' && s.secId === secId && !s.removed) || null;
const sortActs = L => L.slice().sort((x, y) => String(x.from || '9999').localeCompare(String(y.from || '9999')) || (x.o || 0) - (y.o || 0));
let M = null, SEL = '', DRAFT = null, DRAFT0 = null, DIRTY = false, OPENSEC = '', BUSY = false, DOPEN = true, REF = false, REFQ = '';
const HLP = { whenText, canLists, secsSorted, deptsOf, syncAct: (x, loud) => syncAct(x, loud) };      // 📅 nhp-acts-cal.js 에 빌려 주는 것

export async function openActs(a, pick){
  bind(a);
  if(document.querySelector('.mm-ov [data-acts-box]')) return;
  SEL = pick || ''; DRAFT = null; DIRTY = false; OPENSEC = ''; REF = false; REFQ = ''; DOPEN = !(typeof window !== 'undefined' && window.innerWidth <= 900);      // 좁은 화면에서는 서랍을 접어 둠
  M = A.modal('🎉 특별활동 — ' + esc(C.termLabel(A.TERM)), '<div data-acts-box><div class="nh-desc">여는 중…</div></div>', '', 'wide xl');
  M.onClose = () => { M = null; if(A.afterActs) A.afterActs(); };
  const box = M.body.querySelector('[data-acts-box]');
  box.addEventListener('click', onClick); box.addEventListener('input', onInput); box.addEventListener('change', onInput);
  await A.reloadLists();
  loadAtt(A).then(() => { if(M) draw(); });
  if(canLists(A)) CAL.loadEvents(A).then(() => { if(!M) return; if(!DIRTY) draw(); else drawDrawer(); });      // 적는 중이면 서랍만 채움 (적던 글 · 커서는 그대로)
  draw();
}
const acts = () => sortActs((A.LISTS.activities || []).filter(x => x && x.id));
const blank = () => ({ id: C.rid('l'), t: '', d: '', c: '', from: '', to: '', secs: [], def: 'all', _new: true });
function pickDraft(){
  const L = acts();
  if(DRAFT && DRAFT.id === SEL) return;
  const it = L.find(x => x.id === SEL) || L[0] || null;
  if(!it){ DRAFT = canLists(A) ? blank() : null; SEL = DRAFT ? DRAFT.id : ''; }
  else { DRAFT = JSON.parse(JSON.stringify(it)); SEL = it.id; }
  DRAFT0 = DRAFT ? JSON.parse(JSON.stringify(DRAFT)) : null;      // v209 열 때의 모습 — 저장할 때 «내가 고친 칸만» 얹으려고
  DIRTY = false;
}
const targetSecs = a => secsSorted().filter(s => !a.secs || !a.secs.length || a.secs.includes(s.id));

/* 📚 v238 지난 기록 참고 — 같은(비슷한) 이름의 지난 글 · 찾기 칸에 적으면 다른 활동의 글도. 고르면 «활동 사항» 칸에만 들어가고, «저장»을 눌러야 저장 */
let REFS = [];
function refList(title, q){
  REFS = CAL.pastRefs(A, HLP, title, q);
  if(!REFS.length) return `<div class="nh-desc" style="margin:0">${String(q || '').trim() ? '그 이름이 든 지난 활동이 없어요.' : '이 이름과 같거나 비슷한 지난 활동이 없어요 — 위 칸에 다른 이름(예: 체험, 캠프)을 적어 찾아보세요.'}</div>`;
  return REFS.map((r, i) => `<div class="ac-rf"><div class="ac-rfh"><b>${esc(r.t)}</b><small>${esc(r.from || '')}${r.n ? ` · ${r.n}명에게 같은 글` : ''}</small><span class="nh-sp"></span><button class="nh-btn xs g" data-acrefuse="${i}">이 글로</button><button class="nh-btn xs" data-acrefadd="${i}" title="지금 글 뒤에 줄을 바꿔 붙여요">뒤에 붙이기</button></div><div class="ac-rfc">${esc(r.c)}</div></div>`).join('') + (REFS.more ? `<div class="nh-desc" style="margin:0">${REFS.more}개 더 있어요 — 이름을 더 적어 좁혀 보세요.</div>` : '');
}
function refHTML(title, q){
  return `<div class="ac-rft"><b>📚 지난 기록</b><input class="nh-in" data-acrefq placeholder="다른 활동 이름으로 찾기 (예: 체험)" value="${esc(q || '')}" style="max-width:260px;height:32px"><span class="nh-sp"></span><small>옮겨 온 지난 나학평은 여러 학생에게 똑같이 쓰인 글만 보여요</small></div><div class="ac-rfl" data-acreflist>${refList(title, q)}</div>`;
}
/* 🗂 가져오기 서랍 — 학사일정(아직 안 담은 행사) · 지난 학기 · 새로 쓰기 */
function drawerHTML(){
  const ed = canLists(A);
  let drawer = '';
  if(ed){
    const es = CAL.eventsState(A); const P = es === 'ok' ? (CAL.pendingEvents(A, HLP) || []) : [];
    const easy = P.filter(e => !e.unsure && !e.vision);
    const evH = es === 'err' ? '<div class="nh-warn" style="margin:0">학사일정을 읽지 못했어요 — 창을 다시 열어 보세요.</div>' : es !== 'ok' ? '<div class="nh-desc" style="margin:0">학사일정을 읽는 중…</div>'
      : !P.length ? '<div class="nh-desc" style="margin:0">학사일정의 학생 행사를 모두 담았어요 👍</div>'
      : P.map(e => `<div class="ac-ev${e.unsure || e.vision ? ' dim' : ''}"><span class="ac-evt"><b>${esc(e.t)}</b><small>${esc([e.when, e.vision ? '비전트립 칸에서 써요' : e.who].filter(Boolean).join(' · '))}</small></span>${e.unsure ? '<span class="ch warn" title="행사의 대상을 반으로 바꾸지 못했어요 — «＋ 새로 쓰기»로 직접 넣고 대상 반을 골라 주세요">대상 모름</span>' : `<button class="nh-btn xs${e.vision ? '' : ' g'}" data-acev="${esc(e.id)}"${e.vision ? ' title="비전트립은 보통 비전트립 칸에서 써요 — 특별활동 표에도 넣으려면 담으세요"' : ''}>${e.vision ? '그래도 담기' : '담기'}</button>`}</div>`).join('');
    drawer = `<details class="ac-d"${DOPEN ? ' open' : ''}><summary class="ac-h" data-acdr>🗂 가져오기 서랍${es === 'ok' && P.length ? ` <span class="ac-n">${P.length}</span>` : ''}</summary>
      <div class="ac-dsec"><div class="ac-dh">📅 학사일정 — 아직 안 담은 행사${es === 'ok' ? ' ' + P.length : ''}</div>
        <div class="nh-desc" style="margin:0 0 6px">«담기»를 누르면 이름 · 날짜 · 대상 학년이 채워진 새 활동이 가운데 목록에 생겨요. 학사일정은 읽기만 해요.</div>
        <div class="ac-evs">${evH}</div>
        ${easy.length > 1 ? `<button class="nh-btn sm" style="width:100%;margin-top:6px" data-acevall>안 담은 ${easy.length}개 모두 담기</button>` : ''}
        <button class="nh-btn sm ghost" style="width:100%;margin-top:6px" data-accal title="예배 · 기도회 · 시험까지 모두 보고, 이름으로 찾아 여러 개를 한 번에 골라요">📅 전체 보기 · 찾기 (예배 · 시험 포함)</button></div>
      <div class="ac-dsec"><div class="ac-dh">다른 곳에서</div>
        <button class="nh-btn sm" style="width:100%" data-acpast title="나학평에서 연 지난 학기의 활동 이름 · 활동 사항을 가져와요 (날짜 · 대상 반은 비움)">🕘 지난 학기에서 가져오기</button>
        <button class="nh-btn sm g" style="width:100%;margin-top:6px" data-acnew>＋ 새로 쓰기</button>
        <div class="nh-desc" style="margin:8px 0 0">이미 있는 활동을 베끼려면 가운데 목록의 «복사»를 누르세요.</div></div></details>`;
  }
  return drawer;
}
function drawDrawer(){ const n = M && M.body.querySelector('.ac-d'); if(n) n.outerHTML = drawerHTML(); }
function draw(){
  if(!M) return;
  const box = M.body.querySelector('[data-acts-box]'); if(!box) return;
  pickDraft();
  const ed = canLists(A); const L = acts(); const x = DRAFT;
  const dis = ed ? '' : ' disabled';
  const band = `<div class="ac-band"><div class="ac-bt"><b>저장되는 곳</b> 이 학기 <b>공통 활동 목록</b>이에요 — 여기서 정리하면 대상 반 학생의 성적표 «특별활동» 표에 그대로 나가요. 날짜가 있으면 그날 수업에 모두 빠진 학생은 출석부를 보고 저절로 빠져요. <small>학생 참여 체크 · 학생마다 다른 글은 각 반의 특별활동 칸에 저장돼요.</small></div>
    <span class="ch mint">활동 ${L.length}</span>${ed ? `<button class="nh-btn sm" data-acsheet title="모든 활동의 이름 · 일시 · 활동 사항을 한 표에서 고쳐요">📋 한 표에서 고치기</button><button class="nh-btn sm" data-acclubs title="동아리 확정 명단을 읽어, 고칠 수 있는 모든 반의 특별활동 칸에 동아리 · 조이클래스 줄을 맞춰요 (담임이 고친 글 · 숨긴 줄은 그대로)">🎨 모든 반 동아리 줄 맞추기</button>` : ''}</div>`;
  const drawer = drawerHTML();
  const meta = a => [a.d || whenText(a.from, a.to) || '날짜 없음', hasDates(a) ? '' : '출석부와 못 맞춤', a.def === 'none' ? '고른 학생만' : '', a.per ? '학생마다 글' : '', a.src ? '📅 학사일정에서' : '직접 넣음', CAL.driftOf(a) ? '학사일정과 달라짐' : ''].filter(Boolean).join(' · ');
  const left = `<div class="ac-l"><div class="ac-h">이번 학기 활동 ${L.length} · 날짜 순</div>
    ${L.map(a => `<div class="ac-row${a.id === SEL ? ' on' : ''}"><button class="ac-it" data-acsel="${esc(a.id)}"><b>${esc(a.t || '(이름 없음)')}</b><small>${esc(meta(a))}</small></button>${ed ? `<button class="nh-btn xs ac-cp" data-accopy="${esc(a.id)}" title="이 활동을 그대로 베껴 새 활동을 만들어요 — 학년마다 내용이 다를 때, 글과 대상 반만 고쳐 저장하세요">복사</button>` : ''}</div>`).join('')}
    ${x && x._new ? `<div class="ac-row on"><button class="ac-it"><b>${esc(x.t || '새 활동')}</b><small>아직 저장 전 — 고쳐서 «저장»을 누르세요</small></button></div>` : ''}
    ${!L.length && !(x && x._new) ? '<div class="nh-desc" style="padding:10px 12px;margin:0">아직 활동이 없어요 — 왼쪽 서랍에서 담거나 «＋ 새로 쓰기»를 누르세요.</div>' : ''}</div>`;
  let mid = '<div class="ac-m"><div class="nh-empty">활동이 아직 없어요.</div></div>';
  if(x){
    const secs = secsSorted(); const allOn = !x.secs || !x.secs.length;
    const dOn = d => !allOn && secs.filter(s => Number(s.gradeNo) >= Number(d.from) && Number(s.gradeNo) <= Number(d.to)).every(s => x.secs.includes(s.id)) && secs.some(s => Number(s.gradeNo) >= Number(d.from) && Number(s.gradeNo) <= Number(d.to));
    mid = `<div class="ac-m"><div class="ac-eh"><b>✏️ 고치기 — ${esc(x.t || '새 활동')}</b></div>
      <div class="fl"><label>활동 이름</label><input class="nh-in" data-acf="t" value="${esc(x.t || '')}" placeholder="예: 가을 감사 캠프"${dis}></div>
      <div class="frow"><div class="fl"><label>시작 날짜 (출석부와 맞춰 봐요)</label><input type="date" class="nh-in" data-acf="from" value="${esc(x.from || '')}" min="${esc(A.TERM.start || '')}" max="${esc(A.TERM.end || '')}"${dis}></div>
        <div class="fl"><label>끝 날짜 (하루면 비워 두세요)</label><input type="date" class="nh-in" data-acf="to" value="${esc(x.to || '')}"${dis}></div></div>
      <div class="fl"><label>출력에 보일 일시 (비우면 날짜대로)</label><input class="nh-in" data-acf="d" value="${esc(x.d || '')}" placeholder="${esc(whenText(x.from, x.to) || '예: 10월 21일 ~ 23일')}"${dis}></div>
      <div class="fl"><label>활동 사항 (참여한 학생 출력에 같은 글)</label><textarea class="nh-ta" rows="6" data-acf="c"${dis}>${esc(x.c || '')}</textarea>
        ${ed ? `<div class="ac-refbar"><button class="nh-btn xs${REF ? ' p' : ''}" data-acref title="지난 나학평에서 이 활동(같거나 비슷한 이름)에 쓴 글을 보고, 골라서 쓰거나 참고해요">📚 지난 기록 참고${CAL.pastReady(A) ? ' ' + CAL.pastRefs(A, HLP, x.t).length : ''}</button></div>${REF ? `<div class="ac-ref" data-acrefbox>${refHTML(x.t, REFQ)}</div>` : ''}` : ''}
        <div><label class="ck ac-per${x.per ? ' on' : ''}"><input type="checkbox" data-acper${x.per ? ' checked' : ''}${dis}><span><b>학생마다 다르게</b> — 담임이 학생별로 글을 적어요 (예: 강연회 발표 주제). 글을 비워 둔 학생은 위 글이 나가요.</span></label></div></div>
      <div class="fl"><label>대상</label><div class="frow" style="gap:6px"><button class="nh-btn sm${allOn ? ' p' : ''}" data-actg="all"${dis}>전체</button>${deptsOf(A.TERM).map(d => `<button class="nh-btn sm${dOn(d) ? ' p' : ''}" data-actg="${esc(d.id)}"${dis}>${esc(d.name)} ${esc(d.from)}~${esc(d.to)}</button>`).join('')}</div>
        <div class="pk" style="margin-top:6px">${secs.map(s => `<label class="ck" style="margin-right:12px"><input type="checkbox" data-acsec="${esc(s.id)}"${!allOn && x.secs.includes(s.id) ? ' checked' : ''}${dis}>${esc(C.secLabel(s))}</label>`).join('')}</div></div>
      <div class="fl"><label>기본 참여</label><div class="frow" style="gap:6px"><button class="nh-btn sm${x.def !== 'none' ? ' p' : ''}" data-acdef="all"${dis}>모두 참여 (빠진 학생만 뺌)</button><button class="nh-btn sm${x.def === 'none' ? ' p' : ''}" data-acdef="none"${dis}>고른 학생만 (예: 강연회 발표자)</button></div></div>
      <div class="ac-r">${rightHTML(x)}</div>
      ${ed ? `<div class="ac-act">${x._new ? '' : '<button class="nh-btn sm r" data-acdel>이 활동 지우기</button><button class="nh-btn sm" data-accopy title="이 활동을 그대로 베껴 새 활동을 만들어요 — 학년마다 내용이 조금씩 다를 때, 글과 대상 반만 고쳐 저장하세요">⧉ 복사해서 새 활동</button>'}<span class="nh-sp"></span><span class="nh-desc" style="margin:0" data-acstate>${DIRTY ? '고친 것이 있어요 — 저장을 누르세요' : (x._new ? '새 활동' : '저장됨')}</span><button class="nh-btn p" data-acsave>저장</button></div>` : '<div class="nh-desc">활동은 나학평 담당 · 목록 담당이 고쳐요.</div>'}</div>`;
  }
  const keepY = (box.querySelector('.ac-l') || {}).scrollTop || 0;
  box.innerHTML = `${band}<div class="ac-wrap${ed ? ' ac3' : ' ac2'}">${drawer}${left}${mid}</div>`;
  const nl = box.querySelector('.ac-l'); if(nl){ nl.scrollTop = keepY; const on = nl.querySelector('.ac-row.on'); if(on && on.scrollIntoView) try{ const r = on.getBoundingClientRect(), b = nl.getBoundingClientRect(); if(r.top < b.top || r.bottom > b.bottom) nl.scrollTop += (r.bottom > b.bottom ? r.bottom - b.bottom : r.top - b.top); }catch(e){} }      // 고른 줄이 목록 안에 보이게 (창 전체는 움직이지 않음)
  fillRight();
}
function rightHTML(x){
  if(x._new) return '<div class="nh-desc">저장하면 해당하는 반마다 자동으로 들어가요.</div>';
  const st = !hasDates(x) ? '<div class="nh-warn">날짜가 없어 출석부와 맞춰 볼 수 없어요 — 시작 날짜를 넣어 주세요.</div>' : attFailed() ? '<div class="nh-warn">출석부를 읽지 못했어요.</div>' : !attReady() ? '<div class="nh-desc">출석부를 읽는 중…</div>' : '';
  return `<div class="frow" style="align-items:center"><span class="ch mint">② 반마다 자동으로</span><span class="nh-desc" style="margin:0" data-acsum></span><span class="nh-sp"></span>${hasDates(x) && x.def !== 'none' ? '<button class="nh-btn sm" data-acsync title="출석부를 다시 읽고, 고칠 수 있는 반에서 수업일 모두 빠진 학생을 빼요 (손으로 바꾼 학생은 그대로)">출석부 다시 맞추기</button>' : ''}</div>${st}
    <div data-acsecs><div class="nh-desc">반마다 읽는 중…</div></div>`;
}
/* 오른쪽 — 반마다 참여 · 빠짐 · 출결 사유 · 담임 확인 */
async function fillRight(){
  const x = DRAFT; if(!M || !x || x._new) return;
  const host = M.body.querySelector('[data-acsecs]'); if(!host) return;
  const secs = targetSecs(x);
  const ents = await Promise.all(secs.map(s => { const c = actCell(s.id); return c ? A.getEntry(c.id) : null; }));
  if(!M || DRAFT !== x || !document.body.contains(host)) return;
  let join = 0, out = 0;
  const html = secs.map((s, i) => {
    const cell = actCell(s.id);
    if(!cell) return `<div class="ac-sec"><div class="ac-sh"><b>${esc(C.secLabel(s))}</b><span class="nh-desc" style="margin:0">특별활동 칸이 없는 반</span></div></div>`;
    const sids = A.subStudents(cell); const rows = (ents[i] || {}).rows || {};
    const can = C.canDo(cell, A.CU.uid, A.isMgr).edit;
    const J = sids.filter(sid => C.joined(x, rows[sid])); join += J.length; out += sids.length - J.length;
    const notes = sids.map(sid => ({ sid, t: attOf(x, sid) })).filter(o => o.t);
    const p = plan(x, sids, rows);
    const ack = ackOf((((ents[i] || {}).meta || {}).ack || {})[x.id], x);
    const open = OPENSEC === s.id;
    return `<div class="ac-sec${open ? ' on' : ''}"><button class="ac-sh" data-acopen="${esc(s.id)}"><b>${esc(C.secLabel(s))}</b><span>${J.length} / ${sids.length}</span>
        <span class="ac-out">${notes.length ? esc(notes.slice(0, 3).map(o => `${A.stuName(o.sid)} ${o.t.short}`).join(' · ')) + (notes.length > 3 ? ` 외 ${notes.length - 3}` : '') : '<i>출결 특이 없음</i>'}</span>
        ${p.off.length + p.on.length ? `<span class="ch warn">맞출 것 ${p.off.length + p.on.length}</span>` : ''}${p.check.length ? `<span class="ch warn">확인 ${p.check.length}</span>` : ''}<span class="ch ${ack === 'ok' ? 'ok' : ack === 'old' ? 'warn' : 'gray'}">${ack === 'ok' ? '담임 확인' : ack === 'old' ? '날짜 바뀌기 전 확인' : '확인 전'}</span></button>
      ${open ? `<div class="ac-kids">${sids.map(sid => { const on = C.joined(x, rows[sid]); const t = attOf(x, sid); return `<button class="ac-kid${on ? ' on' : ''}${t ? ' att' : ''}" data-ackid="${esc(sid)}" data-sec="${esc(s.id)}"${can ? '' : ' disabled'} title="${esc(t ? t.text : '')}">${esc(A.stuName(sid))}${t ? ` · ${esc(t.short)}` : ''}</button>`; }).join('')}</div>
        ${notes.length ? `<div class="ac-note">${notes.map(o => `<div><b>${esc(A.stuName(o.sid))}</b> ${esc(o.t.text)}${o.t.all ? (C.joined(x, rows[o.sid]) ? ' — <b>참여로 되어 있어요</b>' : ' — 뺌') : o.t.part ? ' — 며칠만 빠짐 · 확인해 주세요' : ''}</div>`).join('')}</div>` : ''}
        <div class="nh-desc" style="margin:6px 0 0">${can ? '이름을 누르면 참여 · 빠짐이 바뀌어요.' : '이 반은 담임(작성 중) · 나학평 담당이 바꿀 수 있어요.'} <a href="#" data-go="s/${esc(cell.id)}">이 반 칸 열기</a></div>` : ''}</div>`;
  }).join('');
  host.innerHTML = html || '<div class="nh-desc">해당하는 반이 없어요.</div>';
  const sum = M.body.querySelector('[data-acsum]'); if(sum) sum.textContent = `참여 ${join} · 빠짐 ${out}`;
}

function readForm(){
  const x = DRAFT; if(!M || !x) return;
  M.body.querySelectorAll('[data-acf]').forEach(i => { x[i.dataset.acf] = i.value; });
}
function onInput(e){
  const t = e.target; if(!DRAFT || !M) return;
  if(t.dataset.acf){ DRAFT[t.dataset.acf] = t.value; DIRTY = true; const s = M.body.querySelector('[data-acstate]'); if(s) s.textContent = '고친 것이 있어요 — 저장을 누르세요';
    if(t.dataset.acf === 'from' || t.dataset.acf === 'to'){ const d = M.body.querySelector('[data-acf="d"]'); if(d) d.placeholder = whenText(DRAFT.from, DRAFT.to) || ''; } return; }
  if('acrefq' in t.dataset){ if(e.type !== 'input') return; REFQ = t.value; const b = M.body.querySelector('[data-acreflist]'); if(b) b.innerHTML = refList((M.body.querySelector('[data-acf="t"]') || {}).value || '', t.value); return; }
  if('acper' in t.dataset){ if(e.type !== 'change') return; readForm(); if(t.checked) DRAFT.per = true; else if(DRAFT0 && DRAFT0.id === DRAFT.id && DRAFT0.per != null) DRAFT.per = false; else delete DRAFT.per; DIRTY = true; draw(); return; }
  if(t.dataset.acsec && e.type === 'change'){ readForm(); const s = new Set(DRAFT.secs || []); if(t.checked) s.add(t.dataset.acsec); else s.delete(t.dataset.acsec); DRAFT.secs = [...s]; DIRTY = true; draw(); }
}
async function leaveOk(){
  if(!DIRTY) return true;
  return await A.confirm('저장하지 않은 것이 있어요', '고친 내용을 버리고 넘어갈까요?', '버리고 넘어가기', true);
}
async function onClick(e){
  const t = e.target.closest('[data-acsel],[data-acnew],[data-acpast],[data-accal],[data-acsheet],[data-acclubs],[data-actg],[data-acdef],[data-acsave],[data-acdel],[data-accopy],[data-acref],[data-acrefuse],[data-acrefadd],[data-acev],[data-acevall],[data-acdr],[data-acsync],[data-acopen],[data-ackid],[data-go]');
  if(t && t.dataset.go) e.preventDefault();
  if(!t || !M) return;
  const d = t.dataset;
  if('acdr' in d){ DOPEN = !(t.parentNode && t.parentNode.open); return; }      // 서랍 접기 · 펴기 (브라우저가 여닫음 — 다시 그릴 때를 위해 기억만)
  if(BUSY) return;
  if(d.go){ if(!(await leaveOk())) return; const m = M; A.go(d.go); m.close(); return; }
  if(d.acsel){ if(d.acsel === SEL || !(await leaveOk())) return; SEL = d.acsel; DRAFT = null; OPENSEC = ''; REFQ = ''; draw(); return; }
  if('acnew' in d){ if(!(await leaveOk())) return; DRAFT = blank(); SEL = DRAFT.id; DIRTY = false; draw(); const i = M.body.querySelector('[data-acf="t"]'); if(i) i.focus(); return; }
  if('acpast' in d){ if(!(await leaveOk())) return; fromPast(); return; }
  if('accal' in d){ if(!(await leaveOk())) return; DIRTY = false; DRAFT = null; draw(); CAL.openPicker(A, HLP, ids => { if(!M) return; DRAFT = null; if(ids && ids.length) SEL = ids[0]; OPENSEC = ''; draw(); }); return; }
  if('acsheet' in d){ if(!(await leaveOk())) return; DIRTY = false; DRAFT = null; draw(); CAL.openSheet(A, HLP, () => { if(!M) return; DRAFT = null; draw(); }); return; }
  if('acclubs' in d){ syncClubs(); return; }
  if(d.actg){ readForm(); const secs = secsSorted();
    if(d.actg === 'all') DRAFT.secs = [];
    else { const dp = deptsOf(A.TERM).find(x => x.id === d.actg); const ids = secs.filter(s => dp && Number(s.gradeNo) >= Number(dp.from) && Number(s.gradeNo) <= Number(dp.to)).map(s => s.id);
      const cur = new Set(DRAFT.secs || []); const has = ids.length && ids.every(i => cur.has(i)); ids.forEach(i => has ? cur.delete(i) : cur.add(i)); DRAFT.secs = [...cur]; }
    DIRTY = true; draw(); return; }
  if(d.acdef){ readForm(); DRAFT.def = d.acdef; DIRTY = true; draw(); return; }
  if('acsave' in d){ save(); return; }
  if('acdel' in d){ del(); return; }
  if('acref' in d){ readForm(); if(REF){ REF = false; draw(); return; }
    BUSY = true; t.textContent = '📚 지난 기록을 읽는 중…'; let ok = false; try{ ok = await CAL.loadPastRefs(A, HLP); }catch(e){} BUSY = false; if(!M) return;
    if(!ok) A.toast('지난 기록을 읽지 못했어요 — 잠시 뒤 다시 눌러 주세요.', 'err'); else { REF = true; REFQ = ''; if(ok === 'part') A.toast('지난 기록 일부를 읽지 못했어요 — 보이는 것이 전부가 아닐 수 있어요. 닫았다 다시 누르면 다시 읽어요.'); } draw(); return; }
  if(d.acrefuse || d.acrefadd){ if(!canLists(A) || !DRAFT) return; readForm();
    const r = REFS[+(d.acrefuse || d.acrefadd)]; if(!r) return; const cur = String(DRAFT.c || '').replace(/\s+$/, '');
    if(d.acrefuse && cur.trim() && cur !== r.c && !(await A.confirm('활동 사항을 이 글로 바꿀까요?', '지금 적혀 있는 활동 사항이 지난 글로 바뀌어요. («저장»을 눌러야 저장돼요)', '바꾸기'))) return;
    const nx = d.acrefuse ? r.c : (cur ? cur + '\n' : '') + r.c; if(nx !== String(DRAFT.c || '')){ DRAFT.c = nx; DIRTY = true; } draw();
    const ta = M.body.querySelector('[data-acf="c"]'); if(ta) ta.focus(); return; }
  if('accopy' in d){ if(!(await leaveOk())) return; copyAct(d.accopy || SEL); return; }
  if(d.acev || 'acevall' in d){ if(!(await leaveOk())) return;
    if('acevall' in d){ const P = (CAL.pendingEvents(A, HLP) || []).filter(e => !e.unsure && !e.vision);
      if(!P.length || !(await A.confirm('안 담은 행사 모두 담기', `학사일정의 행사 <b>${P.length}개</b>를 새 활동으로 담아요. 대상 반 학생의 성적표 «특별활동» 표에 줄이 생겨요.<br><small>${P.slice(0, 8).map(e => esc(e.t)).join(' · ')}${P.length > 8 ? ' …' : ''}</small>`, '모두 담기'))) return; }
    takeEvents(d.acev ? [d.acev] : null); return; }
  if('acsync' in d){ syncAll(true); return; }
  if(d.acopen){ OPENSEC = OPENSEC === d.acopen ? '' : d.acopen; fillRight(); return; }
  if(d.ackid){ toggleKid(d.sec, d.ackid); return; }
}
async function save(){
  const x = DRAFT; if(!x || !canLists(A)) return;
  readForm();
  x.t = String(x.t || '').trim(); x.d = String(x.d || '').trim(); x.c = String(x.c || '').replace(/\s+$/, '');
  if(!x.t) return A.toast('활동 이름을 넣어 주세요.', 'err');
  if(x.from && !isDate(x.from)) x.from = '';
  if(!x.from) x.to = '';
  if(x.to && x.to < x.from) return A.toast('끝 날짜가 시작 날짜보다 앞이에요.', 'err');
  if(x.to === x.from) x.to = '';
  BUSY = true;
  try{
    await A.reloadLists();                                   // 다른 분이 막 고친 목록 위에 이 활동만 바꿔 넣는다
    const arr = (A.LISTS.activities || []).slice();
    const it = Object.assign({}, x); delete it._new;
    const i = arr.findIndex(y => y && y.id === it.id);
    // 출력 일시 — 비었거나, 예전 날짜에서 자동으로 만든 글 그대로면 새 날짜로 다시 만든다 (날짜만 바꿨는데 출력이 옛 날짜로 남지 않게)
    if(!it.d || (i >= 0 && it.d === whenText(arr[i].from, arr[i].to))) it.d = whenText(it.from, it.to);
    if(i >= 0){      // v209 내가 고친 칸만 — 그 사이 «한 표에서» · 다른 분이 고친 다른 칸을 옛 모습으로 덮지 않게
      const b0 = (DRAFT0 && DRAFT0.id === it.id) ? DRAFT0 : {}; const diff = {};
      Object.keys(it).forEach(k => { if(JSON.stringify(it[k] == null ? '' : it[k]) !== JSON.stringify(b0[k] == null ? '' : b0[k])) diff[k] = it[k]; });
      const nx = Object.assign({}, arr[i], diff);
      if(!('d' in diff) && (!nx.d || nx.d === whenText(arr[i].from, arr[i].to))) nx.d = whenText(nx.from, nx.to);
      if(nx.to && (!nx.from || nx.to <= nx.from)) nx.to = '';
      arr[i] = nx;
    } else { it.o = arr.length; arr.push(it); }
    if(A.markMine) A.markMine();
    await FS.setDoc(FS.doc(A.db, 'nhpLists', A.TERM.id), { termId: A.TERM.id, activities: arr }, { merge: true });
    if(A.keep) A.keep('lists', { activities: A.LISTS.activities || [] }, '특별활동 목록');      // ⏱ v211 저장된 뒤에 — 바뀌기 직전 목록
    A.LISTS.activities = arr; DRAFT = null; SEL = it.id; DIRTY = false;
    A.toast('활동을 저장했어요 ✓');
  }catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); BUSY = false; return; }
  BUSY = false; draw();
  if(attReady()) syncAll(false);
}
/* ⧉ v236 복사해서 새 활동 — 저장된 모습을 베껴 «아직 저장 전» 새 활동으로 (번호는 새로 · 학사일정 연결 · 학생 체크 · 담임 확인은 따라가지 않음)
   같은 행사라도 학년마다 내용이 다를 때: 복사 → 글 · 대상 반만 고쳐 저장 */
/* 🗂 v237 서랍의 «담기» — 학사일정 행사를 새 활동으로 (한 개 · 또는 안 담은 것 모두) */
async function takeEvents(ids){
  if(!canLists(A) || !M) return;
  if(!ids) ids = (CAL.pendingEvents(A, HLP) || []).filter(e => !e.unsure && !e.vision).map(e => e.id);
  if(!ids.length) return;
  BUSY = true;
  M.body.querySelectorAll('.ac-d,.ac-m').forEach(n => n.classList.add('busy'));      // 담는 동안은 잠금 — 그 사이 적은 글이 말없이 사라지지 않게
  try{ const got = await CAL.importEvents(A, HLP, ids);
    if(got == null) A.toast('학사일정을 다시 읽어야 해요 — 창을 닫았다 다시 열어 주세요.', 'err');
    else { DRAFT = null; DIRTY = false; OPENSEC = ''; if(got.length) SEL = got[0];
      A.toast(got.length ? `학사일정에서 ${got.length}개 담았어요 ✓ 활동 사항을 다듬어 주세요.` : '이미 들어 있어요.'); } }
  catch(e){ A.toast('담지 못했어요 — ' + A.errText(e), 'err'); }
  BUSY = false; if(M) draw();
}
function copyAct(id){
  if(!canLists(A)) return;
  const it = acts().find(y => y.id === id); if(!it) return;
  const n = blank();
  n.t = String(it.t || '').trim() + ' (복사)'; n.d = (it.d && it.d !== whenText(it.from, it.to)) ? it.d : ''; n.c = it.c || ''; n.from = it.from || ''; n.to = it.to || '';
  n.secs = (it.secs || []).slice(); n.def = it.def === 'none' ? 'none' : 'all'; if(it.per) n.per = true;
  DRAFT = n; SEL = n.id; DRAFT0 = JSON.parse(JSON.stringify(n)); DIRTY = true; OPENSEC = '';
  draw();
  const i = M.body.querySelector('[data-acf="t"]'); if(i){ i.focus(); try{ i.select(); }catch(e){} }
  A.toast('복사했어요 — 이름 · 글 · 대상 반을 고친 뒤 «저장»을 누르세요.');
}
async function del(){
  const x = DRAFT; if(!x || x._new || !canLists(A)) return;
  if(!(await A.confirm('이 활동 지우기', `<b>${esc(x.t)}</b>을(를) 목록에서 지워요. 모든 반 출력에서 이 활동이 빠져요. <small>(잘못 지웠으면 학기 설정 › «⏱ 설정 타임머신»에서 되살릴 수 있어요 · 학생 체크는 지워지지 않아요)</small>`, '지우기', true))) return;
  BUSY = true;
  try{ await A.reloadLists(); const arr = (A.LISTS.activities || []).filter(y => y && y.id !== x.id);
    if(A.markMine) A.markMine();
    await FS.setDoc(FS.doc(A.db, 'nhpLists', A.TERM.id), { termId: A.TERM.id, activities: arr }, { merge: true });
    if(A.keep) A.keep('lists', { activities: A.LISTS.activities || [] }, '특별활동 목록');      // ⏱ v211 저장된 뒤에 — 바뀌기 직전 목록
    A.LISTS.activities = arr; DRAFT = null; SEL = ''; DIRTY = false; A.toast('지웠어요.'); }
  catch(e){ A.toast('지우지 못했어요 — ' + A.errText(e), 'err'); }
  BUSY = false; draw();
}
/* 지난 학기 목록에서 이름 · 활동 사항만 가져오기 (날짜 · 대상 반은 비움) */
async function fromPast(){
  const terms = (A.TERMS || []).filter(t => t.id !== A.TERM.id && t.src !== 'import');
  if(!terms.length) return A.toast('나학평에서 연 지난 학기가 없어요.', 'err');
  let got = [];
  for(const t of terms){ try{ const l = await FS.getDoc(FS.doc(A.db, 'nhpLists', t.id)); ((l.exists() && l.data().activities) || []).forEach(a => { if(a && String(a.t || '').trim()) got.push({ a, term: C.termLabel(t) }); }); }catch(e){} }
  if(!got.length) return A.toast('지난 학기 특별활동 목록이 비어 있어요.', 'err');
  const have = new Set(acts().map(a => C.normKey(a.t)));
  const m = A.modal('지난 학기에서 가져오기', `<div class="nh-desc">이름 · 활동 사항만 가져와요 — 날짜와 대상 반은 이번 학기에 맞게 넣어 주세요.</div>
    <div style="max-height:56vh;overflow:auto">${got.map((o, i) => `<label class="ck" style="display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-pi="${i}"${have.has(C.normKey(o.a.t)) ? ' disabled' : ''}><span><b>${esc(o.a.t)}</b> <small style="color:var(--ink-3)">${esc(o.term)} · ${esc(o.a.d || '')}${have.has(C.normKey(o.a.t)) ? ' · 이미 있음' : ''}</small><br><small style="color:var(--ink-2);white-space:pre-line">${esc(String(o.a.c || '').slice(0, 160))}</small></span></label>`).join('')}</div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>고른 활동 가져오기</button>', 'mid');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const pick = Array.from(m.box.querySelectorAll('[data-pi]:checked')).map(i => got[+i.dataset.pi].a);
    if(!pick.length) return A.toast('가져올 활동을 골라 주세요.', 'err');
    const okb = m.box.querySelector('[data-ok]'); if(okb.disabled) return; okb.disabled = true;
    try{ await A.reloadLists(); const arr = (A.LISTS.activities || []).slice();
      pick.forEach(a => arr.push({ id: C.rid('l'), t: a.t, d: '', c: a.c || '', from: '', to: '', secs: [], def: a.def === 'none' ? 'none' : 'all', o: arr.length }));
      if(A.markMine) A.markMine();
      await FS.setDoc(FS.doc(A.db, 'nhpLists', A.TERM.id), { termId: A.TERM.id, activities: arr }, { merge: true });
      if(A.keep) A.keep('lists', { activities: A.LISTS.activities || [] }, '특별활동 목록');      // ⏱ v211 저장된 뒤에 — 바뀌기 직전 목록
      A.LISTS.activities = arr; m.close(); DRAFT = null; SEL = arr[arr.length - 1].id; A.toast(`${pick.length}개 가져왔어요 ✓ 날짜를 넣어 주세요.`); draw(); }
    catch(e){ okb.disabled = false; A.toast('가져오지 못했어요 — ' + A.errText(e), 'err'); }
  };
}

/* ── 한 반 칸에 바로 쓰기 (한 곳에서 화면 — 칸 화면이 열려 있지 않을 때) · 고친 기록도 남김 ── */
async function writeCell(cell, patch, via){
  const ref = FS.doc(A.db, 'nhpEntries', cell.id);
  const ent = await A.getEntry(cell.id); const ch = [];
  const data = { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid };
  Object.keys(patch).forEach(k => {
    const was = k.split('.').reduce((o, p) => (o == null ? undefined : o[p]), ent); const v = patch[k];
    if((was === undefined || was === null) && v === null) return;
    if(was === v) return;
    data[k] = v === null ? FS.deleteField() : v;
    const o = { k }; if(was !== undefined && was !== null) o.w = was; if(v !== null) o.n = v; if(via) o.v = via; ch.push(o);
  });
  if(!ch.length) return 0;
  try{ await FS.updateDoc(ref, data); }
  catch(e){
    let missing = !!(e && e.code === 'not-found');
    if(!missing && e && /permission/.test(e.code || '')){ try{ missing = !(await FS.getDoc(ref)).exists(); }catch(e2){} }
    if(!missing) throw e;
    await FS.setDoc(ref, { termId: cell.termId, subjectId: cell.id, secId: cell.secId || '', kind: cell.kind || '', createdAt: FS.serverTimestamp() }, { merge: true });
    await FS.updateDoc(ref, data);
  }
  ch.forEach(c => { const ps = c.k.split('.'); let o = ent; ps.slice(0, -1).forEach(p => { o = (o[p] = (o[p] && typeof o[p] === 'object') ? o[p] : {}); }); if(c.n === undefined) delete o[ps[ps.length - 1]]; else o[ps[ps.length - 1]] = c.n; });
  try{ await FS.addDoc(FS.collection(A.db, 'nhpEntries', cell.id, 'chg'), { termId: cell.termId, subjectId: cell.id, at: FS.serverTimestamp(), by: A.CU.uid, byName: (A.me().name || ''), cnt: ch.length, ch }); }catch(e){ /* 규칙 v55 게시 전이면 기록만 남지 않음 */ }
  return ch.length;
}
async function toggleKid(secId, sid){
  const x = DRAFT; const cell = actCell(secId); if(!x || !cell || x._new) return;
  if(!C.canDo(cell, A.CU.uid, A.isMgr).edit) return;
  const ent = await A.getEntry(cell.id, true); const on = C.joined(x, (ent.rows || {})[sid]);      // 담임이 막 고친 것 위에 쓰지 않게 새로 읽음
  const patch = {};
  if(x.def === 'none') patch[`rows.${sid}.yes.${x.id}`] = on ? null : true; else patch[`rows.${sid}.no.${x.id}`] = on ? true : null;
  patch[`rows.${sid}.au.${x.id}`] = null;
  if(hasDates(x) && x.def !== 'none' && ((((ent.rows || {})[sid] || {}).au || {})[x.id] || attOf(x, sid))) patch[`rows.${sid}.mn.${x.id}`] = true;      // 손으로 바꿈 — 출석부를 다시 맞춰도 그대로
  BUSY = true;
  try{ await writeCell(cell, patch, 'acts'); }catch(e){ A.toast('바꾸지 못했어요 — ' + A.errText(e), 'err'); }
  BUSY = false; fillRight();
}
/* 출석부대로 — 고칠 수 있는 반 모두 (말없이: 활동 저장 뒤 / 누름: 출석부를 다시 읽고) */
async function syncAll(loud){
  const x = DRAFT || acts().find(a => a.id === SEL);
  return syncAct(x, loud);
}
/* 한 활동을 출석부대로 — «한 표에서»로 날짜를 바꾼 뒤에도 부름 (v209) */
async function syncAct(x, loud){
  if(!x || x._new || !hasDates(x) || x.def === 'none') return;
  BUSY = true;
  try{
    if(loud) await loadAtt(A, true);
    if(!attReady()){ if(loud) A.toast('출석부를 읽지 못했어요.', 'err'); BUSY = false; return; }
    let n = 0, skip = 0;
    for(const s of targetSecs(x)){
      const cell = actCell(s.id); if(!cell) continue;
      const ent = await A.getEntry(cell.id, true); const p = plan(x, A.subStudents(cell), ent.rows || {});
      if(!p.off.length && !p.on.length) continue;
      if(!C.canDo(cell, A.CU.uid, A.isMgr).edit){ skip++; continue; }
      const patch = {};
      p.off.forEach(sid => { patch[`rows.${sid}.no.${x.id}`] = true; patch[`rows.${sid}.au.${x.id}`] = 'att'; });
      p.on.forEach(sid => { patch[`rows.${sid}.no.${x.id}`] = null; patch[`rows.${sid}.au.${x.id}`] = null; });
      try{ await writeCell(cell, patch, 'att'); n += p.off.length + p.on.length; }catch(e){ skip++; }
    }
    if(loud || n) A.toast(n ? `출석부대로 ${n}명을 맞췄어요 ✓${skip ? ` (고칠 수 없는 반 ${skip} — 담임이 칸을 열면 맞춰져요)` : ''}` : (skip ? `맞출 반 ${skip}곳은 담임이 칸을 열면 맞춰져요.` : '출석부와 모두 맞아요 ✓'));
  }catch(e){ if(loud) A.toast('맞추지 못했어요 — ' + A.errText(e), 'err'); }
  BUSY = false; if(M) draw();
}

/* 🎨 모든 반 동아리 · 조이클래스 줄 맞추기 (v207) — 담임이 칸을 열지 않은 반도 출력 전에 한 번에 */
async function syncClubs(){
  if(!canLists(A)) return;
  BUSY = true;
  try{
    await CLUBS.load(A, true);
    if(!CLUBS.ready()){ A.toast('동아리 명단을 읽지 못했어요.', 'err'); BUSY = false; return; }
    if(!CLUBS.info().sems.length){ A.toast('이 학기와 기간이 겹치는 «확정»된 동아리 학기가 없어요.', 'err'); BUSY = false; return; }
    let n = 0, cells = 0, skip = 0;
    for(const s of secsSorted()){
      const cell = actCell(s.id); if(!cell) continue;
      const ent = await A.getEntry(cell.id, true); const ops = CLUBS.plan(A.subStudents(cell), ent.rows || {});
      if(!ops.length) continue;
      if(!C.canDo(cell, A.CU.uid, A.isMgr).edit){ skip++; continue; }
      const patch = {}; ops.forEach(o => { patch[o.path] = o.v === undefined ? null : o.v; });
      try{ n += await writeCell(cell, patch, 'club'); cells++; }catch(e){ skip++; }
    }
    A.toast(n ? `동아리 명단대로 ${cells}개 반 · ${n}줄을 맞췄어요 ✓${skip ? ` (고칠 수 없는 반 ${skip} — 담임이 칸을 열면 맞춰져요)` : ''}` : (skip ? `맞출 반 ${skip}곳은 담임이 칸을 열면 맞춰져요.` : '모든 반이 동아리 명단과 맞아요 ✓'));
  }catch(e){ A.toast('맞추지 못했어요 — ' + A.errText(e), 'err'); }
  BUSY = false; if(M) draw();
}
