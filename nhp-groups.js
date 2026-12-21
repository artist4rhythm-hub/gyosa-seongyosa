/* ═══════════════════════════════════════════════════════════
   👥 nhp-groups.js — 나학평 조별 칸 (v144 · 학기 설정 › 🧩 칸 › 👥 조별 과목)
   · v290 조 칸을 만들 때 출력 꼬리표(printKdA · printKdB)도 바탕 칸에서 이어받음
   · 반편성 › 조 편성(groupSets)에서 짠 조마다 칸 하나 — 지혜의 계단 · 예배처럼 학년 · 반이 섞인 수업
   · 맡은 선생님 = 조 담당 · 학생 = 조원 (이 학기 나학평 반에 있는 학생만)
   · «조별 과목으로 바꾸기»: 반마다 있던 칸(작성 중인 것만)의 평가 틀 · 학생 입력을 조 칸으로 옮기고, 반마다 칸은 «빠진 칸»으로 보관
   · «조 편성에서 다시 맞추기»: 조원 · 담당이 바뀌면 칸도 따라감 (다른 조로 옮긴 학생의 입력은 학생을 따라감)
   · 검토 순서: 담임 검토 단계는 건너뛰고 검토관 → 최종 승인 (검토 순서 › «반마다 다른 분»의 «👥 조별 칸»으로 따로 정할 수 있음)
   ═══════════════════════════════════════════════════════════ */
let A = null, C = null, esc = null, FS = null;
const bind0 = a => { A = a; C = a.C; esc = a.esc; FS = a.FS; };

const termStudents = () => { const s = new Set(); ((A.TERM && A.TERM.sections) || []).forEach(x => (x.students || []).forEach(id => s.add(id))); return s; };
const secOfStudent = sid => ((A.TERM && A.TERM.sections) || []).find(x => (x.students || []).includes(sid)) || null;
export const grpCells = () => A.SUBS.filter(s => s.grp && !s.removed);
function finalize(cell){
  const r = C.rvForSub(A.TERM, C.GRP_SEC, cell);
  const d = Object.assign({ state: 'draft', stage: 0, log: [], removed: false, printName: '', printTeacher: '' }, cell, { rv: r.rv, rvL: r.rvL, finL: r.finL });
  d.turn = C.turnOf(d);
  d.cnt = { done: 0, total: (cell.studentIds || []).length };
  return d;
}
async function commit(ops){
  for(let i = 0; i < ops.length; i += 400){
    const bt = FS.writeBatch(A.db);
    ops.slice(i, i + 400).forEach(o => { if(o.del) bt.delete(o.ref); else if(o.upd) bt.update(o.ref, o.data); else if(o.merge) bt.set(o.ref, o.data, { merge: true }); else bt.set(o.ref, o.data); });
    await bt.commit();
  }
}

/* ── 학기 설정 › 칸 안의 묶음 ── */
export function paneHTML(a){
  bind0(a);
  const cells = grpCells();
  const sets = A.GSETS || [];
  const by = {};
  cells.forEach(s => { const k = `${s.grp.set}|${C.normKey(s.name)}`; (by[k] = by[k] || { set: s.grp.set, setName: s.grp.setName, name: s.name, cells: [] }).cells.push(s); });
  const rows = Object.values(by);
  const setOf = id => sets.find(x => x.id === id);
  let h = `<div class="nh-sec" style="margin-top:18px">👥 <b>조별 과목</b> <small>학년 · 반이 섞인 수업 — 반편성 › 조 편성의 조마다 칸 하나 (맡은 선생님 = 조 담당)</small><span class="nh-sp"></span>
      <button class="nh-btn xs g" data-gp="make">＋ 조별 과목으로 만들기</button>${rows.length ? '<button class="nh-btn xs" data-gp="sync">🔄 조 편성에서 다시 맞추기</button>' : ''}<button class="nh-btn xs" data-gp="tm" title="조별 과목으로 바꾸기 · 다시 맞추기 직전 모습으로 되살려요">⏱ 조 편성 타임머신</button><a class="nh-btn xs ghost" href="class.html#groups" target="_blank" rel="noopener">반편성 › 조 편성 열기 ↗</a></div>`;
  if(!sets.length) h += `<div class="nh-desc">이 학기(${esc(C.termLabel(A.TERM))}) 조 편성이 아직 없어요 — 반편성 › 👥 조 편성에서 «지혜의 계단 조»를 먼저 만들어 주세요.</div>`;
  if(!rows.length) return h + (sets.length ? `<div class="nh-desc">아직 조별 과목이 없어요. «＋ 조별 과목으로 만들기»로 «지혜의 계단» · «예배»를 조마다 칸으로 바꿀 수 있어요 (반마다 칸에 이미 쓴 내용은 학생을 따라 옮겨져요).</div>` : '');
  h += rows.map(r => {
    const st = setOf(r.set);
    const diff = st ? syncPlan(r, st) : null;
    return `<div class="stg" style="margin-top:6px"><div class="h"><b style="font-size:13.5px">${esc(r.name)}</b><span class="ch gray">${esc(r.setName || (st && st.name) || '조 편성')}</span>
        ${!st ? '<span class="ch red">조 편성이 지워졌어요</span>' : diff && diff.n ? `<span class="ch warn" title="조 편성이 바뀌었어요">맞출 것 ${diff.n}</span>` : '<span class="ch ok">조 편성과 같음</span>'}</div>
      <div class="pk">${r.cells.sort((a, b) => String(a.grp.name).localeCompare(String(b.grp.name), 'ko', { numeric: true })).map(s => `<span class="p" style="padding-right:11px"><b style="cursor:pointer" data-open="${esc(s.id)}">${esc(s.grp.name)}</b> <small style="color:var(--ink-3)">${(s.studentIds || []).length}명 · ${esc((s.teacherUids || []).map(A.staffName).filter(Boolean).join(', ') || '담당 없음')}</small> ${A.stateChip(s)}</span>`).join('')}</div></div>`;
  }).join('');
  return h;
}
export function bindPane(a, el, rerender){
  bind0(a);
  el.querySelectorAll('[data-gp]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    if(b.dataset.gp === 'make') await makeDialog(rerender);
    if(b.dataset.gp === 'sync') await syncAll(rerender);
    if(b.dataset.gp === 'tm') await openGrpTM(rerender);
  });
}

/* 학생 입력 읽기 — 못 읽으면 던짐 (빈 입력으로 잘못 알고 옮기거나 칸을 보관하지 않게) */
async function readEnt(id){ const snap = await FS.getDoc(FS.doc(A.db, 'nhpEntries', id)); return { exists: snap.exists(), rows: (snap.exists() && snap.data().rows) || {} }; }
/* 반마다 칸을 듣는데 이 편성의 어느 조에도 없는 학생 */
function orphansOf(cells, set){
  const inG = new Set(); (set.groups || []).forEach(g => (g.members || []).forEach(x => inG.add(x)));
  const out = new Set(); cells.forEach(s => A.subStudents(s).forEach(sid => { if(!inG.has(sid)) out.add(sid); }));
  return [...out];
}
const eqSet = (a, b) => JSON.stringify((a || []).slice().sort()) === JSON.stringify((b || []).slice().sort());

/* ═══ ＋ 조별 과목으로 만들기 ═══ */
async function makeDialog(rerender){
  await A.loadGroupSets();
  const sets = A.GSETS || [];
  if(!sets.length){ A.toast('이 학기 조 편성이 없어요 — 반편성 › 👥 조 편성에서 먼저 만들어 주세요.', 'err'); return; }
  const subj = A.SUBS.filter(s => s.kind === 'subj' && !s.removed && !s.grp);
  const names = {}; subj.forEach(s => { const k = C.normKey(s.name); (names[k] = names[k] || { name: s.name, cells: [] }).cells.push(s); });
  const opts = Object.values(names).sort((a, b) => b.cells.length - a.cells.length || a.name.localeCompare(b.name, 'ko'));
  const guess = opts.find(o => /지혜/.test(o.name)) || opts[0];
  const m = A.modal('👥 조별 과목으로 만들기', `<div class="nh-desc">반편성 › 조 편성의 <b>조마다 칸 하나</b>를 만들어요. 맡은 선생님 = 조 담당 · 학생 = 조원(이 학기 나학평 반에 있는 학생만).</div>
    <div class="frow"><div class="fl"><label>조 편성</label><select class="nh-sel" data-k="set">${sets.map(x => `<option value="${esc(x.id)}">${esc(x.name)} · ${(x.groups || []).length}조</option>`).join('')}</select></div>
      <div class="fl"><label>과목</label><select class="nh-sel" data-k="name">${opts.map(o => `<option value="${esc(o.name)}"${o === guess ? ' selected' : ''}>${esc(o.name)} · 반마다 칸 ${o.cells.length}개</option>`).join('')}<option value="__new">— 새 과목 (반마다 칸 없음) —</option></select></div>
      <div class="fl" data-newname style="display:none"><label>새 과목 이름</label><input class="nh-in" data-k="newname" placeholder="예: 예배"></div></div>
    <div data-pv></div>`, '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>만들기</button>', 'mid');
  const pv = m.box.querySelector('[data-pv]');
  const cur = () => { const nm = m.box.querySelector('[data-k="name"]').value; const set = sets.find(x => x.id === m.box.querySelector('[data-k="set"]').value); return { nm, set, src: nm === '__new' ? null : names[C.normKey(nm)] }; };
  const draw = async () => {
    const { nm, set, src } = cur();
    m.box.querySelector('[data-newname]').style.display = nm === '__new' ? '' : 'none';
    const TS = termStudents();
    const nIn = (set.groups || []).reduce((n, g) => n + (g.members || []).filter(x => TS.has(x)).length, 0);
    const already = grpCells().some(s => s.grp.set === set.id && C.normKey(s.name) === C.normKey(nm === '__new' ? '' : nm));
    if(!src){ pv.innerHTML = `<div class="nh-info">${(set.groups || []).length}조 · 조원 ${nIn}명 — 빈 평가 틀로 만들어요.</div>`; return; }
    const ents = {}; await Promise.all(src.cells.map(async s => { const e = await A.getEntry(s.id, true); ents[s.id] = Object.keys((e && e.rows) || {}).length; }));
    const busy = src.cells.filter(s => s.state !== 'draft');
    const orph = orphansOf(src.cells, set);
    const base = src.cells.slice().sort((a, b) => (((b.setup || {}).items || []).length - ((a.setup || {}).items || []).length))[0];
    pv.innerHTML = `${already ? '<div class="nh-warn">이 편성으로 만든 같은 과목 조별 칸이 이미 있어요 — «🔄 다시 맞추기»를 쓰세요.</div>' : ''}
      <div class="nh-desc"><b>반마다 칸 ${src.cells.length}개 → 조 칸 ${(set.groups || []).length}개</b> (조원 ${nIn}명)</div>
      <div class="tlist">${src.cells.map(s => `<div class="tl-row"><span>✓</span><div><b>${esc(C.secLabel(A.secOf(s.secId)))}</b> ${A.stateChip(s)} <small style="color:var(--ink-3)">입력 ${ents[s.id]}명 · 항목 ${((s.setup || {}).items || []).length}개</small></div><span></span></div>`).join('')}</div>
      <div class="fl" style="margin-top:8px"><label>조 칸의 평가 틀 (어느 반 것을 쓸까요)</label><select class="nh-sel" data-k="base">${src.cells.map(s => `<option value="${esc(s.id)}"${s === base ? ' selected' : ''}>${esc(C.secLabel(A.secOf(s.secId)))} · ${esc((C.TYPES[s.type] || C.TYPES.E).short)} · 항목 ${((s.setup || {}).items || []).length}개</option>`).join('')}</select></div>
      ${busy.length ? `<div class="nh-info">검토 중 · 승인된 칸 ${busy.length}개(${busy.map(s => esc(C.secLabel(A.secOf(s.secId)))).join(', ')})의 입력도 함께 옮겨요 — 조 칸은 «작성 중»부터 조 담당이 다시 올리고 검토해요. (이미 확정한 원본은 그대로)</div>` : ''}
      ${orph.length ? `<div class="nh-warn">이 편성의 어느 조에도 없는 학생 ${orph.length}명 — ${orph.slice(0, 12).map(x => esc(A.stuName(x))).join(', ')}${orph.length > 12 ? ' …' : ''}<br>만들면 이 학생들은 «${esc(src.name)}»이(가) 나학평에서 빠져요 (쓴 내용은 보관된 반마다 칸에 남음). 먼저 반편성 › 조 편성에서 조에 넣어 주세요.</div>` : ''}
      <div class="nh-info">반마다 칸은 «빠진 칸»으로 <b>보관</b>돼요 (지우지 않음). 이미 쓴 5단계 · 서술 · 점수는 <b>같은 글의 항목끼리</b> 학생을 따라 조 칸으로 옮겨져요.</div>`;
  };
  m.box.querySelectorAll('[data-k="set"],[data-k="name"]').forEach(x => x.onchange = draw);
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const { nm, set, src } = cur();
    const name = nm === '__new' ? m.box.querySelector('[data-k="newname"]').value.trim() : nm;
    if(!name) return A.toast('과목 이름을 넣어 주세요.', 'err');
    if(grpCells().some(s => s.grp.set === set.id && C.normKey(s.name) === C.normKey(name))) return A.toast('이미 있어요 — «🔄 다시 맞추기»를 쓰세요.', 'err');
    const baseId = (m.box.querySelector('[data-k="base"]') || {}).value;
    const orph = src ? orphansOf(src.cells, set) : [];
    m.close();
    if(orph.length && !(await A.confirm('조에 없는 학생', `이 편성의 어느 조에도 없는 학생 ${orph.length}명은 «${esc(name)}»이(가) 나학평에서 빠져요.<br>그래도 만들까요? (먼저 조에 넣으려면 «취소»)`, '그래도 만들기', true))) return;
    await makeGroupSubject(set, name, src ? src.cells : [], baseId);
    rerender();
  };
  draw();
}
/* 반마다 칸(작성 중 · 검토 중 · 승인 모두) → 조마다 칸
   · 보안 규칙상 학생 입력 문서는 «칸이 이미 있어야» 쓸 수 있어서 ① 입력 읽기 ② 조 칸 만들기 ③ 입력 옮기기 ④ 반마다 칸 보관 순서로
   · ②~④ 중 하나라도 안 되면 만든 조 칸 · 입력을 지워 처음으로 되돌림 (반마다 칸은 그대로 — 다시 하면 됨) */
export async function makeGroupSubject(set, name, srcCells, baseId, a){
  if(a) bind0(a);
  const TS = termStudents();
  const src = (srcCells || []).filter(s => !s.removed);
  const base = src.find(s => s.id === baseId) || src[0] || null;
  const type = base ? (base.type || 'E') : 'E';
  const setup = base ? JSON.parse(JSON.stringify(base.setup || {})) : C.emptySetup('E');
  const order = src.length ? Math.min(...src.map(s => s.order || 100)) : 150;
  window.showLoading && showLoading('조 칸을 만드는 중…');
  const made = [], madeEnt = [];
  const before = snapCells(src.concat(grpCells().filter(s => s.grp.set === set.id && C.normKey(s.name) === C.normKey(name))));      // ⏱ v222 바꾸기 직전 모습
  try{
    // ① 반마다 칸의 학생 입력 (못 읽으면 아무것도 바꾸지 않음)
    const ent = {}; for(const s of src) ent[s.id] = (await readEnt(s.id)).rows;
    // ② 조 칸
    const plan = [], ops1 = [];
    (set.groups || []).forEach(g => {
      const ids = (g.members || []).filter(x => TS.has(x));
      const ref = FS.doc(FS.collection(A.db, 'nhpSubjects'));
      const cell = finalize({ kind: 'subj', name, order, type, setup: C.keepTn(JSON.parse(JSON.stringify(setup)), null), teacherUids: (g.teachers || []).slice(), lessonIds: base ? (base.lessonIds || []) : [],
        printName: base ? (base.printName || '') : '', printKdA: base ? (base.printKdA || '') : '', printKdB: base ? (base.printKdB || '') : '', secId: '__grp', termId: A.TERM.id, org: C.ORG, studentIds: ids,
        grp: { set: set.id, gid: g.id, name: g.name || '', setName: set.name || '' }, inheritedFrom: base ? (base.inheritedFrom || '') : '' });
      ops1.push({ ref, data: Object.assign(cell, { createdAt: FS.serverTimestamp(), updatedBy: A.CU.uid }) });
      plan.push({ ref, ids });
    });
    await commit(ops1); plan.forEach(x => made.push(x.ref.id));
    // ③ 학생 입력 옮기기 (같은 글의 항목 · 서술 · 점수 칸끼리)
    let moved = 0; const ops2 = [];
    plan.forEach(({ ref, ids }) => {
      const rows = {};
      ids.forEach(sid => {
        const from = src.find(s => A.subStudents(s).includes(sid));
        const r = from && (ent[from.id] || {})[sid];
        if(!r) return;
        const mr = C.mapRow(r, from.setup, setup); if(mr && Object.keys(mr).length){ rows[sid] = mr; moved++; }
      });
      if(Object.keys(rows).length) ops2.push({ ref: FS.doc(A.db, 'nhpEntries', ref.id), data: { termId: A.TERM.id, subjectId: ref.id, secId: '__grp', kind: 'subj', rows, createdAt: FS.serverTimestamp(), updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid } });
    });
    await commit(ops2); ops2.forEach(o => madeEnt.push(o.ref.id));
    // ④ 반마다 칸 보관 (승인된 칸은 규칙상 «빠진 칸» 표시만 바꿀 수 있음)
    await commit(src.map(s => ({ ref: FS.doc(A.db, 'nhpSubjects', s.id), upd: 1, data: s.state === 'done'
      ? { removed: true, turn: [], updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }
      : { removed: true, turn: [], grpTo: set.id, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid } })));
    keepGrp('make', name, set, before, made, src.length);
    A.toast(`«${name}» 조 칸 ${(set.groups || []).length}개를 만들었어요 ✓${moved ? ` (학생 ${moved}명 입력을 옮김)` : ''}`);
  }catch(e){
    console.error(e);
    let undone = false;
    if(made.length){ try{ await commit(madeEnt.map(id => ({ del: 1, ref: FS.doc(A.db, 'nhpEntries', id) })).concat(made.map(id => ({ del: 1, ref: FS.doc(A.db, 'nhpSubjects', id) })))); undone = true; }catch(e2){ console.error(e2); } }
    A.toast('만들지 못했어요 — ' + A.errText(e) + (made.length ? (undone ? ' (만들던 조 칸은 지워서 처음으로 되돌렸어요 — 다시 해 보세요)' : ' (만들던 조 칸이 남았을 수 있어요 — 칸 목록을 확인해 주세요)') : ''), 'err');
  }
  window.hideLoading && hideLoading();
}

/* 조 칸의 조원 · 담당을 바꾸는 한 묶음 (검토관 · 차례 · 학생 수도 함께) */
function memb(c, ids, extra){
  const nd = Object.assign({}, c, { studentIds: ids }, extra || {}); const rv = C.rvForSub(A.TERM, C.GRP_SEC, nd);
  return Object.assign({ studentIds: ids, rv: rv.rv, rvL: rv.rvL, finL: rv.finL, turn: C.turnOf(Object.assign(nd, { rv: rv.rv })), cnt: { done: Math.min((c.cnt || {}).done || 0, ids.length), total: ids.length }, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }, extra || {});
}

/* ═══ ⏱ v222 조 편성 타임머신 ═══
   · «조별 과목으로 만들기» · «다시 맞추기» · «되살리기» 직전의 칸 모습(뺐는지 · 조원 · 담당 · 조 이름)을 nhpKeep(kind 'groups')에 남김 — 보안 규칙 v60 게시 뒤부터
   · 학생 입력은 건드리지 않음: 만들 때 · 맞출 때 예전 칸의 입력을 지우지 않으므로, 칸을 그때 모습으로 돌리면 그때 입력이 그대로 보임
   · 되살리면 그 뒤에 새로 생긴 조 칸은 «뺀 칸»으로(지우지 않음 · 승인된 칸도 접기만) · 승인되어 잠긴 칸의 조원 · 담당은 그대로 두고,
     그 때문에 학생이 두 칸에 들거나 빠지게 되면 되살리지 않음 */
function snapCells(cells){
  const o = {};
  (cells || []).forEach(s => { o[s.id] = { label: s.grp ? `${s.name} · ${s.grp.name || ''}` : `${s.name} · ${C.secLabel(A.secOf(s.secId)) || ''}`, g: s.grp ? 1 : 0, removed: !!s.removed, grpTo: s.grpTo || '',
    studentIds: s.grp ? (s.studentIds || []).slice() : null, teacherUids: (s.teacherUids || []).slice(), gname: s.grp ? (s.grp.name || '') : '' }; });
  return o;
}
function keepGrp(op, name, set, cells, made, n){
  try{ if(A.keep) A.keep('groups', { op, name, setId: set.id, setName: set.name || '', cells, made: (made || []).slice() }, `${{ make: '조별 과목으로 바꿈', sync: '다시 맞추기', back: '되살리기 직전' }[op]} · ${name}`.slice(0, 60), n || Object.keys(cells).length); }catch(e){ console.warn('조 편성 보관', e); }
}
const tmMs = t => (t && typeof t.toMillis === 'function') ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : 0);
const sameIds = (a, b) => eqSet(a || [], b || []);
/* 그때 모습과 지금이 다른 칸 → 무엇을 바꿀지 */
function backPlan(v){
  const d = v.data || {}; const out = { todo: [], locked: 0, gone: 0, made: [] };
  Object.keys(d.cells || {}).forEach(id => { const w = d.cells[id]; const cur = A.subOf(id); if(!cur){ out.gone++; return; }
    const diff = (!!cur.removed !== !!w.removed) || ((cur.grpTo || '') !== (w.grpTo || '')) || (w.g && (!sameIds(cur.studentIds, w.studentIds) || !sameIds(cur.teacherUids, w.teacherUids) || ((cur.grp || {}).name || '') !== (w.gname || '')));
    if(!diff) return;
    if(cur.state === 'done'){      // 승인되어 잠긴 칸 — 규칙상 «뺐는지»만 바꿀 수 있음 (조원 · 담당 · 조로 옮긴 표시는 그대로)
      if(!!cur.removed !== !!w.removed) out.todo.push({ cur, w, lk: 1 }); else out.locked++; return; }
    out.todo.push({ cur, w }); });
  (d.made || []).forEach(id => { const cur = A.subOf(id); if(cur && !cur.removed) out.made.push(cur); });
  // 그때는 없던 같은 과목의 조 칸 (그 뒤 «다시 맞추기»로 생긴 것 따위) — 함께 접어야 학생이 두 칸에 들지 않음
  A.SUBS.filter(s => s.grp && !s.removed && s.grp.set === d.setId && C.normKey(s.name) === C.normKey(d.name || '') && !(s.id in (d.cells || {})) && !out.made.some(c => c.id === s.id)).forEach(s => out.made.push(s));
  // 되살린 뒤 모습을 미리 맞춰 봄 — 승인되어 잠긴 칸 때문에 학생이 두 칸에 들거나 어느 칸에도 없게 되면 되살리지 않음
  const fam = {}; const put = (c, live, ids) => { fam[c.id] = { live, ids }; };
  A.SUBS.filter(s => (s.id in (d.cells || {})) || out.made.some(c => c.id === s.id)).forEach(c => put(c, !c.removed, A.subStudents(Object.assign({}, c, { removed: false }))));
  const nowIn = {}; Object.values(fam).forEach(f => { if(f.live) f.ids.forEach(sid => { nowIn[sid] = (nowIn[sid] || 0) + 1; }); });
  out.todo.forEach(({ cur, w, lk }) => put(cur, !w.removed, (w.g && !lk) ? (w.studentIds || []) : A.subStudents(Object.assign({}, cur, { removed: false }))));
  out.made.forEach(c => { fam[c.id].live = false; });
  const thenIn = {}; Object.values(fam).forEach(f => { if(f.live) f.ids.forEach(sid => { thenIn[sid] = (thenIn[sid] || 0) + 1; }); });
  out.twice = Object.keys(thenIn).filter(sid => thenIn[sid] > 1 && !(nowIn[sid] > 1)); out.none = Object.keys(nowIn).filter(sid => !thenIn[sid]);
  out.lkFold = out.made.filter(c => c.state === 'done').length + out.todo.filter(x => x.lk && x.w.removed).length;
  return out;
}
/* 되살리면 자리를 옮기는 학생 가운데 — 지금 칸에 쓴 입력이 돌아갈 칸의 입력과 다른 학생 수 (그 입력은 지금 칸에 남음) */
async function backLoss(P){
  const now = {}, then = {};
  P.made.forEach(c => A.subStudents(c).forEach(sid => { now[sid] = c; }));
  P.todo.forEach(({ cur, w }) => { if(!cur.removed) A.subStudents(cur).forEach(sid => { now[sid] = now[sid] || cur; });
    if(!w.removed) (w.g ? (w.studentIds || []) : A.subStudents(Object.assign({}, cur, { removed: false }))).forEach(sid => { then[sid] = cur; }); });
  const ent = {}; const rowsOf = async c => { if(!(c.id in ent)){ try{ ent[c.id] = (await readEnt(c.id)).rows; }catch(e){ ent[c.id] = null; } } return ent[c.id]; };
  let n = 0, unk = false;
  for(const sid of Object.keys(now)){ const a = now[sid], b = then[sid]; if(!b || a.id === b.id) continue;
    const ra = await rowsOf(a), rb = await rowsOf(b); if(ra == null || rb == null){ unk = true; continue; }
    const x = ra[sid]; if(!x || !Object.keys(x).length) continue;
    const y = rb[sid] ? C.mapRow(rb[sid], b.setup, a.setup) : null;
    if(JSON.stringify(x) !== JSON.stringify(y || {}) && JSON.stringify(x) !== JSON.stringify(rb[sid] || {})) n++; }
  return { n, unk };
}
async function backTo(v, rerender){
  const P = backPlan(v); const d = v.data || {};
  if(P.twice.length || P.none.length) return A.confirm('⏱ 지금은 되살릴 수 없어요', `승인되어 잠긴 칸이 있어 이대로 되살리면 ${[P.twice.length ? `학생 ${P.twice.length}명이 두 칸에 들고` : '', P.none.length ? `학생 ${P.none.length}명이 어느 칸에도 없게 돼요` : ''].filter(Boolean).join(', ').replace(/들고$/, '들게 돼요')}.<br>${esc(P.twice.concat(P.none).slice(0, 10).map(A.stuName).join(', '))}${P.twice.length + P.none.length > 10 ? ' …' : ''}<br><br>최종 검토관이 잠긴 칸을 «🔓 다시 열기» 한 뒤에 다시 눌러 주세요. 아무것도 바꾸지 않았어요.`, '알겠어요');
  if(!P.todo.length && !P.made.length) return A.toast(P.locked ? '바뀐 칸이 모두 승인되어 잠겨 있어요 — «다시 열기» 한 뒤에 되살릴 수 있어요.' : '지금과 같아요 — 되살릴 것이 없어요.', P.locked ? 'err' : '');
  window.showLoading && showLoading('살펴보는 중…'); let loss = { n: 0, unk: false };
  try{ loss = await backLoss(P); }catch(e){ loss.unk = true; } window.hideLoading && hideLoading();
  const tch = [...new Set(P.todo.map(x => x.cur).concat(P.made).flatMap(c => (c.teacherUids || [])).concat(P.todo.flatMap(x => x.w.teacherUids || [])))].map(u => A.staffName(u)).filter(Boolean);
  const back = P.todo.filter(x => x.cur.removed && !x.w.removed).length, fold = P.todo.filter(x => !x.cur.removed && x.w.removed).length + P.made.length, memb2 = P.todo.length - back - (fold - P.made.length);
  const msg = `<b>${esc(d.name || '')}</b> — ${esc(fmtAt(v))} 모습으로 되살려요.<br>${[back ? `다시 꺼내는 칸 ${back}개` : '', fold ? `«뺀 칸»으로 접는 칸 ${fold}개 (지우지 않음)` : '', memb2 > 0 ? `조원 · 담당을 그때로 돌리는 조 ${memb2}개` : ''].filter(Boolean).join(' · ')}
    ${loss.n ? `<br><br><b style="color:var(--danger)">그 뒤에 지금 칸에서 쓰거나 고친 입력이 ${loss.n}명분 있어요.</b> 이 입력은 지금 칸에 그대로 보관되고, 돌아가는 칸에는 그때 입력이 보여요.` : ''}${loss.unk ? '<br><small>일부 칸의 입력을 읽지 못해 «그 뒤에 쓴 입력» 수가 정확하지 않을 수 있어요.</small>' : ''}
    ${P.locked ? `<br>· 승인되어 잠긴 ${P.locked}칸은 조원 · 담당을 그대로 둬요.` : ''}${P.lkFold ? `<br>· 접는 칸 가운데 ${P.lkFold}칸은 승인된 칸이에요 — 내용은 그대로 보관돼요.` : ''}${P.gone ? `<br>· 지금은 없는 칸 ${P.gone}개는 건너뛰어요.` : ''}
    ${tch.length ? `<br><br>화면이 바뀌는 선생님: ${tch.slice(0, 14).map(esc).join(' · ')}${tch.length > 14 ? ` 외 ${tch.length - 14}명` : ''}` : ''}<br><small>되살리기 직전 모습도 타임머신에 남아요.</small>`;
  if(!(await A.confirm('⏱ 이때로 되살리기', msg, '되살리기', !!loss.n))) return;
  window.showLoading && showLoading('되살리는 중…');
  const set = { id: d.setId || '', name: d.setName || '' };
  const before = snapCells(P.todo.map(x => x.cur).concat(P.made)); let wrote = false;
  try{
    const stamp = { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }; const ops = [];
    // ① 그때 있던 칸을 먼저 꺼내고 ② 그 뒤에 생긴 칸을 접음 — 중간에 멈춰도 학생이 어느 칸에도 없는 일은 없게
    P.todo.filter(x => !x.w.removed).forEach(({ cur, w, lk }) => {
      if(lk) ops.push({ ref: FS.doc(A.db, 'nhpSubjects', cur.id), upd: 1, data: Object.assign({ removed: false }, stamp) });
      else if(w.g) ops.push({ ref: FS.doc(A.db, 'nhpSubjects', cur.id), upd: 1, data: memb(Object.assign({}, cur, { removed: false }), (w.studentIds || []).slice(), { teacherUids: (w.teacherUids || []).slice(), removed: false, grp: Object.assign({}, cur.grp, { name: w.gname || '' }) }) });
      else ops.push({ ref: FS.doc(A.db, 'nhpSubjects', cur.id), upd: 1, data: Object.assign({ removed: false, turn: C.turnOf(Object.assign({}, cur, { removed: false })), grpTo: w.grpTo ? w.grpTo : FS.deleteField() }, stamp) }); });
    if(ops.length){ await commit(ops); wrote = true; }
    const ops2 = [];
    P.todo.filter(x => x.w.removed).forEach(({ cur, w, lk }) => ops2.push({ ref: FS.doc(A.db, 'nhpSubjects', cur.id), upd: 1, data: Object.assign({ removed: true, turn: [] }, w.grpTo && !lk ? { grpTo: w.grpTo } : {}, stamp) }));
    P.made.forEach(c => ops2.push({ ref: FS.doc(A.db, 'nhpSubjects', c.id), upd: 1, data: Object.assign({ removed: true, turn: [] }, stamp) }));
    if(ops2.length){ await commit(ops2); wrote = true; }
    A.toast(`되살렸어요 ✓ (칸 ${ops.length + ops2.length}개)${P.locked ? ` · 잠긴 ${P.locked}칸은 그대로` : ''}`);
  }catch(e){ console.error(e); A.toast('일부를 되살리지 못했어요 — ' + A.errText(e) + ' · 타임머신에서 다시 눌러 주세요', 'err'); }
  finally{ if(wrote) keepGrp('back', d.name || '', set, before, [], Object.keys(before).length); }
  // 칸 목록이 새 모습으로 들어올 때까지 잠깐 기다렸다가 다시 그림 (옛 목록으로 그리지 않게)
  const want = P.todo.map(x => [x.cur.id, !!x.w.removed]).concat(P.made.map(c => [c.id, true]));
  for(let i = 0; i < 30 && wrote && want.some(([id, rm]) => { const c = A.subOf(id); return c && !!c.removed !== rm; }); i++) await new Promise(r => setTimeout(r, 100));
  window.hideLoading && hideLoading();
  rerender();
}
const fmtAt = v => { const m = tmMs(v.at); if(!m) return ''; const t = new Date(m), now = new Date(); const hm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; return (t.toDateString() === now.toDateString() ? '오늘' : `${t.getMonth() + 1}/${t.getDate()}`) + ' ' + hm; };
async function openGrpTM(rerender){
  const m = A.modal('⏱ 조 편성 타임머신', '<div data-b><div class="nh-desc">불러오는 중…</div></div>', '<button class="nh-btn" data-c>닫기</button>', 'mid');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  const box = m.box.querySelector('[data-b]'); let L = [];
  try{
    const q = await FS.getDocs(FS.query(FS.collection(A.db, 'nhpKeep'), FS.where('termId', '==', A.TERM.id)));
    q.forEach(x => { let v; try{ v = x.data({ serverTimestamps: 'estimate' }); }catch(e){ v = x.data(); } if(v.kind === 'groups') L.push(Object.assign({ id: x.id }, v)); });
    L.sort((a, b) => tmMs(b.at) - tmMs(a.at));
  }catch(e){ box.innerHTML = `<div class="nh-warn">불러오지 못했어요 — ${esc(A.errText(e))}</div>`; return; }
  const OP = { make: ['조별 과목으로 바꿈', 'warn'], sync: ['다시 맞추기', 'info'], back: ['되살리기 직전', 'gray'] };
  const sum = cells => { const C2 = Object.values(cells || {}).filter(c => !c.removed); const g = C2.filter(c => c.g), s = C2.filter(c => !c.g);
    return [s.length ? `반별 칸 ${s.length}개` : '', g.length ? `조 칸 ${g.length}개 · 학생 ${g.reduce((a, c) => a + (c.studentIds || []).length, 0)}명` : ''].filter(Boolean).join(' · ') || '칸 없음'; };
  const nowOf = v => { const d = v.data || {}; const ids = Object.keys(d.cells || {}).concat(d.made || []); return snapCells(ids.map(id => A.subOf(id)).filter(Boolean)); };
  const off = A.keepOff && A.keepOff('groups');
  box.innerHTML = `<div class="nh-desc">«조별 과목으로 만들기» · «다시 맞추기»를 하기 직전 모습이 여기에 남아요. 되살리면 그때 칸이 학생 입력과 함께 돌아오고, 그 뒤에 생긴 조 칸은 «뺀 칸»으로 접혀요 (지우지 않음).</div>
    ${off ? '<div class="nh-warn">보관이 꺼져 있어요 — 🔐 보안 규칙 v60을 게시하면 켜져요.</div>' : ''}
    ${L.map(v => { const d = v.data || {}; const P = backPlan(v); const n = P.todo.length + P.made.length; const o = OP[d.op] || OP.sync;
      return `<div class="stg" style="margin-top:8px"><div class="h"><span class="ch ${o[1]}">${esc(o[0])}</span><b style="font-size:13.5px">${esc(d.name || '')}</b><span class="ch gray">${esc(d.setName || '조 편성')}</span><span class="nh-sp"></span><small style="color:var(--ink-2)">${esc(fmtAt(v))} · ${esc(v.byName || '')}</small></div>
        <div class="gtm"><div><small>그때</small><b>${esc(sum(d.cells))}</b></div><span aria-hidden="true">→</span><div class="now"><small>지금</small><b>${esc(sum(nowOf(v)))}</b></div></div>
        <div class="frow" style="align-items:center;margin-top:6px"><small style="color:var(--ink-2)">${n ? `지금과 다른 칸 ${n}개` : '지금과 같아요'}${P.locked ? ` · 승인되어 잠긴 칸 ${P.locked}개는 그대로` : ''}</small><span class="nh-sp"></span><button class="nh-btn xs" data-gtm="${esc(v.id)}"${n ? '' : ' disabled'}>이때로 되살리기</button></div></div>`; }).join('')
      || '<div class="nh-empty">아직 남은 모습이 없어요 — «조별 과목으로 만들기»나 «다시 맞추기»를 하면 그 직전 모습이 여기에 남아요.</div>'}`;
  box.onclick = async e => { const b = e.target.closest('[data-gtm]'); if(!b) return; const v = L.find(x => x.id === b.dataset.gtm); if(!v) return; m.close(); await backTo(v, rerender); };
}

/* ═══ 🔄 조 편성에서 다시 맞추기 ═══
   · 학생마다 «가야 할 조»의 칸으로 · 다른 칸에 있던 입력은 학생을 따라감 (새로 생긴 조 · 1학기 편성 가져오기로 조 id 가 바뀐 경우도)
   · 승인되어 잠긴 칸: 조원을 바꿀 수 없음 → 그 칸에 든 학생은 그대로, 그 칸으로 가야 할 학생은 지금 칸에 그대로
     (어느 쪽이든 학생이 두 칸에 들거나 빠지지 않게 · 잠긴 칸을 «다시 열기» 한 뒤 다시 맞추면 따라감) */
function syncPlan(r, set){
  const TS = termStudents();
  const cells = r.cells;
  const groups = set.groups || [];
  const lk = c => !!c && c.state === 'done';
  const cellOfG = {}; groups.forEach(g => { const c = cells.find(x => x.grp.gid === g.id); if(c) cellOfG[g.id] = c; });
  const keyOfG = g => cellOfG[g.id] ? cellOfG[g.id].id : 'new:' + g.id;
  // 학생마다 가야 할 조 (두 조에 있으면 앞 조)
  const tg = {}; groups.forEach(g => (g.members || []).forEach(sid => { if(TS.has(sid) && !(sid in tg)) tg[sid] = g.id; }));
  const want = new Map();
  groups.forEach(g => want.set(keyOfG(g), new Set()));
  cells.forEach(c => { if(!want.has(c.id)) want.set(c.id, new Set()); });
  cells.filter(lk).forEach(c => (c.studentIds || []).forEach(sid => want.get(c.id).add(sid)));
  const inLocked = new Set(cells.filter(lk).flatMap(c => c.studentIds || []));
  const held = [];
  Object.keys(tg).forEach(sid => {
    const T = cellOfG[tg[sid]];
    if(inLocked.has(sid)){ if(!T || !(T.studentIds || []).includes(sid)) held.push(sid); return; }
    if(lk(T)){ cells.filter(c => !lk(c) && (c.studentIds || []).includes(sid)).forEach(c => want.get(c.id).add(sid)); held.push(sid); return; }
    want.get(keyOfG(groups.find(g => g.id === tg[sid]))).add(sid);
  });
  const out = { n: 0, upd: [], add: [], gone: [], keep: [], moves: [], held, locked: cells.filter(lk) };
  groups.forEach(g => {
    const c = cellOfG[g.id]; const ids = [...want.get(keyOfG(g))];
    if(!c){ out.add.push({ g, ids }); return; }
    if(lk(c)) return;
    if(!(eqSet(ids, c.studentIds) && eqSet(g.teachers, c.teacherUids) && (g.name || '') === (c.grp.name || ''))) out.upd.push({ c, g, ids });
  });
  cells.forEach(c => {
    if(lk(c) || groups.some(g => g.id === c.grp.gid)) return;
    const ids = [...want.get(c.id)];
    if(!ids.length) out.gone.push(c); else if(!eqSet(ids, c.studentIds)) out.keep.push({ c, ids });
  });
  // 입력이 학생을 따라감 — 지금 든 (잠기지 않은) 칸 → 맞춘 뒤 칸
  const finalOf = sid => { for(const [k, st] of want){ if(!st.has(sid)) continue; const c = cells.find(x => x.id === k); if(!lk(c)) return k; } return null; };
  cells.filter(c => !lk(c)).forEach(S => (S.studentIds || []).forEach(sid => { const T = finalOf(sid); if(T && T !== S.id) out.moves.push({ sid, from: S, to: T }); }));
  out.n = out.upd.length + out.add.length + out.gone.length + out.keep.length + out.moves.filter(mo => !out.upd.some(u => u.c.id === mo.to) && !String(mo.to).startsWith('new:')).length;
  return out;
}
async function syncAll(rerender){
  await A.loadGroupSets();
  const cells = grpCells();
  const by = {};
  cells.forEach(s => { const k = `${s.grp.set}|${C.normKey(s.name)}`; (by[k] = by[k] || { set: s.grp.set, name: s.name, cells: [] }).cells.push(s); });
  const plans = Object.values(by).map(r => ({ r, set: (A.GSETS || []).find(x => x.id === r.set) })).filter(x => x.set).map(x => Object.assign(x, { p: syncPlan(x.r, x.set) })).filter(x => x.p.n);
  if(!plans.length){ A.toast('조 편성과 같아요 — 바꿀 것이 없어요.'); return; }
  const held = plans.reduce((n, x) => n + x.p.held.length, 0);
  const ok = await A.confirm('🔄 조 편성에서 다시 맞추기', plans.map(x => `<b>${esc(x.r.name)}</b> (${esc(x.set.name)}) — ${[x.p.upd.length ? `조원 · 담당 바뀐 조 ${x.p.upd.length}` : '', x.p.add.length ? `새 조 ${x.p.add.length}` : '', x.p.gone.length ? `없어진 조 ${x.p.gone.length}` : '', x.p.moves.length ? `다른 조로 옮긴 학생 ${new Set(x.p.moves.map(mo => mo.sid)).size}명 (입력도 따라감)` : ''].filter(Boolean).join(' · ')}`).join('<br>')
    + (held ? `<br><br><span style="color:var(--danger)">승인되어 잠긴 칸 때문에 학생 ${held}명은 지금 칸에 그대로 둬요 — 그 칸을 «다시 열기» 한 뒤 «다시 맞추기»를 한 번 더 하면 따라가요.</span>` : ''), '맞추기');
  if(!ok) return;
  window.showLoading && showLoading('맞추는 중…');
  let n = 0;
  try{
    for(const x of plans){
      const P = x.p; const base = x.r.cells[0];
      const before = snapCells(x.r.cells); let wrote = false; const newIds = [];
      try{
      // ① 입력 읽기 (못 읽으면 여기서 멈춤 — 아무것도 안 바뀜)
      const E = {};
      for(const id of new Set(P.moves.flatMap(mo => [mo.from.id].concat(String(mo.to).startsWith('new:') ? [] : [mo.to])))) E[id] = await readEnt(id);
      // ② 새 조 칸 (입력 문서보다 먼저 — 보안 규칙)
      const newId = {}, ops1 = [];
      P.add.forEach(({ g, ids }) => {
        const ref = FS.doc(FS.collection(A.db, 'nhpSubjects')); newId['new:' + g.id] = ref.id;
        ops1.push({ ref, data: Object.assign(finalize({ kind: 'subj', name: x.r.name, order: base.order || 150, type: base.type || 'E', setup: C.keepTn(JSON.parse(JSON.stringify(base.setup || {})), null), teacherUids: (g.teachers || []).slice(),
          lessonIds: base.lessonIds || [], printName: base.printName || '', printKdA: base.printKdA || '', printKdB: base.printKdB || '', secId: '__grp', termId: A.TERM.id, org: C.ORG, studentIds: ids,
          grp: { set: x.set.id, gid: g.id, name: g.name || '', setName: x.set.name || '' } }), { createdAt: FS.serverTimestamp(), updatedBy: A.CU.uid }) });
        n++;
      });
      if(ops1.length){ await commit(ops1); wrote = true; Object.values(newId).forEach(id => newIds.push(id)); }
      // ③ 옮긴 학생 입력 — 지금 든 칸의 것이 가장 새것 → 새 칸의 그 학생 줄을 바꿔 씀 (예전 칸 줄은 지우지 않음)
      const put = {};
      P.moves.forEach(mo => {
        const r = ((E[mo.from.id] || {}).rows || {})[mo.sid]; if(!r) return;
        const toId = newId[mo.to] || mo.to;
        const toSetup = newId[mo.to] ? (base.setup || {}) : ((x.r.cells.find(c => c.id === mo.to) || {}).setup || {});
        const mr = C.mapRow(r, mo.from.setup, toSetup); if(mr) (put[toId] = put[toId] || {})[mo.sid] = mr;
      });
      const ops2 = [];
      Object.keys(put).forEach(id => {
        const ref = FS.doc(A.db, 'nhpEntries', id);
        if(E[id] && E[id].exists){ const d = { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }; Object.keys(put[id]).forEach(sid => { d[`rows.${sid}`] = put[id][sid]; }); ops2.push({ ref, upd: 1, data: d }); }
        else ops2.push({ ref, merge: 1, data: { termId: A.TERM.id, subjectId: id, secId: '__grp', kind: 'subj', rows: put[id], updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid } });
      });
      if(ops2.length){ await commit(ops2); wrote = true; }
      // ④ 조원 · 담당 · 없어진 조
      const ops3 = [];
      P.upd.forEach(u => { ops3.push({ ref: FS.doc(A.db, 'nhpSubjects', u.c.id), upd: 1, data: memb(u.c, u.ids, { teacherUids: (u.g.teachers || []).slice(), grp: Object.assign({}, u.c.grp, { name: u.g.name || '', setName: x.set.name || '' }) }) }); n++; });
      P.keep.forEach(k => { ops3.push({ ref: FS.doc(A.db, 'nhpSubjects', k.c.id), upd: 1, data: memb(k.c, k.ids) }); n++; });
      P.gone.forEach(c => { ops3.push({ ref: FS.doc(A.db, 'nhpSubjects', c.id), upd: 1, data: { removed: true, turn: [], updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid } }); n++; });
      if(ops3.length){ await commit(ops3); wrote = true; }
      } finally { if(wrote) keepGrp('sync', x.r.name, x.set, before, newIds, x.r.cells.length); }      // ⏱ v222 맞추기 직전 모습 (중간에 멈춰도 그때까지 바뀐 것을 되돌릴 수 있게)
    }
    A.toast(`맞췄어요 ✓ (칸 ${n}개)`);
  }catch(e){ A.toast('일부를 맞추지 못했어요 — ' + A.errText(e) + ' · 다시 «🔄 다시 맞추기»를 누르면 남은 것을 이어서 맞춰요', 'err'); console.error(e); }
  window.hideLoading && hideLoading();
  rerender();
}
