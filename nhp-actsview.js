/* ═══════════════════════════════════════════════════════════
   🎉 nhp-actsview.js — 나학평 «특별활동 한눈에» (보기 전용) · v272
   · 나학평을 쓰는 모든 선생님이 이번 학기 특별활동 목록을 봄 — 입력 · 고치기는 없음 (고치기는 목록 담당의 «🎉 특별활동» 창)
   · 기록지에 실제로 나가는 «특별활동» 표와 같은 그리기(nhp-core.js blockParts · tableHTML · 속지 모양)를 그대로 씀
   · 📅 날짜순 (달마다 표) · 🏫 반별 표 (활동 × 반) · 반 · 부서 고르기 · 찾기 · 🖨 인쇄 · PDF
   ═══════════════════════════════════════════════════════════ */
let A = null, C = null, esc = null;
const bind = a => { A = a; C = a.C; esc = a.esc; };
const ST = { view: 'date', q: '', f: 'all' };      // f: all · d:<부서 id> · s:<반 id>
let M = null;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const whenText = (from, to) => { if(!isDate(from)) return ''; const f = `${+from.slice(5, 7)}월 ${+from.slice(8, 10)}일`; if(!isDate(to) || to <= from) return f;
  return from.slice(0, 7) === to.slice(0, 7) ? `${f} ~ ${+to.slice(8, 10)}일` : `${f} ~ ${+to.slice(5, 7)}월 ${+to.slice(8, 10)}일`; };
const deptsOf = t => (Array.isArray(t.depts) && t.depts.length ? t.depts : [{ id: 'd1', name: '초등부', from: 1, to: 5 }, { id: 'd2', name: '중등부', from: 6, to: 9 }, { id: 'd3', name: '고등부', from: 10, to: 12 }]);
const secs = () => ((A.TERM && A.TERM.sections) || []).slice().sort((x, y) => (x.gradeNo || 99) - (y.gradeNo || 99) || String(C.secLabel(x)).localeCompare(String(C.secLabel(y)), 'ko'));
const secShort = s => `${String(s.name || '').replace(/반$/, '')}${s.gradeNo ? ' ' + s.gradeNo : ''}`;
const inDept = (s, d) => (s.gradeNo || 0) >= d.from && (s.gradeNo || 0) <= d.to;
const applies = (a, sec) => !Array.isArray(a.secs) || !a.secs.length || a.secs.includes(sec.id);
export const actsAll = a => { bind(a); const L0 = A.LISTS && A.LISTS.activities; return (Array.isArray(L0) ? L0 : []).filter(x => x && x.id && String(x.t || '').trim())
  .slice().sort((x, y) => String(isDate(x.from) ? x.from : '9999').localeCompare(String(isDate(y.from) ? y.from : '9999')) || (x.o || 0) - (y.o || 0)); };
/* 지금 고른 반들 */
function pickedSecs(){
  const L = secs();
  if(ST.f.startsWith('s:')){ const s = L.filter(x => x.id === ST.f.slice(2)); if(s.length) return s; }
  if(ST.f.startsWith('d:')){ const d = deptsOf(A.TERM).find(x => x.id === ST.f.slice(2)); if(d) return L.filter(s => inDept(s, d)); }
  return L;
}
/* 대상 반 글 — 모든 반 · 부서 이름 · 반 이름 */
export function targetText(a){
  const L = secs(); const on = L.filter(s => applies(a, s));
  let t;
  if(!L.length || on.length === L.length) t = '모든 반';
  else { const D = deptsOf(A.TERM); const bits = []; let rest = on.slice();
    D.forEach(d => { const all = L.filter(s => inDept(s, d)); if(all.length && all.every(s => on.includes(s))){ bits.push(String(d.name || '').replace(/부$/, '')); rest = rest.filter(s => !all.includes(s)); } });
    t = bits.concat(rest.map(secShort)).join(' · ') || '—'; }
  return t + (a.def === 'none' ? '\n(고른 학생만)' : '');
}
const cell = (id, x, o) => Object.assign({ id, x: x == null ? '' : String(x) }, o || {});
const HD = { b: 1, al: 'c', kd: 'lab' };
/* 그릴 묶음(블록) — 화면 · 인쇄가 같이 씀 */
export function blocksOf(a){
  bind(a);
  const ps = pickedSecs(); const one = ST.f.startsWith('s:') && ps.length === 1;
  const q = ST.q.toLowerCase();
  const L = actsAll(A).filter(x => ps.some(s => applies(x, s)) && (!q || String(x.t).toLowerCase().includes(q) || String(x.c || '').toLowerCase().includes(q)));
  if(ST.view === 'sec'){
    const w = Math.max(1, Math.floor(620 / Math.max(1, ps.length)) / 10);
    const rows = [{ id: 'av:hd', hd: 1, cells: [cell('av:hd:0', '특별활동', HD), cell('av:hd:1', '일시', HD)].concat(ps.map((s, i) => cell('av:hd:s' + i, secShort(s), HD))) }]
      .concat(L.map(x => ({ id: 'av:' + x.id, cells: [cell(`av:${x.id}:t`, x.t, { al: 'c', kd: 'tx' }), cell(`av:${x.id}:d`, x.d || whenText(x.from, x.to), { al: 'c', kd: 'dt' })].concat(ps.map((s, i) => cell(`av:${x.id}:s${i}`, applies(x, s) ? (x.def === 'none' ? '○' : '●') : '', { al: 'c' }))) })));
    return { n: L.length, blocks: L.length ? [{ id: 'av', k: 'act', h: { t: 'fixed', key: 'act', tid: 'av:h', x: '특별활동 · 반별' }, tables: [{ id: 'av:T', cls: 'list', cols: [22, 16].concat(ps.map(() => w)), rows }] }] : [] };
  }
  const G = new Map();
  L.forEach(x => { const k = isDate(x.from) ? x.from.slice(0, 7) : ''; if(!G.has(k)) G.set(k, []); G.get(k).push(x); });
  const blocks = [...G.entries()].map(([k, list]) => {
    const rows = [{ id: `av${k}:hd`, hd: 1, cells: [cell(`av${k}:hd:0`, '특별활동', HD), cell(`av${k}:hd:1`, '일시', HD), cell(`av${k}:hd:2`, '활동 사항', HD)].concat(one ? [] : [cell(`av${k}:hd:3`, '대상 반', HD)]) }]
      .concat(list.map(x => ({ id: `av${k}:${x.id}`, cells: [cell(`av${k}:${x.id}:t`, x.t, { al: 'c', kd: 'tx' }), cell(`av${k}:${x.id}:d`, x.d || whenText(x.from, x.to), { al: 'c', kd: 'dt' }), cell(`av${k}:${x.id}:c`, x.c || '', { kd: 'tx' })].concat(one ? [] : [cell(`av${k}:${x.id}:w`, targetText(x), { al: 'c', kd: 'tx' })]) })));
    return { id: 'av' + k, k: 'act', h: { t: 'fixed', key: 'act', tid: `av${k}:h`, x: k ? `특별활동 · ${+k.slice(0, 4)}년 ${+k.slice(5, 7)}월` : '특별활동 · 날짜 없음' }, tables: [{ id: `av${k}:T`, cls: 'list', cols: one ? [20, 20, 60] : [18, 16, 46, 20], rows }] };
  });
  return { n: L.length, blocks };
}
function paperHTML(B){
  const d = A.design(); const th = d.inner;
  if(!B.blocks.length) return `<div class="av-empty"><span class="rvm-ch n">${ST.q ? '찾는 활동이 없어요' : (actsAll(A).length ? '이 반에 해당하는 특별활동이 없어요' : '이번 학기 특별활동이 아직 없어요')}</span></div>`;
  return `<div class="av-paper"><div class="nr${C.themeClass(th, d.shade)}">${B.blocks.map((b, i) => { const p = C.blockParts(b, 'ko', String(i + 1).padStart(2, '0'), false, th);
    return `<section class="nb">${p.head}${p.tables.map(t => C.tableHTML(t, false, th)).join('')}</section>`; }).join('')}</div></div>`;
}
function draw(){
  if(!M) return;
  const box = M.body.querySelector('[data-avbox]'); if(!box) return;
  const L = secs(), D = deptsOf(A.TERM).filter(d => L.some(s => inDept(s, d)));
  const B = blocksOf(A);
  const fb = (k, lab) => `<button class="nh-btn sm${ST.f === k ? ' on' : ''}" data-avf="${esc(k)}">${esc(lab)}</button>`;
  const canEdit = !!(A.canListsFn && A.canListsFn());
  box.innerHTML = `<div class="av-bar"><button class="nh-btn sm${ST.view === 'date' ? ' on' : ''}" data-avv="date">📅 날짜순</button><button class="nh-btn sm${ST.view === 'sec' ? ' on' : ''}" data-avv="sec">🏫 반별 표</button>
      <input class="nh-in av-q" data-avq placeholder="활동 찾기" value="${esc(ST.q)}" aria-label="활동 찾기"><span class="nh-sp"></span>
      ${fb('all', '모든 반')}${D.map(d => fb('d:' + d.id, String(d.name || '부서').replace(/부$/, ''))).join('')}
      <select class="nh-sel av-sel" data-avs aria-label="반 고르기"><option value="">반 고르기</option>${L.map(s => `<option value="${esc(s.id)}"${ST.f === 's:' + s.id ? ' selected' : ''}>${esc(C.secLabel(s))}</option>`).join('')}</select>
      <button class="nh-btn sm" data-avprint${B.blocks.length ? '' : ' disabled'}>🖨 인쇄 · PDF</button>${canEdit ? '<button class="nh-btn sm g" data-avedit title="목록 담당만 — 이름 · 날짜 · 활동 사항 고치기">✏️ 고치러 가기</button>' : ''}</div>
    <div class="av-info"><span class="rvm-ch g">🎉 ${B.n}개</span>${ST.f.startsWith('s:') ? '<span class="rvm-ch y">이 반 기록지에 나가는 표와 같은 모양이에요</span>' : ''}${ST.view === 'sec' ? '<span class="rvm-ch n">● 반 모두 · ○ 고른 학생만</span>' : ''}<span class="rvm-ch n">보기 전용 · 동아리 · 조이클래스 줄은 학생마다 달라 여기에는 없어요</span></div>
    ${paperHTML(B)}`;
  box.querySelectorAll('[data-avv]').forEach(b => b.onclick = () => { ST.view = b.dataset.avv; draw(); });
  box.querySelectorAll('[data-avf]').forEach(b => b.onclick = () => { ST.f = b.dataset.avf; draw(); });
  const sel = box.querySelector('[data-avs]'); sel.onchange = () => { ST.f = sel.value ? 's:' + sel.value : 'all'; draw(); };
  const q = box.querySelector('[data-avq]'); q.oninput = () => { ST.q = q.value.trim(); clearTimeout(q._t); q._t = setTimeout(() => { draw(); const n = M && M.body.querySelector('[data-avq]'); if(n){ n.focus(); try{ n.setSelectionRange(n.value.length, n.value.length); }catch(e){} } }, 250); };
  const pr = box.querySelector('[data-avprint]'); if(pr) pr.onclick = printOut;
  const ed = box.querySelector('[data-avedit]'); if(ed) ed.onclick = () => { const m = M; M = null; m.close(); if(A.openActsEdit) A.openActsEdit(); };
}
async function printOut(){
  const B = blocksOf(A); if(!B.blocks.length) return;
  const ps = pickedSecs(); const who = ST.f.startsWith('s:') && ps[0] ? C.secLabel(ps[0]) : ST.f.startsWith('d:') ? ((deptsOf(A.TERM).find(d => d.id === ST.f.slice(2)) || {}).name || '') : '모든 반';
  const doc = { lang: 'ko', cover: { term: C.termLabel(A.TERM), cls: who, grade: '', name: '', hr: '' }, blocks: B.blocks };
  window.showLoading && showLoading('인쇄 모양을 만드는 중…');
  try{
    const po = { cover: false, noStrip: true, sign: { on: false }, wm: '', footR: '특별활동 · ' + who };
    const pages = await A.pagesOf(doc, po);
    window.hideLoading && hideLoading();
    A.showPages(pages, `🎉 특별활동 — ${esc(C.termLabel(A.TERM))} · ${esc(who)}`, doc, { suffix: '특별활동', pageOpt: po });
  }catch(e){ window.hideLoading && hideLoading(); A.toast('인쇄 모양을 만들지 못했어요 — ' + A.errText(e), 'err'); }
}
export async function openView(a){
  bind(a);
  if(!A.TERM){ A.toast('학기를 먼저 골라 주세요', 'err'); return; }
  if(document.querySelector('.mm-ov [data-avbox]')) return;
  M = A.modal('🎉 특별활동 한눈에 — ' + esc(C.termLabel(A.TERM)), '<div data-avbox><div class="nh-desc">여는 중…</div></div>', '', 'wide xl');
  M.onClose = () => { M = null; };
  try{ await A.reloadLists(); }catch(e){}
  draw();
}
export const _state = ST;
