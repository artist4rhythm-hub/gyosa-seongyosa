/* ═══════════════════════════════════════════════════════════
   🧭 nhp-bulk.js — 나학평 «일괄 단계 적용» · «당겨 오기» · «묶음 되돌리기» (v283)
   v286 패드 화면 — 단계 상자의 숫자 알약이 상자 밖으로 넘치던 것 고침
   · 무엇을: 여러 칸의 진행 단계를 한 번에 옮긴다 (검토로 · 다음 단계로 · 최종으로 · 승인으로 · 작성 중으로)
     ─ 범위: 교과(학년 · 반 × 과목) · 담임 칸(학년 · 반 × 칸 종류) · 조별 과목
     ─ 누가: 나학평 담당은 어디로든 · 선생님은 내가 맡은 칸을 «검토로» · 검토관은 내 차례인 칸을 넘기고,
             아직 내 단계에 오지 않은 칸은 «당겨 와서»(까닭을 적고) 넘긴다 — 본인이 맡은 칸은 당겨 오지 못함
   · 안전: 입력 내용(nhpEntries)은 건드리지 않는다 — 상태 칸만 바꾼다.
     한 번의 일괄 적용 = 묶음 기록 한 줄(nhpBatches) → «이 묶음 되돌리기» · 되돌린 묶음은 «다시 적용»
     되돌리기는 «그 뒤로 아무도 상태를 바꾸지 않은 칸»만 (묶음 번호가 그 칸의 직전 상태에 남아 있을 때)
   · 계산(planFor · pickSubs · sumPlan)은 화면과 상관없이 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
export const BULK_MAX = 400;
export const TARGETS = [
  { k: 'review', ic: 'outbox',        ko: '검토로',     d: '작성 중인 칸을 첫 검토 단계로' },
  { k: 'mine',   ic: 'move_to_inbox', ko: '내 단계로',  d: '아직 오지 않은 칸을 내 검토 단계로 당겨 옴' },
  { k: 'next',   ic: 'skip_next',     ko: '다음 단계로', d: '칸마다 한 단계씩 앞으로' },
  { k: 'final',  ic: 'verified_user', ko: '최종으로',   d: '최종 승인을 기다리는 단계로' },
  { k: 'done',   ic: 'lock',          ko: '승인으로',   d: '승인 완료 — 칸이 잠김' },
  { k: 'draft',  ic: 'undo',          ko: '작성 중으로', d: '다시 고칠 수 있게 돌려보냄' },
];
export const targetOf = k => TARGETS.find(t => t.k === k) || TARGETS[0];
export const rankOf = (s, g) => s === 'done' ? 101 : s === 'final' ? 100 : s === 'review' ? 1 + (g || 0) : 0;
const inRv = (d, k, uid) => (((d && d.rv) || {})[k] || []).includes(uid);
const same = (a, b) => a.s === b.s && (a.s !== 'review' || (a.g || 0) === (b.g || 0));

/* 한 칸을 그 단계로 옮기는 방법 — { act, to, forced, fr } 또는 { skip: 까닭 }
   act: submit · ok · approve(늘 하던 넘기기) / jump(정한 단계로 바로 — 당겨 오기 · 담당이 옮기기) */
export function planFor(C, d, target, uid, isMgr){
  if(!d || d.removed) return { skip: '지운 칸' };
  const st = d.state || 'draft', g = d.stage || 0, n = C.rvCount(d), li = Math.max(0, n - 1), cur = rankOf(st, g);
  const teacher = (d.teacherUids || []).includes(uid);
  const FIRST = n ? { s: 'review', g: 0 } : { s: 'final', g: li }, FIN = { s: 'final', g: li }, DONE = { s: 'done', g: li };
  const skip = why => ({ skip: why });
  let to = null;
  if(target === 'draft'){
    if(!isMgr) return skip('나학평 담당만 돌려보냄');
    if(st === 'draft') return skip('이미 작성 중');
    to = { s: 'draft', g: 0 };
  } else if(target === 'review'){
    if(st !== 'draft') return skip(st === 'done' ? '이미 승인' : '이미 검토로 넘어감');
    to = FIRST;
  } else if(target === 'next'){
    if(st === 'done') return skip('이미 승인');
    to = st === 'draft' ? FIRST : st === 'review' ? (g + 1 < n ? { s: 'review', g: g + 1 } : FIN) : DONE;
  } else if(target === 'final'){
    if(cur >= 100) return skip(st === 'done' ? '이미 승인' : '이미 최종 대기');
    to = FIN;
  } else if(target === 'done'){
    if(st === 'done') return skip('이미 승인');
    to = DONE;
  } else if(target === 'mine'){
    if(st === 'done' || st === 'final') return skip(st === 'done' ? '이미 승인' : '이미 최종 대기');
    if(teacher) return skip('내가 맡은 칸');
    for(let k = st === 'draft' ? 0 : g + 1; k < n && !to; k++) if(inRv(d, 'r' + (k + 1), uid)) to = { s: 'review', g: k };
    if(!to && inRv(d, 'fin', uid)) to = FIN;
    if(!to) return skip(st === 'review' && inRv(d, 'r' + (g + 1), uid) ? '이미 내 단계' : '내 검토 단계가 없음');
  } else return skip('알 수 없는 단계');
  const fr = { s: st, g };
  if(same(fr, to)) return skip('이미 그 단계');
  // 늘 하던 넘기기로 되는 경우 — 맡은 선생님의 작성완료 · 지금 차례 검토관의 검토완료 · 최종 검토관의 승인
  if(st === 'draft' && teacher && same(to, FIRST)) return { act: 'submit', to, fr, forced: false };
  if(st === 'review' && inRv(d, 'r' + (g + 1), uid) && !teacher && same(to, g + 1 < n ? { s: 'review', g: g + 1 } : FIN)) return { act: 'ok', to, fr, forced: false };
  if(st === 'final' && to.s === 'done' && inRv(d, 'fin', uid)) return { act: 'approve', to, fr, forced: false };
  // 정한 단계로 바로 — 나학평 담당은 어디로든 · 검토관은 «아직 오지 않은 칸»을 내 단계로 / (마지막 검토 단계 · 최종 검토관) 최종으로 / (최종 검토관) 승인으로
  if(isMgr) return { act: 'jump', to, fr, forced: true };
  if(teacher) return skip(st === 'draft' ? '검토 순서를 건너뛸 수 없음 (내가 맡은 칸)' : '내가 맡은 칸');
  if(st !== 'draft' && st !== 'review') return skip('내 차례가 아님');
  if(to.s === 'review' && cur < rankOf('review', to.g) && inRv(d, 'r' + (to.g + 1), uid)) return { act: 'jump', to, fr, forced: true };
  if(to.s === 'final' && (inRv(d, 'fin', uid) || (n > 0 && n <= 6 && inRv(d, 'r' + n, uid)))) return { act: 'jump', to, fr, forced: true };
  if(to.s === 'done' && inRv(d, 'fin', uid)) return { act: 'jump', to, fr, forced: true };
  return skip('내 검토 단계가 아님');
}
/* 범위로 칸 고르기 — sc = { group: 'subj' | 'hr' | 'grp', secs: [반 id], items: [과목 열쇠 · 칸 종류] } */
export function groupOf(s){ return s.grp ? 'grp' : s.kind === 'subj' ? 'subj' : 'hr'; }
export function itemKey(C, s){ return s.kind === 'subj' ? C.normKey(s.name) : s.kind; }
export function pickSubs(C, subs, sc){
  const secs = new Set(sc.secs || []), items = new Set(sc.items || []);
  return (subs || []).filter(s => !s.removed && groupOf(s) === sc.group && (sc.group === 'grp' || secs.has(s.secId)) && items.has(itemKey(C, s)));
}
export function sumPlan(plans){
  const r = { go: 0, forced: 0, skip: 0, why: {}, acts: {} };
  (plans || []).forEach(p => { if(p.skip){ r.skip++; r.why[p.skip] = (r.why[p.skip] || 0) + 1; } else { r.go++; if(p.forced) r.forced++; r.acts[p.act] = (r.acts[p.act] || 0) + 1; } });
  return r;
}
/* 묶음 되돌리기 — 그 칸이 아직 묶음이 옮겨 둔 그 자리에 있는가 (그 뒤로 상태를 바꾼 사람이 없음) */
export function stillThere(d, it, bid){
  if(!d || d.removed) return false;
  return (d.state || 'draft') === it.ts && ((d.stage || 0) === (it.tg || 0) || it.ts !== 'review') && ((d.back || {}).bid || '') === bid;
}
export const toKo = (C, d, to) => C.stateOf(Object.assign({}, d, { state: to.s, stage: to.g || 0, log: [] })).ko;

/* ═══ 화면 ═══ */
let X = null;      // { A, C, fs, db, auth, notifyStaff, route, esc }
const ST = { term: '', step: 1, tab: 'apply', group: 'subj', secs: [], items: {}, target: '', msg: '' };
let BATCHES = null, M = null;
const fw = () => (X && X.A.isMgr) ? '바로 옮김' : '당겨 옴';      // 늘 하던 넘기기가 아닌 것 — 나학평 담당은 «바로 옮김», 검토관은 «당겨 옴»
const ic = n => `<span class="material-symbols-rounded bk-ic" aria-hidden="true">${n}</span>`;
const CSS = `
.bk-ic{font-size:18px;line-height:1;vertical-align:-4px}
.bk-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
.bk-step{display:flex;align-items:center;gap:8px;height:44px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink-2);font:inherit;font-size:13px;font-weight:800;cursor:pointer;min-width:0}
.bk-step b{display:inline-flex;width:22px;height:22px;border-radius:50%;align-items:center;justify-content:center;background:var(--line-soft);color:var(--ink-2);font-size:12px;flex:none}
.bk-step span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-step.on{border-color:var(--sb-green);color:var(--sb-green);background:var(--sb-mint-2)}.bk-step.on b{background:var(--sb-green);color:#fff}
.bk-step:disabled{opacity:.5;cursor:default}
.bk-sec{border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:12px 14px;margin-bottom:10px}
.bk-sh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;font-size:13.5px;font-weight:800;color:var(--ink)}
.bk-sh small{font-weight:600;color:var(--ink-2);font-size:12px}.bk-sp{flex:1}
.bk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}
.bk-grid.g3{grid-template-columns:repeat(3,1fr)}.bk-grid.tg{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
.bk-box{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:54px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);font:inherit;text-align:left;cursor:pointer;min-width:0;transition:transform .08s,border-color .12s,background .12s}
.bk-box:active{transform:scale(.98)}
.bk-box b{font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-box small{font-size:11.5px;color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-box.on{border-color:var(--sb-green);background:var(--sb-mint-2);box-shadow:inset 0 0 0 1px var(--sb-green)}
.bk-box.on b{color:var(--sb-green)}
.bk-box:disabled{opacity:.45;cursor:default}
.bk-box.tg{min-height:104px;gap:4px}.bk-box.tg .n{display:flex;gap:4px 6px;margin-top:2px;flex-wrap:wrap;min-width:0}      /* v286 패드에서 숫자 알약이 상자 밖으로 나가지 않게 줄바꿈 */
.bk-box{overflow:hidden}.bk-foot .nh-btn{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.bk-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
.bk-tile{border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:10px 14px;min-height:72px;display:flex;flex-direction:column;justify-content:center}
.bk-tile small{font-size:12px;color:var(--ink-2);font-weight:700}.bk-tile b{font-size:24px;font-weight:800;color:var(--ink);line-height:1.2;font-variant-numeric:tabular-nums}
.bk-tile.go b{color:var(--sb-green)}.bk-tile.fc b{color:#9A5B00}.bk-tile.sk b{color:var(--ink-2)}
.bk-bar{display:flex;height:10px;border-radius:100px;overflow:hidden;background:var(--line-soft);gap:2px;margin:2px 0 12px}
.bk-bar i{display:block;height:100%}.bk-bar .go{background:var(--sb-green)}.bk-bar .fc{background:#D99A1C}.bk-bar .sk{background:#B8C2BD}
.bk-tw{max-height:38vh;overflow:auto;border:1px solid var(--line);border-radius:10px}
.bk-t{width:100%;border-collapse:collapse;font-size:12.5px}
.bk-t th{position:sticky;top:0;background:var(--surface);text-align:left;font-size:11.5px;color:var(--ink-2);padding:7px 10px;border-bottom:1px solid var(--line);z-index:1}
.bk-t td{padding:7px 10px;border-bottom:1px solid var(--line-soft);vertical-align:middle;color:var(--ink)}
.bk-t tr.sk td{color:var(--ink-2)}
.bk-t th,.bk-t td{white-space:nowrap}.bk-t td:nth-child(2){white-space:normal;min-width:84px}
.bk-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px}
.bk-why{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.bk-rec{display:grid;grid-template-columns:150px 1fr auto;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:10px 14px;margin-bottom:8px;min-height:64px}
.bk-rec .w{font-size:12px;color:var(--ink-2)}.bk-rec .w b{display:block;font-size:13px;color:var(--ink)}
.bk-rec .m{min-width:0;font-size:12.5px;color:var(--ink)}.bk-rec .m div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-rec .a{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.bk-rec.off{opacity:.78}
.bk-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:28px 12px;color:var(--ink-2);font-size:13px}
.bk-empty .bk-ic{font-size:40px;color:var(--ink-3)}
.bk-msg{width:100%}
html[data-theme="dark"] .bk-tile.fc b{color:#E6C56A}html[data-theme="dark"] .bk-bar .sk{background:#4A5A53}
@media(max-width:720px){.bk-steps{grid-template-columns:repeat(2,1fr)}.bk-grid.g3{grid-template-columns:1fr}.bk-tiles{grid-template-columns:repeat(2,1fr)}.bk-rec{grid-template-columns:1fr}.bk-rec .a{justify-content:flex-start}.bk-box{min-height:56px}.bk-step{height:48px}.bk-foot .nh-btn{height:40px}}
`;
function css(){ if(document.getElementById('bk-css')) return; const s = document.createElement('style'); s.id = 'bk-css'; s.textContent = CSS; document.head.appendChild(s); }
export function init(x){ X = x; }
const live = () => X.A.SUBS.filter(s => !s.removed);
const secsSorted = () => ((X.A.TERM && X.A.TERM.sections) || []).slice().sort((a, b) => (a.gradeNo || 99) - (b.gradeNo || 99) || String(a.name).localeCompare(String(b.name), 'ko'));
function itemsOf(group){
  const { C } = X; const m = new Map();
  live().filter(s => groupOf(s) === group).forEach(s => { const k = itemKey(C, s); const o = m.get(k) || { k, name: s.kind === 'subj' ? s.name : (((C.KINDS[s.kind] || {}).ko || s.kind).split(' (')[0]), n: 0, o: s.order || 0 }; o.n++; m.set(k, o); });
  return [...m.values()].sort((a, b) => group === 'hr' ? 0 : (b.n - a.n || a.o - b.o));
}
function scope(){ return { group: ST.group, secs: ST.secs || [], items: ST.items[ST.group] || [] }; }
function picked(){ return pickSubs(X.C, live(), scope()); }
function plansOf(target){ const { A, C } = X; return picked().map(s => ({ s, p: planFor(C, s, target, A.CU.uid, A.isMgr) })); }
function targetsForMe(){ return TARGETS.filter(t => t.k === 'draft' ? X.A.isMgr : t.k === 'mine' ? !X.A.isMgr : true); }
function scopeLabel(){
  const { C, A } = X; const sc = scope(); const all = secsSorted();
  const its = itemsOf(sc.group).filter(i => sc.items.includes(i.k)).map(i => i.name);
  const itemTxt = its.length > 3 ? `${its.slice(0, 3).join(' · ')} 외 ${its.length - 3}` : its.join(' · ');
  if(sc.group === 'grp') return `조별 과목 — ${itemTxt}`;
  const ss = all.filter(s => sc.secs.includes(s.id));
  const secTxt = ss.length === all.length ? '전체 반' : ss.length > 3 ? `${ss.slice(0, 3).map(s => C.secLabel(s)).join(' · ')} 외 ${ss.length - 3}` : ss.map(s => C.secLabel(s)).join(' · ');
  void A; return `${sc.group === 'hr' ? '담임 칸' : '교과'} — ${secTxt} — ${itemTxt}`;
}

export function open(opt){
  const { A } = X; css();
  if(M) return M;      // 창은 하나만
  if(!A.TERM){ A.toast('학기를 먼저 골라 주세요', 'err'); return; }
  if(ST.term !== A.TERM.id){ ST.term = A.TERM.id; ST.step = 1; ST.tab = 'apply'; ST.secs = []; ST.items = {}; ST.target = ''; ST.msg = ''; BATCHES = null; }      // 학기가 바뀌면 고른 것 · 기록을 비움 (다른 학기의 반 · 과목이 섞이지 않게)
  ST.step = 1; ST.tab = (opt && opt.tab) || 'apply';      // 열 때마다 첫 걸음부터 (고른 범위는 남아 있음 — 확인 걸음으로 바로 들어가지 않게)
  M = A.modal(`${ic('alt_route')} 일괄 단계 적용`, '<div data-bk></div>', '', 'wide');
  M.onClose = () => { M = null; };
  M.body.addEventListener('click', onClick);
  M.body.addEventListener('input', e => { if(e.target.matches('[data-bkmsg]')) ST.msg = e.target.value; });
  draw();
  if(ST.tab === 'log') loadBatches();
  return M;
}
function draw(){
  if(!M) return; const box = M.body.querySelector('[data-bk]'); const { esc } = X;
  const stepBtn = (n, l, dis) => `<button class="bk-step ${ST.tab === 'apply' && ST.step === n ? 'on' : ''}" data-bkstep="${n}" ${dis ? 'disabled' : ''}><b>${n}</b><span>${l}</span></button>`;
  const nPick = picked().length;
  let h = `<div class="bk-steps">${stepBtn(1, '범위 고르기')}${stepBtn(2, '단계 고르기', !nPick)}${stepBtn(3, '확인 · 적용', !nPick || !ST.target)}<button class="bk-step ${ST.tab === 'log' ? 'on' : ''}" data-bktab="log"><b>${ic('history')}</b><span>적용한 기록</span></button></div>`;
  h += ST.tab === 'log' ? logHTML() : ST.step === 1 ? step1() : ST.step === 2 ? step2() : step3();
  box.innerHTML = h; void esc;
}
function step1(){
  const { C, esc } = X; const L = live();
  const gN = g => L.filter(s => groupOf(s) === g).length;
  const gb = (g, name, sub, icon) => `<button class="bk-box ${ST.group === g ? 'on' : ''}" data-bkgroup="${g}" ${gN(g) ? '' : 'disabled'}><b>${ic(icon)} ${name}</b><small>${sub} · ${gN(g)}칸</small></button>`;
  const secs = secsSorted(); const items = itemsOf(ST.group); const selI = ST.items[ST.group] || [];
  let h = `<div class="bk-sec"><div class="bk-sh">${ic('category')} 묶음</div><div class="bk-grid g3">${gb('subj', '교과', '반마다 있는 과목 칸', 'menu_book')}${gb('hr', '담임 칸', '출결 · 담임평가 · 특별활동 …', 'badge')}${gb('grp', '조별 과목', '학년 · 반이 섞인 칸', 'groups')}</div></div>`;
  if(ST.group !== 'grp'){
    const elem = secs.filter(s => s.gradeNo >= 1 && s.gradeNo <= 5);
    h += `<div class="bk-sec"><div class="bk-sh">${ic('school')} 학년 · 반 <small>${ST.secs.length} / ${secs.length}</small><span class="bk-sp"></span>
      ${elem.length ? `<button class="nh-btn xs" data-bksecs="elem">초등부 1~5학년</button>` : ''}<button class="nh-btn xs" data-bksecs="all">모두</button><button class="nh-btn xs" data-bksecs="none">해제</button></div>
      <div class="bk-grid">${secs.map(s => { const n = L.filter(x => groupOf(x) === ST.group && x.secId === s.id).length; return `<button class="bk-box ${ST.secs.includes(s.id) ? 'on' : ''}" data-bksec="${esc(s.id)}" ${n ? '' : 'disabled'}><b>${esc(C.secLabel(s))}</b><small>${n}칸</small></button>`; }).join('')}</div></div>`;
  }
  h += `<div class="bk-sec"><div class="bk-sh">${ic(ST.group === 'hr' ? 'list_alt' : 'auto_stories')} ${ST.group === 'hr' ? '담임 칸 목록' : '과목'} <small>${selI.length} / ${items.length}</small><span class="bk-sp"></span><button class="nh-btn xs" data-bkitems="all">모두</button><button class="nh-btn xs" data-bkitems="none">해제</button></div>
    ${items.length ? `<div class="bk-grid">${items.map(i => `<button class="bk-box ${selI.includes(i.k) ? 'on' : ''}" data-bkitem="${esc(i.k)}"><b>${esc(i.name)}</b><small>${i.n}칸</small></button>`).join('')}</div>` : `<div class="bk-empty">${ic('inbox')}이 묶음에는 칸이 없어요</div>`}</div>`;
  const n = picked().length;
  h += `<div class="bk-foot"><span class="ch ${n ? 'mint' : 'gray'}">고른 칸 ${n}</span>${n > BULK_MAX ? `<span class="ch warn">한 번에 ${BULK_MAX}칸까지</span>` : ''}<span class="bk-sp"></span><button class="nh-btn p" data-bkgo="2" ${n && n <= BULK_MAX ? '' : 'disabled'}>다음 — 단계 고르기</button></div>`;
  return h;
}
function step2(){
  const { esc } = X;
  let h = `<div class="bk-sec"><div class="bk-sh">${ic('flag')} 어느 단계로 <small>${esc(scopeLabel())}</small></div><div class="bk-grid tg">`;
  targetsForMe().forEach(t => { const r = sumPlan(plansOf(t.k).map(x => x.p));
    h += `<button class="bk-box tg ${ST.target === t.k ? 'on' : ''}" data-bktarget="${t.k}" ${r.go ? '' : 'disabled'}><b>${ic(t.ic)} ${t.ko}</b><small>${t.d}</small><span class="n"><span class="ch ${r.go ? 'mint' : 'gray'}">바뀜 ${r.go}</span>${r.forced ? `<span class="ch warn">${fw()} ${r.forced}</span>` : ''}<span class="ch gray">건너뜀 ${r.skip}</span></span></button>`; });
  h += `</div></div><div class="bk-foot"><button class="nh-btn" data-bkgo="1">이전 — 범위</button><span class="bk-sp"></span><button class="nh-btn p" data-bkgo="3" ${ST.target ? '' : 'disabled'}>다음 — 확인</button></div>`;
  return h;
}
function step3(){
  const { A, C, esc } = X; const P = plansOf(ST.target); const r = sumPlan(P.map(x => x.p)); const t = targetOf(ST.target);
  const tot = Math.max(1, P.length), plain = r.go - r.forced;
  const needMsg = r.forced > 0 || ST.target === 'draft';
  const rows = P.slice().sort((a, b) => (a.p.skip ? 1 : 0) - (b.p.skip ? 1 : 0)).map(({ s, p }) => `<tr class="${p.skip ? 'sk' : ''}"><td>${esc(A.whereOf(s))}</td><td><b>${esc(A.subLabel(s))}</b></td><td>${esc(C.stateOf(Object.assign({}, s, { log: [] })).ko)}</td>
    <td>${p.skip ? '—' : `<b>${esc(toKo(C, s, p.to))}</b>`}</td><td>${p.skip ? `<span class="ch gray">${esc(p.skip)}</span>` : p.forced ? `<span class="ch warn">${fw()}</span>` : '<span class="ch mint">내 차례</span>'}</td></tr>`).join('');
  return `<div class="bk-tiles"><div class="bk-tile"><small>고른 칸</small><b>${P.length}</b></div><div class="bk-tile go"><small>바뀜 · 내 차례</small><b>${plain}</b></div><div class="bk-tile fc"><small>바뀜 · ${fw()}</small><b>${r.forced}</b></div><div class="bk-tile sk"><small>건너뜀</small><b>${r.skip}</b></div></div>
    <div class="bk-bar" role="img" aria-label="바뀜 ${r.go} · 건너뜀 ${r.skip}"><i class="go" style="width:${plain / tot * 100}%"></i><i class="fc" style="width:${r.forced / tot * 100}%"></i><i class="sk" style="width:${r.skip / tot * 100}%"></i></div>
    <div class="bk-sec"><div class="bk-sh">${ic(t.ic)} ${t.ko} <small>${esc(scopeLabel())}</small></div>
      <div class="bk-tw"><table class="bk-t"><thead><tr><th>반</th><th>칸</th><th>지금</th><th>바뀔 단계</th><th>방식</th></tr></thead><tbody>${rows}</tbody></table></div></div>
    <div class="bk-sec"><div class="bk-sh">${ic('edit_note')} 까닭 <small>${needMsg ? '꼭 적어 주세요 — 칸 기록과 맡은 선생님 알림에 남아요' : '적지 않아도 돼요'}</small></div>
      <textarea class="nh-ta bk-msg" rows="2" data-bkmsg id="bk-msg" placeholder="예: 학기 마감 일정에 맞춰 한꺼번에 넘김">${esc(ST.msg)}</textarea>
      <div class="bk-why"><span class="ch gray">입력 내용은 그대로</span><span class="ch gray">묶음 한 줄로 기록</span><span class="ch gray">«적용한 기록»에서 되돌리기</span>${ST.target === 'done' ? '<span class="ch warn">승인하면 칸이 잠김</span>' : ''}</div></div>
    <div class="bk-foot"><button class="nh-btn" data-bkgo="2">이전 — 단계</button><span class="bk-sp"></span><button class="nh-btn ${ST.target === 'draft' || ST.target === 'done' ? 'r' : 'g'}" data-bkapply ${r.go ? '' : 'disabled'}>${r.go}칸 ${t.ko} 적용</button></div>`;
}
/* 묶음의 칸 목록 — 모양이 맞는 것만 (기록 문서를 그대로 믿지 않음) */
const itemsOfB = b => (Array.isArray(b && b.items) ? b.items : []).filter(x => x && typeof x === 'object' && typeof x.id === 'string');
/* 되돌린 묶음을 다시 적용할 칸 — 적용 전 단계에 그대로 있는 칸만, 같은 단계로 (담당은 어느 묶음이든 · 그 밖에는 내 권한으로 되는 칸만) */
function redoPlan(b){
  const { A, C } = X; const todo = [];
  itemsOfB(b).forEach(it => { const d = A.subOf(it.id); if(!d || d.removed || (d.state || 'draft') !== it.fs || (it.fs === 'review' && (d.stage || 0) !== (it.fg || 0))) return;
    const fr = { s: it.fs, g: it.fg || 0 }, to = { s: it.ts, g: it.tg || 0 };
    if(!['draft', 'review', 'final', 'done'].includes(to.s) || same(fr, to)) return;
    if(A.isMgr){ todo.push({ s: d, p: { act: 'jump', to, fr, forced: true } }); return; }
    const p = planFor(C, d, b.target, A.CU.uid, false); if(!p.skip && same(p.to, to)) todo.push({ s: d, p }); });
  return todo;
}
function logHTML(){
  const { A, esc } = X;
  if(BATCHES == null) return `<div class="bk-empty">${ic('hourglass_top')}불러오는 중…</div>`;
  if(!BATCHES.length) return `<div class="bk-empty">${ic('history')}아직 일괄로 적용한 기록이 없어요</div>`;
  const fmt = t => { const d = t && t.toDate ? t.toDate() : t ? new Date(t) : null; return d && !isNaN(d) ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };
  return BATCHES.slice(0, 40).map(b => { const its = itemsOfB(b); const there = its.filter(it => stillThere(A.subOf(it.id), it, b.id)).length;
    const back = b.undone ? redoPlan(b).length : 0; const un = Math.max(0, Math.floor(Number(b.undoneN) || 0));
    return `<div class="bk-rec ${b.undone ? 'off' : ''}"><div class="w"><b>${esc(fmt(b.at))}</b>${esc(b.byName || '')}</div>
      <div class="m"><div><b>${esc(b.toKo || '')}</b> · ${its.length}칸 ${b.undone ? `<span class="ch gray">되돌림 ${un}칸${b.undoneByName ? ' · ' + esc(b.undoneByName) : ''}</span>` : `<span class="ch ${there ? 'mint' : 'gray'}">그대로 ${there}칸</span>${un ? ` <span class="ch gray">일부 되돌림 ${un}칸</span>` : ''}`}</div><div title="${esc(b.label || '')}">${esc(b.label || '')}</div>${b.msg ? `<div title="${esc(b.msg)}">${ic('edit_note')} ${esc(b.msg)}</div>` : ''}</div>
      <div class="a"><button class="nh-btn xs" data-bkshow="${esc(b.id)}">칸 보기</button>${!b.undone && there ? `<button class="nh-btn xs w" data-bkundo="${esc(b.id)}">${there}칸 되돌리기</button>` : ''}${b.undone && back ? `<button class="nh-btn xs" data-bkredo="${esc(b.id)}">${back}칸 다시 적용</button>` : ''}</div></div>`; }).join('');
}
async function loadBatches(){
  const { A, fs, db } = X;
  try{
    const col = fs.collection(db, 'nhpBatches');
    const q = A.isMgr ? fs.query(col, fs.where('termId', '==', A.TERM.id)) : fs.query(col, fs.where('termId', '==', A.TERM.id), fs.where('byUid', '==', A.CU.uid));
    const snap = await fs.getDocs(q); const L = [];
    snap.forEach(d => L.push(Object.assign({ id: d.id }, d.data())));
    const ms = t => t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : 0;
    BATCHES = L.sort((a, b) => ms(b.at) - ms(a.at));
  }catch(e){ BATCHES = []; if(!/permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''))) A.toast('기록을 불러오지 못했어요 — ' + A.errText(e), 'err'); else A.toast('🔐 보안 규칙 v71이 게시되면 «적용한 기록»이 보여요', 'err'); }
  draw();
}
function onClick(e){
  const t = e.target.closest('[data-bkstep],[data-bktab],[data-bkgroup],[data-bksec],[data-bksecs],[data-bkitem],[data-bkitems],[data-bkgo],[data-bktarget],[data-bkapply],[data-bkshow],[data-bkundo],[data-bkredo]');
  if(!t || t.disabled) return; const d = t.dataset;
  const keepMsg = () => { const el = M && M.body.querySelector('[data-bkmsg]'); if(el) ST.msg = el.value; };
  keepMsg();
  if(d.bkstep){ ST.tab = 'apply'; ST.step = +d.bkstep; return draw(); }
  if(d.bktab){ ST.tab = 'log'; draw(); return loadBatches(); }
  if(d.bkgroup){ ST.group = d.bkgroup; ST.target = ''; return draw(); }
  if(d.bksec){ const i = ST.secs.indexOf(d.bksec); if(i >= 0) ST.secs.splice(i, 1); else ST.secs.push(d.bksec); ST.target = ''; return draw(); }
  if(d.bksecs){ const all = secsSorted(); ST.secs = d.bksecs === 'all' ? all.map(s => s.id) : d.bksecs === 'elem' ? all.filter(s => s.gradeNo >= 1 && s.gradeNo <= 5).map(s => s.id) : []; ST.target = ''; return draw(); }
  if(d.bkitem){ const L = ST.items[ST.group] = ST.items[ST.group] || []; const i = L.indexOf(d.bkitem); if(i >= 0) L.splice(i, 1); else L.push(d.bkitem); ST.target = ''; return draw(); }
  if(d.bkitems){ ST.items[ST.group] = d.bkitems === 'all' ? itemsOf(ST.group).map(i => i.k) : []; ST.target = ''; return draw(); }
  if(d.bkgo){ ST.step = +d.bkgo; return draw(); }
  if(d.bktarget){ ST.target = d.bktarget; return draw(); }
  if('bkapply' in d) return apply();
  if(d.bkshow) return showBatch(d.bkshow);
  if(d.bkundo) return undoBatch(d.bkundo);
  if(d.bkredo) return redoBatch(d.bkredo);
}
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
/* 한 칸 옮기기 — 상태 칸만 저장 (알림은 묶음에서 한 번에)
   서버의 지금 모습을 다시 읽어, 계획을 세울 때와 같은 단계일 때만 옮긴다 (그 사이 다른 분이 바꾼 칸은 건드리지 않음 · 기록 줄도 덮어쓰지 않음) */
const MOVED = 'bk-moved';
async function txMove(id, check, make){
  const { A, fs, db } = X; const ref = fs.doc(db, 'nhpSubjects', id); let patch = null;
  await fs.runTransaction(db, async tx => {
    const sn = await tx.get(ref); if(!sn.exists()) throw Object.assign(new Error('칸이 없어요'), { code: MOVED });
    const cur = Object.assign({ id }, sn.data());
    if(cur.removed || !check(cur)) throw Object.assign(new Error('그 사이 칸이 바뀌었어요'), { code: MOVED });
    patch = make(cur);
    tx.update(ref, Object.assign({}, patch, { backAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp(), updatedBy: A.CU.uid }));
  });
  const s0 = A.subOf(id); if(s0 && patch){ Object.assign(s0, patch); s0.backAt = s0.updatedAt = fs.Timestamp.now(); s0.updatedBy = A.CU.uid; }
  return patch;
}
const atFr = (cur, fr) => (cur.state || 'draft') === fr.s && (fr.s !== 'review' || (cur.stage || 0) === (fr.g || 0));
function moveOne(sub, plan, msg, bid){
  const { A, C } = X;
  return txMove(sub.id, cur => atFr(cur, plan.fr), cur => C.patchFor(cur, plan.act, A.me(), msg, plan.to, bid));
}
const whyOf = e => (e && e.code === MOVED) ? '그 사이 칸이 바뀜' : denied(e) ? '권한 없음' : X.A.errText(e);
async function pool(list, fn, n){ let i = 0; const run = async () => { while(i < list.length){ const k = i++; await fn(list[k], k); } }; await Promise.all(Array.from({ length: Math.min(n, list.length) }, run)); }
async function tell(uids, text, subjectId){
  const { A, fs, db, auth, notifyStaff } = X; const to = [...new Set(uids)].filter(u => u && u !== A.CU.uid);
  if(!to.length) return;
  try{ const bt = fs.writeBatch(db);
    to.slice(0, 200).forEach(u => bt.set(fs.doc(fs.collection(db, 'nhpNotifs')), { toUid: u, fromUid: A.CU.uid, fromName: A.CU.name || '', kind: 'bulk', termId: A.TERM.id, subjectId: subjectId || '', text: text.slice(0, 300), read: false, createdAt: fs.serverTimestamp() }));
    await bt.commit(); }catch(e){}
  try{ notifyStaff(auth, db, { uids: to, kind: 'etc', title: '🧭 나학평 — 단계가 바뀌었어요', body: text.slice(0, 120), link: 'nhp.html' }); }catch(e){}
}
/* 적용 — ① 묶음 기록을 먼저 남기고 ② 칸을 하나씩 옮기고 ③ 결과를 기록에 적는다 (중간에 끊겨도 옮겨진 칸은 묶음 번호로 찾아 되돌릴 수 있음) */
async function runBatch(todo, meta){
  const { A, C, fs, db } = X;
  const ref = fs.doc(fs.collection(db, 'nhpBatches')); const bid = ref.id;
  const items = todo.map(({ s, p }) => ({ id: s.id, fs: p.fr.s, fg: p.fr.g || 0, ts: p.to.s, tg: p.to.s === 'review' ? (p.to.g || 0) : C.lastRvIdx(s), act: p.act }));
  let logged = true;
  try{ await fs.setDoc(ref, { org: 'daniel', termId: A.TERM.id, byUid: A.CU.uid, byName: A.CU.name || '', at: fs.serverTimestamp(), kind: meta.kind || 'apply', target: meta.target || '', toKo: meta.toKo || '', label: (meta.label || '').slice(0, 300), msg: (meta.msg || '').slice(0, 500), n: 0, failed: 0, items, undone: false }); }
  catch(e){ if(!denied(e)) throw e; logged = false; }      // 규칙 v71 게시 전 — 기록 없이는 일괄 적용을 하지 않음
  if(!logged) throw Object.assign(new Error('🔐 보안 규칙 v71이 게시된 뒤부터 쓸 수 있어요 (되돌릴 기록을 남길 수 없어 적용하지 않았어요)'), { bkRule: true });
  let n = 0, f = 0, why = ''; const okIds = new Set(), tUids = [];
  window.showLoading && window.showLoading('적용하는 중…');
  try{
    await pool(todo, async ({ s, p }) => {
      try{ await moveOne(s, p, meta.msg, bid); n++; okIds.add(s.id); (s.teacherUids || []).forEach(u => tUids.push(u)); }
      catch(e){ f++; why = whyOf(e); }
      window.setLoadStep && window.setLoadStep(`적용하는 중… ${n + f}/${todo.length}`, Math.round((n + f) / todo.length * 100));
    }, 4);
  } finally { window.hideLoading && window.hideLoading(); }
  try{ await fs.updateDoc(ref, { n, failed: f, items: items.filter(it => okIds.has(it.id)) }); }catch(e){}
  if(n) tell(tUids, `${meta.tellHead || meta.toKo} · ${n}칸 (${A.CU.name || ''})${meta.msg ? ' — ' + meta.msg : ''}`, [...okIds][0]);
  BATCHES = null;
  return { n, f, why, bid };
}
async function apply(){
  const { A, C } = X; const t = targetOf(ST.target);
  const P = plansOf(ST.target); const todo = P.filter(x => !x.p.skip); const r = sumPlan(P.map(x => x.p));
  if(!todo.length) return;
  if(todo.length > BULK_MAX) return A.toast(`한 번에 ${BULK_MAX}칸까지 적용할 수 있어요`, 'err');
  const msg = (ST.msg || '').trim();
  if((r.forced > 0 || ST.target === 'draft') && !msg){ A.toast('까닭을 적어 주세요', 'err'); const el = document.getElementById('bk-msg'); if(el) el.focus(); return; }
  const nDraft = todo.filter(x => x.p.forced && x.p.fr.s === 'draft').length;
  const ok = await A.confirm(`일괄 적용 — ${t.ko}`, `<b>${todo.length}칸</b>을 <b>«${t.ko}»</b> 적용해요.${r.forced ? `<br>· ${fw()} ${r.forced}칸` : ''}${r.skip ? `<br>· 건너뛰는 칸 ${r.skip}칸` : ''}${ST.target === 'done' ? '<br>· 승인하면 칸이 <b>잠겨요</b>' : ''}${nDraft ? `<br>· 맡은 선생님이 아직 쓰는 중일 수 있는 칸 ${nDraft}칸 — 넘어가면 선생님은 «되돌려 와서 고치기» 뒤에 고칠 수 있어요` : ''}<br><span style="color:var(--ink-2)">입력 내용은 그대로예요. «적용한 기록»에서 되돌릴 수 있어요.</span>`, '적용', ST.target === 'draft' || ST.target === 'done');
  if(!ok) return;
  try{
    const res = await runBatch(todo, { target: ST.target, toKo: t.ko, label: scopeLabel(), msg, tellHead: `${scopeLabel()} — «${t.ko}»` });
    A.toast(res.f ? `${res.n}칸 적용 · ${res.f}칸은 못 함 — ${res.why}` : `${res.n}칸을 «${t.ko}» 적용했어요 ✓`, res.f ? 'err' : '');
    ST.msg = ''; ST.target = ''; ST.tab = 'log'; draw(); loadBatches();
    try{ X.route && X.route(true); }catch(e){}
  }catch(e){ window.hideLoading && window.hideLoading(); A.toast(e.bkRule ? e.message : '적용하지 못했어요 — ' + A.errText(e), 'err'); }
  void C;
}
function showBatch(id){
  const { A, C, esc } = X; const b = (BATCHES || []).find(x => x.id === id); if(!b) return;
  const ko = (d, s, g) => C.stateOf(Object.assign({}, d || {}, { state: s, stage: g || 0, log: [] })).ko;
  const rows = itemsOfB(b).map(it => { const d = A.subOf(it.id); const there = stillThere(d, it, b.id);
    return `<tr class="${there ? '' : 'sk'}"><td>${esc(d ? A.whereOf(d) : '')}</td><td><b>${esc(d ? A.subLabel(d) : '(지운 칸)')}</b></td><td>${esc(ko(d, it.fs, it.fg))}</td><td>${esc(ko(d, it.ts, it.tg))}</td><td>${d ? esc(C.stateOf(Object.assign({}, d, { log: [] })).ko) : '—'}</td><td>${there ? '<span class="ch mint">그대로</span>' : '<span class="ch gray">그 뒤 바뀜</span>'}</td></tr>`; }).join('');
  A.modal(`${ic('history')} 묶음 — ${esc(b.toKo || '')} · ${itemsOfB(b).length}칸`, `<div class="bk-tw" style="max-height:60vh"><table class="bk-t"><thead><tr><th>반</th><th>칸</th><th>적용 전</th><th>적용 뒤</th><th>지금</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="6">칸이 없어요</td></tr>'}</tbody></table></div>`, '', 'wide');
}
/* ↩ 묶음 되돌리기 — 아직 그 자리에 있는 칸만 적용 전 단계로 (그 뒤 바뀐 칸은 건너뜀)
   남은 칸이 있으면 묶음은 «되돌림»으로 닫지 않는다 — 나중에 남은 칸을 다시 되돌릴 수 있게 */
async function undoBatch(id){
  const { A, C, fs, db } = X; const b = (BATCHES || []).find(x => x.id === id); if(!b || b.undone) return;
  const its = itemsOfB(b);
  const L = its.map(it => ({ it, d: A.subOf(it.id) })).filter(x => stillThere(x.d, x.it, b.id));
  if(!L.length) return A.toast('되돌릴 수 있는 칸이 없어요 (그 뒤로 모두 바뀌었어요)', 'err');
  const rest = its.length - L.length;
  if(!(await A.confirm('↩ 묶음 되돌리기', `<b>${L.length}칸</b>을 적용 전 단계로 되돌려요.${rest ? `<br>· 그 뒤 바뀐 ${rest}칸은 건너뛰어요` : ''}<br><span style="color:var(--ink-2)">입력 내용은 그대로예요. 맡은 선생님께 알림이 가요.</span>`, '되돌리기'))) return;
  window.showLoading && window.showLoading('되돌리는 중…'); let n = 0, f = 0, why = ''; const tU = []; let first = '';
  try{
    await pool(L, async ({ it }) => {
      try{
        let how = '';
        await txMove(it.id, cur => { if(!stillThere(cur, it, b.id)) return false;
          how = C.undoOf(cur, A.CU.uid, A.isMgr) ? 'undo' : (it.act === 'submit' && C.canDo(cur, A.CU.uid, A.isMgr).withdraw) ? 'withdraw' : '';
          if(!how) throw Object.assign(new Error('그 뒤 칸에 저장이 있었어요'), { code: 'bk-saved' }); return true; },
          cur => C.patchFor(cur, how, A.me(), '묶음 되돌리기'));
        n++; first = first || it.id; ((A.subOf(it.id) || {}).teacherUids || []).forEach(x => tU.push(x));
      }catch(e){ f++; why = e && e.code === 'bk-saved' ? e.message : denied(e) ? '권한 없음 (그 뒤 칸에 저장이 있었어요)' : whyOf(e); }
    }, 4);
  } finally { window.hideLoading && window.hideLoading(); }
  if(n){ const left = its.filter(it => stillThere(A.subOf(it.id), it, b.id)).length; const tot = Math.max(0, Math.floor(Number(b.undoneN) || 0)) + n;
    try{ await fs.updateDoc(fs.doc(db, 'nhpBatches', b.id), Object.assign({ undoneAt: fs.serverTimestamp(), undoneBy: A.CU.uid, undoneByName: A.CU.name || '', undoneN: tot }, left ? {} : { undone: true })); }catch(e){}
    tell(tU, `${b.label || ''} — «${b.toKo || ''}» 묶음을 되돌렸어요 · ${n}칸 (${A.CU.name || ''})`, first); }
  A.toast(f ? `${n}칸 되돌림 · ${f}칸은 못 함${why ? ' — ' + why : ''}` : `${n}칸을 되돌렸어요 ✓`, f ? 'err' : '');
  BATCHES = null; draw(); loadBatches(); try{ X.route && X.route(true); }catch(e){}
}
/* ↻ 되돌린 묶음 다시 적용 — 적용 전 단계에 그대로 있는 칸만, 같은 단계로 (새 묶음으로 기록) */
async function redoBatch(id){
  const { A } = X; const b = (BATCHES || []).find(x => x.id === id); if(!b || !b.undone) return;
  const todo = redoPlan(b);
  if(!todo.length) return A.toast('다시 적용할 수 있는 칸이 없어요', 'err');
  const forced = todo.filter(x => x.p.forced).length;
  if(!(await A.confirm('↻ 다시 적용', `<b>${todo.length}칸</b>을 다시 <b>«${X.esc(b.toKo || '')}»</b> 적용해요.${forced ? `<br>· ${fw()} ${forced}칸` : ''}`, '다시 적용'))) return;
  try{ const res = await runBatch(todo, { target: b.target, toKo: b.toKo, label: b.label, msg: b.msg || '다시 적용', tellHead: `${b.label || ''} — «${b.toKo || ''}»` });
    A.toast(res.f ? `${res.n}칸 적용 · ${res.f}칸은 못 함 — ${res.why}` : `${res.n}칸을 다시 적용했어요 ✓`, res.f ? 'err' : ''); }
  catch(e){ window.hideLoading && window.hideLoading(); A.toast(e.bkRule ? e.message : '적용하지 못했어요 — ' + A.errText(e), 'err'); }
  draw(); loadBatches(); try{ X.route && X.route(true); }catch(e){}
}
/* ⏩ 칸 화면의 «내 단계로 당겨 오기» — 검토관이 아직 오지 않은 칸 하나를 (까닭을 적고) */
export function pullPlan(sub){ const { A, C } = X; if(A.isMgr || !sub) return null;
  if((sub.state === 'review' || sub.state === 'final') && (C.turnOf(sub) || []).includes(A.CU.uid)) return null;      // 이미 내 차례 — 늘 하던 단추로
  const p = planFor(C, sub, 'mine', A.CU.uid, false); return p.skip ? null : p; }
export async function pullOne(sub){
  const { A, C } = X; const p = pullPlan(sub); if(!p) return false;
  const ko = toKo(C, sub, p.to);
  const msg = await A.prompt('⏩ 내 단계로 당겨 오기', `<b>${X.esc(C.stateOf(Object.assign({}, sub, { log: [] })).ko)}</b> → <b>${X.esc(ko)}</b> · 까닭`, '', { multi: true, required: '까닭을 적어 주세요', ok: '당겨 오기', ph: '예: 마감 일정에 맞춰 검토를 먼저 시작', help: '입력 내용은 그대로예요. 맡은 선생님께 알림이 가고, 잘못 눌렀다면 «되돌리기»로 돌아갈 수 있어요.' });
  if(msg == null) return false;
  try{ await moveOne(sub, p, msg.trim());
    tell(sub.teacherUids || [], `${A.whereOf(sub)} · ${A.subLabel(sub)} — «${ko}» 당겨 옴 (${A.CU.name || ''}) — ${msg.trim()}`, sub.id);
    A.toast('당겨 왔어요 ✓'); return true;
  }catch(e){ A.toast('당겨 오지 못했어요 — ' + (e && e.code === MOVED ? '그 사이 칸이 바뀌었어요 (새로 보기 뒤 다시 해 주세요)' : denied(e) ? '권한 없음 (🔐 보안 규칙 v71이 게시되면 쓸 수 있어요)' : A.errText(e)), 'err'); return false; }
}
