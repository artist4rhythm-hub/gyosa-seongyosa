/* ═══════════════════════════════════════════════════════════
   🧐 nhp-rvmap.js — 나학평 검토관 한눈에 (과목별 검토관) · v272
   · 학기 설정 › 검토 순서 맨 위(고치기) · 진행 현황 «🧐 검토 순서»(보기만)
   · 세 가지 보기: 📚 과목별 표 · ▦ 과목 × 반 · 👤 검토관별
   · 저장 모양: term.review.stages[i].subj = { 열쇠: { uids:[], per:{ secId:[uids] } } }  (nhp-core.js rvKeyOf · rvStageFor)
     여기서는 «고치는 중인 사본 R»만 바꾸고, 저장 · 모든 칸에 적용은 학기 설정의 «검토 순서 저장»이 한다
   ═══════════════════════════════════════════════════════════ */
let A = null, C = null, esc = null;
const bind = a => { A = a; C = a.C; esc = a.esc; };
const arr = a => (Array.isArray(a) && a.length) ? a : null;
const ST_E = { view: 'subj', q: '', open: {}, stage: '' }, ST_V = { view: 'subj', q: '', open: {}, stage: '' };      // 화면 상태 — 고치는 화면 · 보기 창 따로
let ST = ST_E;

/* 과목 · 칸 묶음 — 같은 열쇠(과목 이름 · 칸 종류)는 한 줄 */
export function rowsOf(a){
  bind(a);
  const M = new Map();
  (A.SUBS || []).filter(s => s && !s.removed).forEach(s => {
    const key = C.rvKeyOf(s); if(!key) return;
    if(!M.has(key)){ const K = C.KINDS[s.kind] || C.KINDS.subj; M.set(key, { key, subj: key[0] === 's', label: key[0] === 's' ? key.slice(2) : (K.ko || '').split(' (')[0], icon: key[0] === 's' ? '📘' : (K.icon || '🧩'), order: key[0] === 's' ? (s.order || 100) : (K.order || 999), subs: [] }); }
    const r = M.get(key); r.subs.push(s); if(key[0] === 's') r.order = Math.min(r.order, s.order || 100);
  });
  return [...M.values()].sort((x, y) => (x.subj === y.subj ? 0 : x.subj ? -1 : 1) || x.order - y.order || x.label.localeCompare(y.label, 'ko'));
}
const secOfSub = s => s.grp ? C.GRP_SEC : A.secOf(s.secId);
const secsAll = () => { const L = ((A.TERM && A.TERM.sections) || []).slice().sort((x, y) => (x.gradeNo || 99) - (y.gradeNo || 99) || String(x.name).localeCompare(String(y.name), 'ko')); return L.concat((A.SUBS || []).some(x => x.grp && !x.removed) ? [C.GRP_SEC] : []); };
const secShort = sec => sec.id === C.GRP_SEC.id ? '👥 조별' : `${String(sec.name || '').replace(/반$/, '')}${sec.gradeNo ? ' ' + sec.gradeNo : ''}`;
const nm = u => A.staffName(u) || '(퇴직?)';
const chip = (u, cls) => `<span class="rvm-ch ${cls}">${esc(nm(u))}</span>`;
const pStages = R => (R.stages || []).map((st, i) => ({ st, i })).filter(x => x.st.mode === 'people');
const curStage = R => { const P = pStages(R); if(!P.length) return null; return P.find(x => x.st.id === ST.stage) || P[0]; };

/* 듣는 반 칩 */
function secsChip(r){
  const ids = [...new Set(r.subs.map(s => s.grp ? C.GRP_SEC.id : s.secId))];
  const all = secsAll();
  const L = all.filter(x => ids.includes(x.id));
  if(L.length && L.length === all.length) return `<span class="rvm-ch n">모든 반</span>`;
  if(L.length <= 3) return L.map(x => `<span class="rvm-ch n">${esc(secShort(x))}</span>`).join('') || '<span class="rvm-ch n">—</span>';
  return `<span class="rvm-ch n" title="${esc(L.map(x => C.secLabel(x)).join(', '))}">${L.length}반</span>`;
}
/* 한 줄의 사람 단계 칸 (과목 줄) */
function stageCell(R, x, r, edit){
  const bs = (x.st.subj || {})[r.key] || {};
  const own = arr(bs.uids);
  const perN = Object.keys(bs.per || {}).filter(k => arr(bs.per[k])).length;
  const selfN = r.subs.filter(s => C.rvStageFor(x.st, secOfSub(s), s).src === 'self').length;
  const h = (own ? own.map(u => chip(u, 'y')).join('') : `<span class="rvm-ch d" title="${esc((x.st.uids || []).map(nm).join(', ') || '기본 검토관이 없어요')}">기본 · ${(x.st.uids || []).length}명</span>`)
    + (perN ? `<span class="rvm-ch b" title="«반별»을 펼치면 보여요">${perN}반 따로</span>` : '')
    + (selfN ? `<span class="rvm-ch r" title="검토관이 바로 그 칸을 쓴 선생님이라, 그 칸은 기본 검토관이 봐요">본인 칸 ${selfN} → 기본</span>` : '');
  return `<td class="${edit ? 'c' : ''}"${edit ? ` data-rvm="s" data-rvi="${x.i}" data-rvk="${esc(r.key)}" title="눌러서 «${esc(r.label)}» 검토관 고르기"` : ''}>${h}</td>`;
}
function hrCell(r){
  const skip = r.subs.length && r.subs.every(s => { const sec = secOfSub(s); return s.grp || (sec && sec.hrUid && (s.teacherUids || []).includes(sec.hrUid)); });
  return `<td><span class="rvm-ch n">${skip ? '건너뜀' : '그 반 담임'}</span></td>`;
}
const finCell = (R, edit) => { const F = R.final || {}; const perN = Object.keys(F.per || {}).filter(k => arr(F.per[k])).length;
  return `${(F.uids || []).map(u => chip(u, 'p')).join('') || '<span class="rvm-ch r">없음</span>'}${perN ? `<span class="rvm-ch b">${perN}반 따로</span>` : ''}`; };

/* 📚 과목별 표 */
function subjHTML(R, edit){
  const rows = rowsOf(A).filter(r => !ST.q || r.label.toLowerCase().includes(ST.q.toLowerCase()));
  const stg = R.stages || [];
  const head = `<tr><th>과목 · 칸</th><th>듣는 반</th>${stg.map((s, i) => `<th>${'①②③④⑤⑥'[i] || i + 1} ${esc(s.label || '검토')}</th>`).join('')}<th>✓ ${esc((R.final || {}).label || '최종 승인')}</th><th></th></tr>`;
  const base = `<tr class="grp"><td colspan="${stg.length + 4}">기본 (따로 정하지 않은 과목)</td></tr>
    <tr><td><span class="rvm-sj"><span class="ic">⭐</span><b>기본 검토관</b></span></td><td><span class="rvm-ch n">모든 과목</span></td>
      ${stg.map((s, i) => s.mode === 'homeroom' ? `<td><span class="rvm-ch n">그 반 담임</span></td>` : `<td class="${edit ? 'c' : ''}"${edit ? ` data-rvm="s" data-rvi="${i}" title="눌러서 기본 검토관 고르기"` : ''}>${(s.uids || []).map(u => chip(u, 'g')).join('') || '<span class="rvm-ch r">없음</span>'}</td>`).join('')}
      <td class="${edit ? 'c' : ''}"${edit ? ' data-rvm="f" title="눌러서 최종 검토관 고르기"' : ''}>${finCell(R, edit)}</td><td></td></tr>`;
  const line = r => {
    const open = !!ST.open[r.key];
    let h = `<tr data-rvrow="${esc(r.key)}"><td><span class="rvm-sj"><span class="ic">${r.icon}</span><b>${esc(r.label)}</b><small>${r.subs.length}칸</small></span></td><td>${secsChip(r)}</td>
      ${stg.map((s, i) => s.mode === 'homeroom' ? hrCell(r) : stageCell(R, { st: s, i }, r, edit)).join('')}<td>${finCell(R, false)}</td>
      <td><button class="nh-btn xs${open ? ' on' : ''}" data-rvopen="${esc(r.key)}">반별 ${open ? '▴' : '▾'}</button></td></tr>`;
    if(open) h += r.subs.slice().sort((x, y) => ((secOfSub(x) || {}).gradeNo || 99) - ((secOfSub(y) || {}).gradeNo || 99)).map(s => { const sec = secOfSub(s); if(!sec) return '';
      return `<tr class="sub"><td><span class="rvm-sj in"><b>${esc(sec.id === C.GRP_SEC.id ? '👥 ' + ((s.grp && s.grp.name) || '조별 칸') : C.secLabel(sec))}</b></span></td><td>${(s.teacherUids || []).map(u => `<span class="rvm-ch n" title="쓰는 선생님">✏️ ${esc(nm(u))}</span>`).join('') || '<span class="rvm-ch r">맡은 분 없음</span>'}</td>
        ${stg.map((st, i) => { if(st.mode === 'homeroom'){ const hu = sec.hrUid; const sk = !hu || (s.teacherUids || []).includes(hu); return `<td><span class="rvm-ch n">${sk ? '건너뜀' : esc(nm(hu))}</span></td>`; }
          const v = C.rvStageFor(st, sec, s); const cls = v.src === 'subjsec' ? 'b' : v.src === 'subj' ? 'y' : v.src === 'self' ? 'r' : 'g';
          const us = v.u.filter(u => !(s.teacherUids || []).includes(u));
          return `<td class="${edit ? 'c' : ''}"${edit ? ` data-rvm="s" data-rvi="${i}" data-rvk="${esc(r.key)}" data-rvsec="${esc(sec.id)}" title="눌러서 이 반만 다른 분으로"` : ''}>${us.map(u => chip(u, cls)).join('') || '<span class="rvm-ch r">건너뜀</span>'}${v.src === 'self' ? '<span class="rvm-ch r">본인 칸 → 기본</span>' : ''}</td>`; }).join('')}
        <td></td><td></td></tr>`; }).join('');
    return h;
  };
  const S = rows.filter(r => r.subj), K = rows.filter(r => !r.subj);
  return `<div class="rvm-sc"><table class="rvm-t"><thead>${head}</thead><tbody>${ST.q ? '' : base}
    ${S.length ? `<tr class="grp"><td colspan="${stg.length + 4}">교과</td></tr>` + S.map(line).join('') : ''}
    ${K.length ? `<tr class="grp"><td colspan="${stg.length + 4}">담임 칸 · 공통</td></tr>` + K.map(line).join('') : ''}
    ${!rows.length ? `<tr><td colspan="${stg.length + 4}"><span class="rvm-ch n">${ST.q ? '찾는 과목이 없어요' : '아직 칸이 없어요'}</span></td></tr>` : ''}</tbody></table></div>
    <div class="rvm-leg"><span class="rvm-ch y">과목에 따로 정한 분</span><span class="rvm-ch b">그 반만 따로</span><span class="rvm-ch g">기본 검토관</span><span class="rvm-ch p">최종</span><span class="rvm-note">본인이 쓴 칸은 본인 검토 단계를 건너뛰어요</span></div>`;
}
/* ▦ 과목 × 반 */
function gridHTML(R, edit){
  const x = curStage(R); if(!x) return `<div class="rvm-note">«정한 분 (검토관)» 단계가 없어요 — 아래에서 단계를 더해 주세요.</div>`;
  const secs = secsAll(), rows = rowsOf(A).filter(r => !ST.q || r.label.toLowerCase().includes(ST.q.toLowerCase()));
  const P = pStages(R);
  return `${P.length > 1 ? `<div class="rvm-bar2">${P.map(p => `<button class="nh-btn xs${p.i === x.i ? ' on' : ''}" data-rvstage="${esc(p.st.id || '')}">${esc(p.st.label || '검토')}</button>`).join('')}</div>` : ''}
    <div class="rvm-sc"><table class="rvm-t grid"><thead><tr><th>과목 · 칸</th>${secs.map(s => `<th title="${esc(C.secLabel(s))}">${esc(secShort(s))}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => `<tr><td><span class="rvm-sj"><span class="ic">${r.icon}</span><b>${esc(r.label)}</b></span></td>${secs.map(sec => { const ss = r.subs.filter(q => (q.grp ? C.GRP_SEC.id : q.secId) === sec.id); const s = ss[0]; if(!s) return '<td class="no">·</td>';
      const v = C.rvStageFor(x.st, sec, s); const cls = v.src === 'subjsec' ? 'b' : v.src === 'subj' ? 'y' : v.src === 'self' ? 'r' : 'g'; const us = [...new Set(ss.flatMap(q => C.rvStageFor(x.st, sec, q).u.filter(u => !(q.teacherUids || []).includes(u))))];
      return `<td class="${edit ? 'c' : ''}"${edit ? ` data-rvm="s" data-rvi="${x.i}" data-rvk="${esc(r.key)}" data-rvsec="${esc(sec.id)}"` : ''} title="${esc(r.label + ' · ' + C.secLabel(sec) + ' — ' + (us.map(nm).join(', ') || '건너뜀'))}">${us.length > 2 ? `<span class="rvm-ch ${cls}">${esc(nm(us[0]))} +${us.length - 1}</span>` : us.map(u => chip(u, cls)).join('') || '<span class="rvm-ch r">건너뜀</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="rvm-leg"><span class="rvm-ch y">과목에 따로 정한 분</span><span class="rvm-ch b">그 반만 따로</span><span class="rvm-ch g">기본 검토관</span><span class="rvm-note">· 은 그 반에 없는 과목</span></div>`;
}
/* 👤 검토관별 */
export function peopleModel(a, R){
  bind(a);
  const P = new Map(); const get = u => { if(!P.has(u)) P.set(u, { uid: u, own: new Map(), base: 0, fin: false, cells: 0 }); return P.get(u); };
  (R.stages || []).forEach(st => { if(st.mode !== 'people') return; (st.uids || []).forEach(get);
    Object.values(st.per || {}).forEach(a2 => (a2 || []).forEach(get)); Object.values(st.subj || {}).forEach(b => { (b.uids || []).forEach(get); Object.values(b.per || {}).forEach(a2 => (a2 || []).forEach(get)); }); });
  const rows = rowsOf(A);
  rows.forEach(r => r.subs.forEach(s => { const sec = secOfSub(s); if(!sec) return;
    (R.stages || []).forEach(st => { if(st.mode !== 'people') return; const v = C.rvStageFor(st, sec, s);
      v.u.filter(u => !(s.teacherUids || []).includes(u)).forEach(u => { const p = get(u); p.cells++; if(v.src === 'subj' || v.src === 'subjsec'){ const o = p.own.get(r.key) || { r, n: 0, part: v.src === 'subjsec' }; o.n++; if(v.src === 'subj') o.part = false; p.own.set(r.key, o); } else p.base++; }); }); }));
  const F = R.final || {}; (F.uids || []).forEach(u => { get(u).fin = true; }); Object.values(F.per || {}).forEach(a2 => (a2 || []).forEach(u => { get(u).fin = true; }));
  return [...P.values()].sort((x, y) => (x.fin === y.fin ? 0 : x.fin ? 1 : -1) || nm(x.uid).localeCompare(nm(y.uid), 'ko'));
}
function peopleHTML(R, edit){
  const L = peopleModel(A, R);
  if(!L.length) return `<div class="rvm-note">아직 검토관이 없어요 — «📚 과목별 표»의 칸을 눌러 정해 주세요.</div>`;
  return `<div class="rvm-cards">${L.map(p => { const own = [...p.own.values()];
    const stageMember = (R.stages || []).some(st => st.mode === 'people' && ((st.uids || []).includes(p.uid) || p.own.size || Object.values(st.per || {}).some(a2 => (a2 || []).includes(p.uid))));
    return `<div class="rvm-pc"><div class="h"><span class="av${p.fin && !stageMember ? ' f' : ''}">${esc(nm(p.uid).slice(0, 1))}</span><div><b>${esc(nm(p.uid))}</b><small>${[stageMember ? `검토관 · ${p.cells}칸` : '', p.fin ? '✓ 최종 승인' : ''].filter(Boolean).join(' · ')}</small></div></div>
      <div class="b">${own.map(o => `<span class="rvm-ch ${o.part ? 'b' : 'y'}" title="${o.n}칸">${o.r.icon} ${esc(o.r.label)}${o.part ? ' (일부 반)' : ''}</span>`).join('')}${p.base ? `<span class="rvm-ch g" title="따로 정하지 않은 과목 — 기본 검토관 모두에게 가요">기본 ${p.base}칸</span>` : ''}${p.fin ? '<span class="rvm-ch p">최종 승인</span>' : ''}${!own.length && !p.base && !p.fin ? '<span class="rvm-ch n">지금 맡은 칸 없음</span>' : ''}</div>
      ${edit ? `<div class="f">${stageMember || !p.fin ? `<button class="nh-btn xs" data-rvsub="${esc(p.uid)}">과목 고르기</button>` : ''}<button class="nh-btn xs" data-rvswap="${esc(p.uid)}">다른 분으로 바꾸기</button></div>` : ''}</div>`; }).join('')}</div>`;
}
/* 흐름 띠 */
function flowHTML(R){
  const bits = [['작성', '✏️ 과목 선생님', '']].concat((R.stages || []).map((s, i) => [`${'①②③④⑤⑥'[i] || i + 1} ${s.label || '검토'}`, s.mode === 'homeroom' ? '🏫 그 반 담임' : '🧐 과목별 검토관', s.mode === 'people' ? 'on' : ''])).concat([[`✓ ${(R.final || {}).label || '최종 승인'}`, '🔒 최종 검토관', 'fin']]);
  return `<div class="rvm-flow">${bits.map(b => `<div class="fl ${b[2]}"><small>${esc(b[0])}</small><b>${esc(b[1])}</b></div>`).join('')}</div>`;
}

export function mapHTML(a, R, opt){
  bind(a); opt = opt || {}; ST = opt.edit ? ST_E : ST_V;
  const edit = !!opt.edit, v = ST.view;
  return `<div class="rvm" data-rvmbox>${flowHTML(R)}
    <div class="rvm-bar"><button class="nh-btn sm${v === 'subj' ? ' on' : ''}" data-rvview="subj">📚 과목별 표</button><button class="nh-btn sm${v === 'grid' ? ' on' : ''}" data-rvview="grid">▦ 과목 × 반</button><button class="nh-btn sm${v === 'people' ? ' on' : ''}" data-rvview="people">👤 검토관별</button>
      ${v !== 'people' ? `<input class="nh-in rvm-q" data-rvq placeholder="과목 찾기" value="${esc(ST.q)}" aria-label="과목 찾기">` : ''}<span class="nh-sp"></span>${edit ? '<span class="rvm-note">칸을 누르면 바꿔요 · 다 고친 뒤 아래 «검토 순서 저장»</span>' : '<span class="rvm-note">보기 전용 — 바꾸려면 나학평 담당 선생님께</span>'}</div>
    ${v === 'grid' ? gridHTML(R, edit) : v === 'people' ? peopleHTML(R, edit) : subjHTML(R, edit)}</div>`;
}

/* 과목 줄 지우기 도우미 — 빈 것은 남기지 않음 */
function setSubj(st, key, secId, uids){
  st.subj = st.subj || {}; const b = st.subj[key] = st.subj[key] || { uids: [], per: {} }; b.per = b.per || {};
  if(secId){ if(uids && uids.length) b.per[secId] = uids; else delete b.per[secId]; } else b.uids = uids || [];
  if(!(b.uids || []).length && !Object.keys(b.per).length) delete st.subj[key];
}
export function bindMap(W, a, R, opt){
  bind(a); opt = opt || {}; ST = opt.edit ? ST_E : ST_V; const st0 = ST;
  const keepSc = fn => () => { ST = st0; const sc = W.querySelector('.rvm-sc'); const x = sc ? sc.scrollLeft : 0; fn(); const n = W.querySelector('.rvm-sc'); if(n) n.scrollLeft = x; };
  const redraw = keepSc(opt.redraw || (() => {})), edit = !!opt.edit, pick = opt.pickPeople;
  W.querySelectorAll('[data-rvview]').forEach(b => b.onclick = () => { ST.view = b.dataset.rvview; redraw(); });
  W.querySelectorAll('[data-rvstage]').forEach(b => b.onclick = () => { ST.stage = b.dataset.rvstage; redraw(); });
  W.querySelectorAll('[data-rvopen]').forEach(b => b.onclick = () => { const k = b.dataset.rvopen; ST.open[k] = !ST.open[k]; redraw(); });
  const q = W.querySelector('[data-rvq]'); if(q) q.oninput = () => { ST.q = q.value.trim(); clearTimeout(q._t); q._t = setTimeout(() => { redraw(); const n = W.querySelector('[data-rvq]'); if(n){ n.focus(); try{ n.setSelectionRange(n.value.length, n.value.length); }catch(e){} } }, 250); };
  if(!edit || !pick) return;
  W.querySelectorAll('[data-rvm]').forEach(td => td.onclick = async () => {
    const kind = td.dataset.rvm, si = td.dataset.rvi, key = td.dataset.rvk || '', secId = td.dataset.rvsec || '';
    if(kind === 'f'){ const r = await pick(A, '최종 검토관', (R.final || {}).uids || [], { help: '여러 분을 고르면 그중 한 분만 승인해도 잠겨요.' }); if(r == null) return; R.final = R.final || { label: '최종 승인', uids: [], per: {} }; R.final.uids = r; redraw(); return; }
    const st = R.stages[+si]; if(!st) return;
    if(!key){ const r = await pick(A, `${st.label} — 기본 검토관`, st.uids || [], { help: '과목에 따로 정하지 않은 칸은 여기 고른 분 모두에게 가요.' }); if(r == null) return; st.uids = r; redraw(); return; }
    const row = rowsOf(A).find(x => x.key === key); const lab = row ? row.label : key.slice(2);
    const b = (st.subj || {})[key] || {};
    if(secId){ const sec = secId === C.GRP_SEC.id ? C.GRP_SEC : A.secOf(secId);
      const r = await pick(A, `${lab} · ${sec ? C.secLabel(sec) : ''} — 검토관`, (b.per || {})[secId] || [], { help: `비워 두면 «${esc(lab)}» 과목 검토관(없으면 기본 검토관)이 봐요.` }); if(r == null) return; setSubj(st, key, secId, r); }
    else { const r = await pick(A, `${lab} — 검토관`, b.uids || [], { help: '비워 두면 기본 검토관 모두에게 가요. 같은 이름의 과목은 모든 반에 함께 적용돼요.' }); if(r == null) return; setSubj(st, key, '', r); }
    redraw();
  });
  /* 👤 과목 고르기 — 이분이 검토할 과목을 한꺼번에 */
  W.querySelectorAll('[data-rvsub]').forEach(b => b.onclick = () => {
    const uid = b.dataset.rvsub; const x = curStage(R); if(!x){ A.toast('«정한 분 (검토관)» 단계가 없어요', 'err'); return; }
    const rows = rowsOf(A);
    const has = k => (((x.st.subj || {})[k] || {}).uids || []).includes(uid);
    const m = A.modal(`👤 ${esc(nm(uid))} — 검토할 과목`, `<div class="nh-desc">체크한 과목의 검토관으로 넣어요 (${esc(x.st.label || '검토')}). 이미 다른 분이 있는 과목은 <b>함께</b> 검토관이 돼요.</div>
      <div class="rvm-ck">${rows.map(r => { const others = ((((x.st.subj || {})[r.key] || {}).uids) || []).filter(u => u !== uid);
        return `<label class="rvm-ckl"><input type="checkbox" value="${esc(r.key)}"${has(r.key) ? ' checked' : ''}><span class="ic">${r.icon}</span><b>${esc(r.label)}</b><small>${r.subs.length}칸</small>${others.length ? `<span class="rvm-ch y">${esc(others.map(nm).join(', '))}</span>` : ''}</label>`; }).join('')}</div>`,
      '<button class="nh-btn" data-x2>취소</button><button class="nh-btn p" data-ok>넣기</button>');
    m.box.querySelector('[data-x2]').onclick = m.close;
    m.box.querySelector('[data-ok]').onclick = () => {
      m.box.querySelectorAll('.rvm-ck input').forEach(i => { const k = i.value; const cur = (((x.st.subj || {})[k] || {}).uids || []).slice(); const on = cur.includes(uid);
        if(i.checked && !on) setSubj(x.st, k, '', cur.concat([uid])); else if(!i.checked && on){ setSubj(x.st, k, '', cur.filter(u => u !== uid)); const b2 = (x.st.subj || {})[k]; if(b2) Object.keys(b2.per || {}).forEach(sid => { if((b2.per[sid] || []).includes(uid)) setSubj(x.st, k, sid, b2.per[sid].filter(u => u !== uid)); }); } });
      m.close(); redraw();
    };
  });
  /* 👤 다른 분으로 바꾸기 — 이분이 들어 있는 모든 자리(기본 · 반별 · 과목별 · 최종)를 한 번에 */
  W.querySelectorAll('[data-rvswap]').forEach(b => b.onclick = async () => {
    const uid = b.dataset.rvswap;
    const r = await pick(A, `${nm(uid)} 대신 검토할 분`, [], { help: `«${esc(nm(uid))}» 선생님이 맡은 검토 자리(기본 · 과목별 · 반별 · 최종)를 고른 분께 모두 넘겨요.` });
    if(r == null) return; const to = r.filter(u => u !== uid); if(!to.length){ A.toast('바꿀 분을 골라 주세요', 'err'); return; }
    if(!(await A.confirm('👤 검토관 바꾸기', `<b>${esc(nm(uid))}</b> → <b>${esc(to.map(nm).join(', '))}</b><br>이분이 맡은 검토 자리를 모두 넘겨요. 아래 «검토 순서 저장»을 눌러야 실제로 적용돼요.`, '바꾸기'))) return;
    const sw = a2 => { if(!Array.isArray(a2) || !a2.includes(uid)) return a2; const out = []; a2.forEach(u => { (u === uid ? to : [u]).forEach(v => { if(!out.includes(v)) out.push(v); }); }); return out; };
    (R.stages || []).forEach(st => { st.uids = sw(st.uids || []); Object.keys(st.per || {}).forEach(k => { st.per[k] = sw(st.per[k]); });
      Object.values(st.subj || {}).forEach(bs => { bs.uids = sw(bs.uids || []); Object.keys(bs.per || {}).forEach(k => { bs.per[k] = sw(bs.per[k]); }); }); });
    if(R.final){ R.final.uids = sw(R.final.uids || []); Object.keys(R.final.per || {}).forEach(k => { R.final.per[k] = sw(R.final.per[k]); }); }
    redraw();
  });
}
/* 📊 진행 현황 — 보기 전용 창 (나학평을 쓰는 모든 선생님) */
export function openView(a){
  bind(a);
  if(!A.TERM){ A.toast('학기를 먼저 골라 주세요', 'err'); return; }
  const R = A.TERM.review || C.DEFAULT_REVIEW();
  const m = A.modal('🧐 검토 순서 · 검토관 — ' + esc(C.termLabel(A.TERM)), '<div data-rvmview></div>', '', 'wide xl');
  const box = m.body.querySelector('[data-rvmview]');
  const draw = () => { box.innerHTML = mapHTML(A, R, { edit: false }); bindMap(box, A, R, { edit: false, redraw: draw }); };
  draw();
  return m;
}
export const _state = ST_E;
