/* ═══════════════════════════════════════════════════════════
   ⚙️ nhp-setup.js — 나학평 학기 열기 · 학기 설정 (나학평 담당만) · v141
   v290 🏷 이름 · 출력 창과 한꺼번에 바꾸기에 «출력 꼬리표» 고르기 (자동 · 고르기 · 빼기 · 직접 적기)
   · 학기 열기: 반편성 → 반(반 × 학년) · 시간표 «수업 정의» → 과목 칸 · 지난 학기에서 평가 틀 이어받기 · 검토 순서
   · 학기 설정: 학기 정보 · 반과 담임 · 칸(과목 · 출결 · 담임평가 …) · 검토 순서와 검토관 · 담임평가 · 공통 목록 · 영문 · 용어 · 지난 나학평 가져오기
   ═══════════════════════════════════════════════════════════ */
import * as IMP from './nhp-import.js?v=220';
import * as GRP from './nhp-groups.js?v=290';
import * as KEEP from './nhp-keep.js?v=294';
import * as ACTS from './nhp-acts.js?v=238';

let A = null, C = null, esc = null, FS = null;
const bind = a => { A = a; C = a.C; esc = a.esc; FS = a.FS; };

/* ── 사람 고르기 ── */
// 🔐 v143 다니엘아마츠학교에 접근하지 않는 분(열어 준 그루터기 선생님) — 이름 옆에 «그루터기»
const otherOrg = s => s && s.role !== 'super' && !((Array.isArray(s.orgs) && s.orgs.length) ? s.orgs : [s.org]).includes(C.ORG);
export function pickPeople(a, title, selected, opt){
  bind(a); opt = opt || {};
  return new Promise(res => {
    const sel = new Set(selected || []);
    // 🔐 v143 나학평을 열 수 있는 분만 · 이미 고른 분 중 나학평이 닫힌 분은 ⚠ 로 보여 빼기 쉽게
    const list = A.staffPick().concat((selected || []).filter(u => A.SMAP[u] && !A.nhpOk(u)).map(u => A.SMAP[u]));
    const m = A.modal(esc(title), `<input class="nh-in" data-q placeholder="이름 찾기" style="width:100%;margin-bottom:10px">
      ${opt.help ? `<div class="nh-desc">${opt.help}</div>` : ''}
      <div class="nh-desc" style="margin-top:-2px">나학평을 열 수 있는 선생님만 나와요. 다른 분이 필요하면 수퍼관리자가 <b>관리자 › 접근 권한 › 🗂 화면별 › 나학평</b>에서 열어 주세요.</div>
      <div data-list style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:4px 12px;max-height:52vh;overflow:auto"></div>`,
      `<span class="nh-desc" data-n style="margin:0 auto 0 0"></span><button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>고르기</button>`, 'mid');
    const box = m.box.querySelector('[data-list]');
    const draw = () => {
      const q = m.box.querySelector('[data-q]').value.trim();
      box.innerHTML = list.filter(s => !q || String(s.name || '').includes(q)).map(s => { const off = !A.nhpOk(s.uid);
        return `<label class="ck"${off ? ' title="나학평이 닫힌 분이에요 — 이 칸을 볼 수 없어요"' : ''}><input type="checkbox" value="${esc(s.uid)}"${sel.has(s.uid) ? ' checked' : ''}>${off ? '⚠ ' : ''}${esc(s.name || '')}<small style="color:var(--ink-3)">${s.role === 'partner' ? '협력' : ''}${s.position ? ' ' + esc(s.position) : ''}${otherOrg(s) ? ' 그루터기' : ''}${off ? ' 나학평 닫힘' : ''}</small></label>`; }).join('');
      m.box.querySelector('[data-n]').textContent = `${sel.size}명 고름`;
    };
    box.addEventListener('change', e => { const v = e.target.value; if(e.target.checked){ if(opt.single) sel.clear(); sel.add(v); } else sel.delete(v); if(opt.single) draw(); else m.box.querySelector('[data-n]').textContent = `${sel.size}명 고름`; });
    m.box.querySelector('[data-q]').addEventListener('input', draw);
    let done = false;
    m.onClose = () => { if(!done) res(null); };
    m.box.querySelector('[data-c]').onclick = () => m.close();
    m.box.querySelector('[data-ok]').onclick = () => { done = true; m.close(); res(Array.from(sel)); };
    draw();
  });
}
const names = uids => (uids || []).map(u => A.staffName(u)).filter(Boolean);
/* v148 서랍 머리 — 색 배지 아이콘 + 제목 */
const dh = (icon, title, tone) => `<span class="dr-ic t-${tone || 'g'}">${icon}</span><span class="dr-tt">${esc(title)}</span>`;
/* 담임 고르기 — 나학평이 열린 분만 · 지금 담임이 닫힌 분이면 ⚠ 로 남겨 보임 (학기 열기 · 학기 설정 같은 모양) */
const hrOpts = cur => `<option value="">— 없음 —</option>` + A.staffPick().concat(cur && A.SMAP[cur] && !A.nhpOk(cur) ? [A.SMAP[cur]] : []).map(s => `<option value="${esc(s.uid)}"${s.uid === cur ? ' selected' : ''}>${A.nhpOk(s.uid) ? '' : '⚠ '}${esc(s.name)}${A.nhpOk(s.uid) ? '' : ' (나학평 닫힘)'}${otherOrg(s) ? ' · 그루터기' : ''}</option>`).join('');
const peopleChips = (uids, key) => `<span class="pk">${(uids || []).map(u => { const off = !A.nhpOk(u);
  return `<span class="p${off ? ' off' : ''}"${off ? ' title="나학평이 닫힌 분이에요 — 관리자 › 접근 권한에서 열어 주거나 다른 분으로 바꿔 주세요"' : ''}>${off ? '⚠ ' : ''}${esc(A.staffName(u) || '(퇴직?)')}${key ? `<button data-rmp="${esc(key)}" data-uid="${esc(u)}" title="빼기">✕</button>` : ''}</span>`; }).join('') || '<span class="nh-desc" style="margin:0">없음</span>'}</span>`;
/* 🔐 v143 나학평이 닫힌 분이 맡은 자리 (칸 · 담임 · 검토관 · 목록 담당) — 학기 설정 맨 위에 알림 */
function closedSeats(t){
  const seat = new Map();
  const add = (u, what) => { if(!u || A.nhpOk(u)) return; if(!seat.has(u)) seat.set(u, new Set()); seat.get(u).add(what); };
  (t.sections || []).forEach(sec => add(sec.hrUid, '담임'));
  A.SUBS.filter(s => !s.removed).forEach(s => {
    (s.teacherUids || []).forEach(u => add(u, '맡은 칸'));
    Object.values(s.rv || {}).forEach(l => (l || []).forEach(u => add(u, '검토관')));
  });
  (t.listEditors || []).forEach(u => add(u, '목록 담당'));
  return [...seat.entries()].map(([u, w]) => `${esc(A.staffName(u) || '(퇴직?)')} <small>(${[...w].join(' · ')})</small>`);
}

/* ── 칸 기본 모양 ── */
function specialCell(kind, sec, termId, hrItems){
  const K = C.KINDS[kind];
  const setup = kind === 'hr' ? { label: '담임 평가', narr: (hrItems && hrItems.length ? hrItems : [{ id: C.rid('n'), t: '품성 및 학교생활' }]).map(x => ({ id: x.id || C.rid('n'), t: x.t, each: true, fixed: '' })) }
    : kind === 'parent' ? { pick: [], note: '' } : kind === 'book' ? { books: [] } : (kind === 'vision' || kind === 'camp') ? { pick: '', narr: [{ id: C.rid('n'), t: '교사 서술 평가', each: true, fixed: '' }] } : {};
  return { kind, name: kind === 'book' ? '도서' : kind === 'serve' ? '교내 봉사 · 수상' : K.ko.split(' (')[0], order: K.order, type: '', setup,
    teacherUids: [sec.hrUid].filter(Boolean), secId: sec.id, termId, org: C.ORG, studentIds: [] };
}
function finalizeCell(cell, term, sec){
  const r = C.rvForSub(term, sec, cell);
  const d = Object.assign({ state: 'draft', stage: 0, log: [], removed: false, printName: '', printTeacher: '' }, cell, { rv: r.rv, rvL: r.rvL, finL: r.finL });
  if(d.kind === 'subj' && !d.printKdA && !d.printKdB){      // v290 꼬리표는 과목마다 하나 — 같은 학기 같은 이름 과목의 것을 따라감
    const sib = (A.SUBS || []).find(x => x && !x.removed && x.kind === 'subj' && x.termId === d.termId && x.name === d.name && !!x.grp === !!d.grp && (x.printKdA || x.printKdB));
    if(sib){ d.printKdA = sib.printKdA || ''; d.printKdB = sib.printKdB || ''; } }
  d.turn = C.turnOf(d);
  d.cnt = { done: 0, total: (cell.studentIds && cell.studentIds.length) ? cell.studentIds.length : (sec.students || []).length };
  return d;
}
async function commitMany(ops, onStep){
  mine();
  for(let i = 0; i < ops.length; i += 400){
    const bt = FS.writeBatch(A.db);
    ops.slice(i, i + 400).forEach(o => { if(o.del) bt.delete(o.ref); else if(o.upd) bt.update(o.ref, o.data); else bt.set(o.ref, o.data); });
    await bt.commit();
    if(onStep) onStep(Math.min(ops.length, i + 400), ops.length);
  }
}
/* 지난 학기 평가 틀 — 나학평에서 연 학기는 칸 · 옮겨 온 학기는 목록(nhpLists.setups) */
async function prevSetups(termId){
  const t = A.TERMS.find(x => x.id === termId);
  if(!t) return [];
  if(t.src === 'import'){
    try{ const d = await FS.getDoc(FS.doc(A.db, 'nhpLists', termId)); return d.exists() ? (d.data().setups || []) : []; }catch(e){ return []; }
  }
  const snap = await FS.getDocs(FS.query(FS.collection(A.db, 'nhpSubjects'), FS.where('termId', '==', termId)));
  const secs = t.sections || [];
  const out = [];
  snap.forEach(d => { const s = d.data(); if(s.kind !== 'subj' || s.removed) return; const sec = secs.find(x => x.id === s.secId); out.push({ kind: 'subj', name: s.name, gradeNo: sec ? sec.gradeNo : 0, type: s.type, setup: s.setup || {}, printName: s.printName || '', printKdA: s.printKdA || '', printKdB: s.printKdB || '' }); });
  return out;
}

/* ═══════════ 학기 열기 (마법사) ═══════════ */
export async function openWizard(a){
  bind(a);
  const now = new Date();
  const sy = now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear() - 1;
  const st = { step: 1, year: sy, term: now.getMonth() >= 7 || now.getMonth() < 2 ? 2 : 1, name: '', start: '', end: '', due: { entry: '', review: '', final: '' },
    secs: [], useSec: {}, lessons: null, cells: {}, special: { hr: true, att: true, parent: true, act: true, book: true, serve: true, vision: false, camp: false },
    hrItems: [{ id: C.rid('n'), t: '품성 및 학교생활' }], inheritFrom: '', prev: [], keepOverview: false, review: C.DEFAULT_REVIEW() };
  let ledger = [];
  try{ const ts = await FS.getDocs(FS.collection(A.db, 'terms')); ts.forEach(d => { const x = d.data(); if(x.org === C.ORG) ledger.push(x); }); }catch(e){}
  const fillDates = () => { const L = ledger.find(x => Number(x.year) === Number(st.year) && Number(x.term) === Number(st.term)); if(L){ st.start = L.start || ''; st.end = L.end || ''; } };
  fillDates();
  const m = A.modal('📒 학기 열기', '<div data-w></div>', `<button class="nh-btn" data-prev>← 앞으로</button><span class="nh-sp"></span><button class="nh-btn" data-c>닫기</button><button class="nh-btn p" data-next>다음 →</button>`, 'wide');
  const W = m.box.querySelector('[data-w]');
  const steps = ['① 학기', '② 반 · 담임', '③ 칸 (과목 · 출결 …)', '④ 검토 순서', '⑤ 확인'];
  const head = () => `<div class="wz-steps">${steps.map((s, i) => `<span class="${i + 1 === st.step ? 'on' : i + 1 < st.step ? 'dn' : ''}">${s}</span>`).join('')}</div>`;
  const tid = () => C.termIdOf(st.year, st.term);
  const draw = async () => {
    m.box.querySelector('[data-prev]').style.visibility = st.step > 1 ? 'visible' : 'hidden';
    m.box.querySelector('[data-next]').textContent = st.step === 5 ? '✅ 학기 열기' : '다음 →';
    if(st.step === 1){
      const exists = A.TERMS.find(t => t.id === tid());
      W.innerHTML = head() + `<div class="frow">
        <div class="fl" style="max-width:140px"><label>학년도</label><input class="nh-in" type="number" data-f="year" value="${st.year}"></div>
        <div class="fl" style="max-width:140px"><label>학기</label><select class="nh-sel" data-f="term"><option value="1"${st.term == 1 ? ' selected' : ''}>1학기</option><option value="2"${st.term == 2 ? ' selected' : ''}>2학기</option></select></div>
        <div class="fl" style="max-width:200px"><label>학기 이름 (표지에 나오는 글)</label><input class="nh-in" data-f="name" value="${esc(st.name || st.term + '학기')}"></div>
        <div class="fl" style="max-width:170px"><label>시작</label><input class="nh-in" type="date" data-f="start" value="${esc(st.start)}"></div>
        <div class="fl" style="max-width:170px"><label>끝</label><input class="nh-in" type="date" data-f="end" value="${esc(st.end)}"></div></div>
        <div class="nh-desc">시작 · 끝은 학사일정 «학기 원장»에서 가져왔어요 (출결 제목 «정상 수업 기간»과 출석부 셈에 씁니다). 없으면 직접 넣어 주세요.</div>
        <div class="frow">
          <div class="fl" style="max-width:190px"><label>입력 마감 (선생님)</label><input class="nh-in" type="date" data-d="entry" value="${esc(st.due.entry)}"></div>
          <div class="fl" style="max-width:190px"><label>검토 마감</label><input class="nh-in" type="date" data-d="review" value="${esc(st.due.review)}"></div>
          <div class="fl" style="max-width:190px"><label>최종 승인 마감</label><input class="nh-in" type="date" data-d="final" value="${esc(st.due.final)}"></div></div>
        <div class="nh-desc">마감은 «내 할 일»에 D-day로 보여요 (나중에 학기 설정에서 바꿀 수 있어요).</div>
        ${exists ? `<div class="nh-warn">이 학기(${esc(C.termLabel(exists))})는 이미 열려 있어요. 반 · 칸을 고치려면 «⚙️ 학기 설정»에서 하세요.</div>` : ''}`;
      W.querySelectorAll('[data-f]').forEach(i => i.onchange = () => { const k = i.dataset.f; st[k] = (k === 'year' || k === 'term') ? Number(i.value) : i.value; if(k === 'year' || k === 'term'){ fillDates(); if(!st.nameTouched) st.name = st.term + '학기'; draw(); } if(k === 'name') st.nameTouched = true; });
      W.querySelectorAll('[data-d]').forEach(i => i.onchange = () => { st.due[i.dataset.d] = i.value; });
      return;
    }
    if(st.step === 2){
      W.innerHTML = head() + '<div class="nh-desc">반편성을 읽는 중…</div>';
      A.CLASSES = null;
      const cls = (await A.loadClasses()).filter(c => Number(c.year) === Number(st.year) && c.org === C.ORG);
      if(!st.secs.length){
        st.secs = C.sectionsFromClasses(cls, A.STU, s => (window.StuStatus ? StuStatus.enrolled(s) : (s.status || 'active') !== 'quit'));
        st.secs.forEach(s => { st.useSec[s.id] = true; });
      }
      W.innerHTML = head() + (cls.length ? '' : `<div class="nh-warn">${st.year}학년도 다니엘아마츠학교 반편성이 없어요. 반편성에서 반을 먼저 만들어 주세요.</div>`) +
        `<div class="nh-desc">반편성 ${st.year}학년도 반을 그대로 가져와요. <b>한 반에 학년이 여럿이면(합반) 학년마다 따로</b> 나학평을 써요 (예전 나학평처럼). 담임은 반편성 담임이 기본 — 나학평에서만 다른 분으로 바꿀 수 있어요.</div>
        <div class="nh-tw"><table class="nh-t"><thead><tr><th class="c">쓰기</th><th>반</th><th>학생</th><th>나학평 담임</th><th>확인할 것</th></tr></thead><tbody>${st.secs.map(s => `<tr>
          <td class="c"><input type="checkbox" data-use="${esc(s.id)}"${st.useSec[s.id] ? ' checked' : ''}></td><td><b>${esc(C.secLabel(s))}</b></td><td>${s.students.length}명</td>
          <td><select class="nh-sel" style="height:32px" data-hr="${esc(s.id)}">${hrOpts(s.hrUid)}</select></td>
          <td>${s.unassigned.length ? `<span class="ch warn">학년 미지정 ${s.unassigned.length}명</span> <span class="nh-desc" style="margin:0">반편성 «학년 지정»에서 정하면 다시 맞출 수 있어요 (지금은 이 반에 넣지 않음)</span>` : (s.students.length ? '' : '<span class="ch gray">학생 없음</span>')}</td></tr>`).join('')}</tbody></table></div>`;
      W.querySelectorAll('[data-use]').forEach(i => i.onchange = () => { st.useSec[i.dataset.use] = i.checked; });
      W.querySelectorAll('[data-hr]').forEach(i => i.onchange = () => { const s = st.secs.find(x => x.id === i.dataset.hr); if(s) s.hrUid = i.value; });
      return;
    }
    if(st.step === 3){
      W.innerHTML = head() + '<div class="nh-desc">시간표 «수업 정의»를 읽는 중…</div>';
      if(!st.lessons){
        try{ const d = await FS.getDoc(FS.doc(A.db, 'timetableLessons', 'main')); st.lessons = d.exists() ? (d.data().lessons || []) : []; }catch(e){ st.lessons = []; }
      }
      const secs = st.secs.filter(s => st.useSec[s.id]);
      secs.forEach(s => { if(!st.cells[s.id]) st.cells[s.id] = C.subjectsForSection(s, st.lessons).map(x => Object.assign(x, { use: true })); });
      const others = A.TERMS.filter(t => t.id !== tid());
      if(st.inheritFrom === '' && others.length){
        const cand = others.find(t => t.year === st.year && t.term === st.term - 1) || others.find(t => t.year === st.year - 1 && t.term === st.term) || others[0];
        st.inheritFrom = cand ? cand.id : '';
        st.prev = st.inheritFrom ? await prevSetups(st.inheritFrom) : [];
      }
      const spec = ['hr', 'att', 'parent', 'vision', 'camp', 'act', 'book', 'serve'];
      W.innerHTML = head() + `<div class="nh-card" style="margin-bottom:10px"><h3>반마다 만드는 칸 <small>담임이 기본 담당</small></h3>
          <div class="pk">${spec.map(k => `<label class="ck" style="margin-right:12px"><input type="checkbox" data-sp="${k}"${st.special[k] ? ' checked' : ''}>${esc(C.KINDS[k].icon)} ${esc(C.KINDS[k].ko.split(' (')[0])}</label>`).join('')}</div>
          <div class="frow" style="margin-top:8px"><div class="fl"><label>담임평가 항목 (쉼표로 여러 개)</label><input class="nh-in" data-hritems value="${esc(st.hrItems.map(x => x.t).join(', '))}"></div></div>
          <div class="nh-desc">담임평가는 반마다 · 학생마다 «출력에서 빼기»를 따로 할 수 있어요 (학기 설정 › 칸 › 🗂 담임 칸 · 공통).</div></div>
        <div class="nh-card" style="margin-bottom:10px"><h3>지난 학기에서 평가 틀 이어받기</h3>
          <div class="frow"><div class="fl" style="max-width:340px"><select class="nh-sel" data-inh><option value="">이어받지 않음 (새로 만들기)</option>${others.map(t => `<option value="${esc(t.id)}"${t.id === st.inheritFrom ? ' selected' : ''}>${esc(C.termLabel(t))}${t.src === 'import' ? ' · 옮겨 온 자료' : ''}</option>`).join('')}</select></div>
          <label class="ck"><input type="checkbox" data-kov${st.keepOverview ? ' checked' : ''}>«수업 내용 개관» 글도 가져오기</label></div>
          <div class="nh-desc">같은 이름 · 같은 학년 과목의 <b>평가 방식 · 평가 항목 · 서술 칸 제목 · 시험 항목</b>을 가져와요. 선생님이 입력 전에 고칠 수 있어요.</div></div>
        <div class="nh-desc">시간표 «수업 정의»에서 그 반 학년을 듣는 수업을 과목 칸으로 만들어요. 빼고 싶은 과목은 체크를 끄세요 (나중에 더하거나 뺄 수 있어요).</div>
        ${secs.map(s => `<details class="dr" open><summary>${esc(C.secLabel(s))} <small>과목 ${st.cells[s.id].filter(x => x.use).length}개</small></summary><div class="db">
          ${st.cells[s.id].length ? st.cells[s.id].map((x, i) => { const p = C.findPrev(st.prev, x.name, s.gradeNo); return `<label class="ck" style="display:flex;margin-right:0"><input type="checkbox" data-cell="${esc(s.id)}" data-i="${i}"${x.use ? ' checked' : ''}><b>${esc(x.name)}</b> <span class="nh-desc" style="margin:0">${esc(names(x.teacherUids).join(', ') || '담당 없음')}</span> ${p ? `<span class="ch mint">이어받음 · ${esc((C.TYPES[p.type] || {}).short || p.type)}${(p.setup && p.setup.items && p.setup.items.length) ? ` · 항목 ${p.setup.items.length}개` : ''}</span>` : '<span class="ch gray">새로</span>'}</label>`; }).join('')
            : '<div class="nh-desc">이 학년을 듣는 수업이 시간표에 없어요. 학기를 연 뒤 «학기 설정 › 칸»에서 과목을 더할 수 있어요.</div>'}</div></details>`).join('')}`;
      W.querySelectorAll('[data-sp]').forEach(i => i.onchange = () => { st.special[i.dataset.sp] = i.checked; });
      W.querySelector('[data-hritems]').onchange = e => { st.hrItems = e.target.value.split(',').map(x => x.trim()).filter(Boolean).map(t => ({ id: C.rid('n'), t })); };
      W.querySelector('[data-kov]').onchange = e => { st.keepOverview = e.target.checked; };
      W.querySelector('[data-inh]').onchange = async e => { st.inheritFrom = e.target.value; st.prev = st.inheritFrom ? await prevSetups(st.inheritFrom) : []; draw(); };
      W.querySelectorAll('[data-cell]').forEach(i => i.onchange = () => { st.cells[i.dataset.cell][+i.dataset.i].use = i.checked; });
      return;
    }
    if(st.step === 4){
      W.innerHTML = head() + reviewEditorHTML(st.review, st.secs.filter(s => st.useSec[s.id]), true);
      bindReviewEditor(W, st.review, st.secs.filter(s => st.useSec[s.id]), () => draw());
      return;
    }
    if(st.step === 5){
      const secs = st.secs.filter(s => st.useSec[s.id]);
      const nSub = secs.reduce((n, s) => n + (st.cells[s.id] || []).filter(x => x.use).length, 0);
      const nSp = secs.length * Object.keys(st.special).filter(k => st.special[k]).length;
      const R = st.review;
      W.innerHTML = head() + `<div class="nh-card"><h3>${esc(st.year)}학년도 ${esc(st.name || st.term + '학기')} <small>${esc(st.start)} ~ ${esc(st.end)}</small></h3>
        <div class="nh-desc">· 반 ${secs.length}개 · 과목 칸 ${nSub}개 · 반마다 칸 ${nSp}개 (모두 ${nSub + nSp}칸)<br>
        · 검토 순서: ${R.stages.map(s => `${esc(s.label)}(${s.mode === 'homeroom' ? '그 반 담임' : esc(names(s.uids).join(', ') || '아직 없음')})`).join(' → ') || '검토 단계 없음'} → ${esc(R.final.label)}(${esc(names(R.final.uids).join(', ') || '아직 없음')})<br>
        · 이어받기: ${st.inheritFrom ? esc(C.termLabel(A.TERMS.find(t => t.id === st.inheritFrom))) : '없음'}</div>
        ${!R.final.uids.length ? '<div class="nh-warn">최종 검토관이 아직 없어요 — 지금은 나학평 담당만 최종 승인할 수 있어요. 학기 설정에서 언제든 정할 수 있어요.</div>' : ''}
        <div class="nh-info">«✅ 학기 열기»를 누르면 칸이 만들어지고, 맡은 선생님들의 «내 할 일»에 바로 나와요. 반편성 · 시간표 원본은 바뀌지 않아요.</div></div>`;
      return;
    }
  };
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-prev]').onclick = () => { if(st.step > 1){ st.step--; draw(); } };
  m.box.querySelector('[data-next]').onclick = async () => {
    if(st.step === 1){
      if(!st.year || !st.term) return A.toast('학년도와 학기를 정해 주세요.', 'err');
      if(!st.start || !st.end || st.start > st.end) return A.toast('시작 · 끝 날짜를 확인해 주세요.', 'err');
      if(A.TERMS.find(t => t.id === tid())) return A.toast('이미 열린 학기예요 — 학기 설정에서 고쳐 주세요.', 'err');
      if(!st.name) st.name = st.term + '학기';
    }
    if(st.step === 2 && !st.secs.some(s => st.useSec[s.id])) return A.toast('쓸 반을 하나 이상 골라 주세요.', 'err');
    if(st.step < 5){ st.step++; draw(); return; }
    await createTerm(st, m);
  };
  draw();
}
async function createTerm(st, m){
  const id = C.termIdOf(st.year, st.term);
  const secs = st.secs.filter(s => st.useSec[s.id]).map(s => ({ id: s.id, classId: s.classId, name: s.name, grade: s.grade, gradeNo: s.gradeNo, hrUid: s.hrUid || '', students: s.students.slice() }));
  const term = { id, org: C.ORG, year: st.year, term: st.term, name: st.name || st.term + '학기', start: st.start, end: st.end, status: 'open', src: 'new',
    due: st.due, sections: secs, review: st.review, hr: { on: !!st.special.hr, items: st.hrItems, off: {} }, listEditors: [] };
  { const prev = (A.TERMS || []).filter(x => Array.isArray(x.depts) && x.depts.length).sort((a, b) => String(b.id).localeCompare(String(a.id)))[0]; if(prev) term.depts = JSON.parse(JSON.stringify(prev.depts)); }
  { const last = (A.TERMS || []).slice().sort((a, b) => String(b.id).localeCompare(String(a.id)))[0]; if(last && last.kdOff) term.kdOff = true; }      // v290 꼬리표를 꺼 둔 학교는 다음 학기도 꺼진 채로
  //   // v199 부서 묶음은 지난 학기 것을 이어받음
  term.finAll = C.finAllOf(term, secs);
  const ops = [];
  const ref = FS.doc(A.db, 'nhpTerms', id);
  ops.push({ ref, data: Object.assign({}, term, { createdAt: FS.serverTimestamp(), createdBy: A.CU.uid, createdByName: A.CU.name || '' }) });
  ops.push({ ref: FS.doc(A.db, 'nhpLists', id), data: { termId: id, activities: [], parentEdu: [], visions: [], camps: [] } });
  secs.forEach(sec => {
    const S = st.secs.find(x => x.id === sec.id);
    ['hr', 'att', 'parent'].forEach(k => { if(st.special[k]) ops.push({ ref: FS.doc(FS.collection(A.db, 'nhpSubjects')), data: finalizeCell(specialCell(k, sec, id, st.hrItems), term, sec) }); });
    (st.cells[sec.id] || []).filter(x => x.use).forEach((x, i) => {
      const p = C.findPrev(st.prev, x.name, sec.gradeNo);
      const inh = C.inheritSetup(p, { keepOverview: st.keepOverview });
      const type = inh ? inh.type : 'E';
      const cell = { kind: 'subj', name: x.name, order: 100 + i, type, setup: inh ? C.setupForType(inh.setup, type) : C.emptySetup(type), teacherUids: x.teacherUids, lessonIds: x.lessonIds,
        printName: inh ? inh.printName : '', printKdA: inh ? inh.printKdA : '', printKdB: inh ? inh.printKdB : '', secId: sec.id, termId: id, org: C.ORG, studentIds: [], inheritedFrom: inh ? st.inheritFrom : '' };
      ops.push({ ref: FS.doc(FS.collection(A.db, 'nhpSubjects')), data: finalizeCell(cell, term, sec) });
    });
    ['vision', 'camp', 'act', 'book', 'serve'].forEach(k => { if(st.special[k]) ops.push({ ref: FS.doc(FS.collection(A.db, 'nhpSubjects')), data: finalizeCell(specialCell(k, sec, id), term, sec) }); });
    void S;
  });
  window.showLoading && showLoading('학기를 여는 중…');
  try{
    await commitMany(ops, (n, all) => window.setLoadStep && setLoadStep(`칸 만드는 중… ${n}/${all}`, Math.round(n / all * 100)));
    m.close();
    await A.loadTerms();
    await A.useTerm(id);
    A.toast(`${C.termLabel(term)}를 열었어요 ✓ (칸 ${ops.length - 2}개)`);
    A.go('setup');
  }catch(e){ A.toast('학기를 열지 못했어요 — ' + A.errText(e), 'err'); console.error(e); }
  window.hideLoading && hideLoading();
}

/* ═══════════ 검토 순서 편집 (마법사 · 설정 같이 씀) ═══════════ */
function reviewEditorHTML(R, secs, wizard){
  const stg = (s, i) => `<div class="stg"><div class="h"><span class="no">${i + 1}</span>
      <input class="nh-in" data-sl="${i}" value="${esc(s.label)}" style="max-width:220px" aria-label="단계 이름">
      <select class="nh-sel" data-sm="${i}" style="height:34px"><option value="homeroom"${s.mode === 'homeroom' ? ' selected' : ''}>그 반 담임</option><option value="people"${s.mode === 'people' ? ' selected' : ''}>정한 분 (검토관)</option></select>
      <span class="nh-sp"></span><button class="nh-btn xs" data-sup="${i}" ${i ? '' : 'disabled'}>↑</button><button class="nh-btn xs" data-sdn="${i}" ${i < R.stages.length - 1 ? '' : 'disabled'}>↓</button><button class="nh-btn xs r" data-sdel="${i}">빼기</button></div>
      ${s.mode === 'people' ? `<div class="frow" style="align-items:center"><span class="nh-desc" style="margin:0">모든 반:</span>${peopleChips(s.uids, 's' + i)}<button class="nh-btn xs" data-spick="${i}">＋ 고르기</button></div>
        <details style="margin-top:6px"><summary class="nh-desc" style="cursor:pointer;margin:0">반마다 다른 분으로 정하기 ${Object.keys(s.per || {}).filter(k => (s.per[k] || []).length).length ? `(${Object.keys(s.per).filter(k => (s.per[k] || []).length).length}반)` : ''}</summary>
          ${secs.map(sec => `<div class="frow" style="align-items:center;margin-top:6px"><b style="min-width:130px;font-size:12.5px">${esc(C.secLabel(sec))}</b>${(s.per && s.per[sec.id] && s.per[sec.id].length) ? peopleChips(s.per[sec.id], 's' + i + ':' + sec.id) : '<span class="nh-desc" style="margin:0">모든 반과 같음</span>'}<button class="nh-btn xs" data-spick="${i}" data-sec="${esc(sec.id)}">고르기</button></div>`).join('')}</details>`
        : `<div class="nh-desc" style="margin:0">반마다 그 반 나학평 담임이 검토해요. 담임이 직접 쓴 칸(출결 · 담임평가 …)은 이 단계를 건너뛰고 다음 검토관에게 가요.</div>`}</div>`;
  const F = R.final;
  return `${wizard ? `<div class="nh-desc">나학평만의 검토 순서예요 — <b>기존 직책 · 권한과 상관없이</b> 학기마다 정해요. 기본은 <b>담임 → 검토관 → 최종 검토관</b>. 단계를 더하거나 빼고 순서를 바꿀 수 있어요. (본인이 쓴 칸은 본인 검토 단계를 건너뛰어요)</div>` : ''}
    ${R.stages.map(stg).join('')}
    <button class="nh-btn sm" data-sadd>＋ 검토 단계 더하기</button>
    <div class="stg fin" style="margin-top:10px"><div class="h"><span class="no">✓</span><input class="nh-in" data-fl value="${esc(F.label)}" style="max-width:220px" aria-label="최종 단계 이름"><span class="nh-desc" style="margin:0">승인하면 그 칸은 잠겨요</span></div>
      <div class="frow" style="align-items:center"><span class="nh-desc" style="margin:0">최종 검토관:</span>${peopleChips(F.uids, 'f')}<button class="nh-btn xs" data-fpick>＋ 고르기</button></div>
      <details style="margin-top:6px"><summary class="nh-desc" style="cursor:pointer;margin:0">반마다 다른 분으로 정하기</summary>
        ${secs.map(sec => `<div class="frow" style="align-items:center;margin-top:6px"><b style="min-width:130px;font-size:12.5px">${esc(C.secLabel(sec))}</b>${(F.per && F.per[sec.id] && F.per[sec.id].length) ? peopleChips(F.per[sec.id], 'f:' + sec.id) : '<span class="nh-desc" style="margin:0">위와 같음</span>'}<button class="nh-btn xs" data-fpick data-sec="${esc(sec.id)}">고르기</button></div>`).join('')}</details></div>`;
}
function bindReviewEditor(W, R, secs, redraw){
  W.querySelectorAll('[data-sl]').forEach(i => i.onchange = () => { R.stages[+i.dataset.sl].label = i.value.trim() || '검토'; });
  W.querySelectorAll('[data-sm]').forEach(i => i.onchange = () => { R.stages[+i.dataset.sm].mode = i.value; redraw(); });
  W.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => { const i = +b.dataset.sup; [R.stages[i - 1], R.stages[i]] = [R.stages[i], R.stages[i - 1]]; redraw(); });
  W.querySelectorAll('[data-sdn]').forEach(b => b.onclick = () => { const i = +b.dataset.sdn; [R.stages[i + 1], R.stages[i]] = [R.stages[i], R.stages[i + 1]]; redraw(); });
  W.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => { R.stages.splice(+b.dataset.sdel, 1); redraw(); });
  const add = W.querySelector('[data-sadd]'); if(add) add.onclick = () => { R.stages.push({ id: C.rid('st'), label: '검토관 검토', mode: 'people', uids: [], per: {} }); redraw(); };
  const fl = W.querySelector('[data-fl]'); if(fl) fl.onchange = () => { R.final.label = fl.value.trim() || '최종 승인'; };
  W.querySelectorAll('[data-spick]').forEach(b => b.onclick = async () => {
    const s = R.stages[+b.dataset.spick]; const sec = b.dataset.sec;
    const cur = sec ? ((s.per || {})[sec] || []) : s.uids;
    const r = await pickPeople(A, sec ? `${C.secLabel(A.secOf(sec) || secs.find(x => x.id === sec))} 검토관` : `${s.label} — 검토관`, cur, { help: sec ? '비워 두면 «모든 반» 검토관이 봐요.' : '' });
    if(r == null) return;
    if(sec){ s.per = s.per || {}; s.per[sec] = r; } else s.uids = r;
    redraw();
  });
  W.querySelectorAll('[data-fpick]').forEach(b => b.onclick = async () => {
    const sec = b.dataset.sec; const F = R.final;
    const cur = sec ? ((F.per || {})[sec] || []) : F.uids;
    const r = await pickPeople(A, sec ? `${C.secLabel(A.secOf(sec) || secs.find(x => x.id === sec))} 최종 검토관` : '최종 검토관', cur);
    if(r == null) return;
    if(sec){ F.per = F.per || {}; F.per[sec] = r; } else F.uids = r;
    redraw();
  });
  W.querySelectorAll('[data-rmp]').forEach(b => b.onclick = () => {
    const k = b.dataset.rmp, u = b.dataset.uid;
    const [a, sec] = k.split(':');
    const rm = arr => (arr || []).filter(x => x !== u);
    if(a === 'f'){ if(sec) R.final.per[sec] = rm(R.final.per[sec]); else R.final.uids = rm(R.final.uids); }
    else { const s = R.stages[+a.slice(1)]; if(sec) s.per[sec] = rm(s.per[sec]); else s.uids = rm(s.uids); }
    redraw();
  });
}
/* 검토관 명단을 모든 칸에 다시 적기 (단계 · 사람이 바뀌었을 때) */
/*   칸마다 «지금 서버 값»을 읽고 고친다 (거래) — 그 사이 다른 분이 승인 · 검토완료한 것을 되돌리지 않게 */
function rvPatch(term, sec, cur){
  const r = C.rvForSub(term, sec, cur);
  const d = Object.assign({}, cur, { rv: r.rv, rvL: r.rvL, finL: r.finL });
  // 단계 수가 줄었으면 마지막 단계로 (없으면 최종)
  if(d.state === 'review' && !(('r' + ((d.stage || 0) + 1)) in r.rv)){ const n = r.rvL.length; if(n) d.stage = n - 1; else { d.state = 'final'; d.stage = 0; } }
  const turn = C.turnOf(d);
  if(JSON.stringify([cur.rv, cur.rvL, cur.finL, cur.turn, cur.state, cur.stage || 0]) === JSON.stringify([r.rv, r.rvL, r.finL, turn, d.state, d.stage || 0])) return null;
  const p = { rv: r.rv, rvL: r.rvL, finL: r.finL, turn };
  if(d.state !== cur.state) p.state = d.state;
  if((d.stage || 0) !== (cur.stage || 0)) p.stage = d.stage || 0;
  return p;
}
/* 🧐 v272 과목 이름이 바뀌면 «과목별 검토관»도 새 이름으로 따라가게 — 옛 이름의 칸이 하나도 안 남았을 때만 옮김 (새 이름에 이미 정해 둔 것이 있으면 그것을 둠) */
async function rvRenamed(ids, newName, oldKeys){
  const R0 = A.TERM && A.TERM.review; if(!R0 || !(R0.stages || []).some(st => st.subj && Object.keys(st.subj).length)) return;
  const set = new Set(ids), neu = C.rvKeyOf({ kind: 'subj', name: newName });
  const olds = [...new Set(oldKeys || [])].filter(k => k && k[0] === 's' && k !== neu);
  const live = new Set(A.SUBS.filter(x => !x.removed && !set.has(x.id)).map(x => C.rvKeyOf(x)));
  const R = JSON.parse(JSON.stringify(R0)); let ch = false;
  olds.forEach(old => { if(live.has(old)) return; (R.stages || []).forEach(st => { if(st.subj && st.subj[old]){ if(!st.subj[neu]) st.subj[neu] = st.subj[old]; delete st.subj[old]; ch = true; } }); });
  try{ if(ch) await saveTerm({ review: R }); await applyReview(A.TERM); }catch(e){ console.warn('rvRenamed', e); }
}
async function applyReview(term){
  mine();
  // v144 조별 칸은 «조별 칸» 자리(GRP_SEC)로 — 담임 검토는 건너뛰고 검토관 → 최종
  const todo = A.SUBS.map(s => ({ s, sec: s.grp ? C.GRP_SEC : (A.secOf(s.secId) || (term.sections || []).find(x => x.id === s.secId)) })).filter(x => x.sec && rvPatch(term, x.sec, x.s));
  let n = 0;
  const one = async ({ s, sec }) => {
    const ref = FS.doc(A.db, 'nhpSubjects', s.id);
    const did = await FS.runTransaction(A.db, async tx => {
      const snap = await tx.get(ref); if(!snap.exists()) return false;
      const p = rvPatch(term, sec, snap.data()); if(!p) return false;
      tx.update(ref, Object.assign(p, { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid })); return true;
    });
    if(did) n++;
  };
  for(let i = 0; i < todo.length; i += 8){ mine(); await Promise.all(todo.slice(i, i + 8).map(one)); }
  return n;
}
/* 반 목록 고치기 — 지금 서버 값을 읽어 그 반만 바꾼다 (거래 · 빠르게 두 번 바꿔도 앞의 것이 사라지지 않게) */
async function updateSections(mut){
  mine();
  const ref = FS.doc(A.db, 'nhpTerms', A.TERM.id);
  let secs = null, finAll = null, before = null;
  try{
    await FS.runTransaction(A.db, async tx => {
      const snap = await tx.get(ref);
      const t = snap.data() || {};
      before = (t.sections || []).map(x => Object.assign({}, x));
      secs = mut((t.sections || []).map(x => Object.assign({}, x)));
      finAll = C.finAllOf(Object.assign({}, t, { sections: secs }), secs);
      tx.update(ref, { sections: secs, finAll, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid });
    });
  }catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); return null; }
  if(A.keep && before) A.keep('term', { sections: before }, '반 · 담임 · 학생');      // ⏱ v211 바뀌기 직전 반 목록
  A.TERM.sections = secs; A.TERM.finAll = finAll;
  return secs;
}

/* ═══════════ 학기 설정 화면 ═══════════ */
let PANE = '', SEC = '';
const paneLoad = () => { try{ return localStorage.getItem('nhp_pane') || ''; }catch(e){ return ''; } };
const paneSave = v => { try{ localStorage.setItem('nhp_pane', v || ''); }catch(e){} };
/* 내가 방금 고친 것이 돌아오면 바로 다시 그리고, 다른 분이 고친 것은 «다시 그리기» 단추로 (쓰던 글이 날아가지 않게) */
let SELF = 0, LIVE_T = null;
const mine = () => { SELF = Date.now() + 6000; };
export function onLive(a){
  bind(a);
  if(Date.now() < SELF){ clearTimeout(LIVE_T); LIVE_T = setTimeout(rerender, 150); return; }
  const b = document.getElementById('st-live'); if(b) b.style.display = '';
}
const save = (id, patch) => { mine(); return A.saveSub(id, patch); };
/* 승인(잠김)된 칸 — 평가 방식 · 이름 · 학생 · 맡은 선생님은 «다시 열기» 뒤에 (보안 규칙도 같음) */
function isLocked(s){
  if(!s || s.state !== 'done') return false;
  A.toast('승인되어 잠긴 칸이에요 — 최종 검토관이 «🔓 다시 열기»를 한 뒤 바꿀 수 있어요.', 'err');
  return true;
}
/* 새로 그린 화면에 단추가 생길 때까지 기다렸다가 누르기 */
function clickWhenReady(sel, ms){ const t0 = Date.now(); const go = () => { const b = document.querySelector(sel); if(b) return b.click(); if(Date.now() - t0 < (ms || 4000)) setTimeout(go, 120); }; setTimeout(go, 120); }
export async function render(a, el, pane){
  if(a && a.CFG && !Object.keys(CFG0).length){ try{ CFG0 = JSON.parse(JSON.stringify(a.CFG)); }catch(e){} }
  bind(a);
  if(!A.isMgr){ el.innerHTML = `<div class="nh-empty">학기 설정은 나학평 담당 선생님만 할 수 있어요.</div>`; return; }
  PANE = pane || PANE || paneLoad();
  if(PANE === 'hr'){ PANE = 'cells'; CV = 'kinds'; cvSave(CV); paneSave(PANE); }      // v253 💬 담임평가 서랍 → 칸 › «🗂 담임 칸 · 공통»
  const t = A.TERM;
  if(!t){
    el.innerHTML = `<div class="nh-empty">열린 학기가 없어요. 위의 <b>«＋ 학기 열기»</b>로 시작하세요.</div>` + importCardHTML();
    bindImport(el); return;
  }
  const secs = t.sections || [];
  if(!SEC || !secs.find(s => s.id === SEC)) SEC = (secs[0] || {}).id || '';
  const live = A.SUBS.filter(s => !s.removed);
  const open = k => PANE === k ? ' open' : '';
  const closed = t.src === 'import' ? [] : closedSeats(t);
  el.innerHTML = `<div id="st-live" class="nh-info" style="display:none">다른 분이 칸을 고쳤어요. <button class="nh-btn xs" data-st="redraw">다시 그리기</button></div>
    ${closed.length ? `<div class="nh-warn" data-closed>⚠ <b>나학평이 닫힌 선생님 ${closed.length}분</b>이 맡은 자리가 있어요 — ${closed.join(', ')}<br><span>이분들은 나학평을 열 수 없어 입력 · 검토를 못 해요. 수퍼관리자가 <b>관리자 › 접근 권한 › 🗂 화면별 › 나학평</b>에서 열어 주거나, 아래에서 다른 분으로 바꿔 주세요.</span></div>` : ''}
    <div class="st-top"><div class="st-ttl"><b>${esc(C.termLabel(t))}</b><small>${t.src === 'import' ? '옮겨 온 지난 자료' : `반 ${secs.length}개 · 칸 ${live.length}개 · 학생 ${secs.reduce((n, s) => n + (s.students || []).length, 0)}명`}</small></div>
      <div class="st-jump">${(t.src === 'import' ? [] : [['info', '🗓', '학기 정보'], ['secs', '🏫', '반 · 담임'], ['cells', '🧩', '칸'], ['review', '🧐', '검토 순서'], ['lists', '📋', '공통 목록']]).concat([['print', '🖨', '출력 모양'], ['lang', '🌐', '영문판'], ['import', '🗂', '가져오기']]).map(([k, i, l]) => `<button class="sj${PANE === k ? ' on' : ''}" data-jump="${k}"><i>${i}</i>${l}</button>`).join('')}</div>
      <div class="frow" style="align-items:center;gap:8px"><div class="nh-desc" style="margin:0">서랍을 누르면 열리고 닫혀요 · 열린 서랍은 이 기기에서 기억해요</div><span class="nh-sp"></span><button class="nh-btn sm" data-st="keep" title="학기 정보 · 반 · 학생 · 검토 순서 · 칸 · 공통 목록 · 출력 모양을 바꾸기 직전 모습을 보고 되살려요">⏱ 설정 타임머신</button></div></div>
    ${t.src === 'import' ? '' : `
    <details class="dr" data-pane="info"${open('info')}><summary>${dh('🗓', '학기 정보 · 마감', 'b')}<small>${esc(t.start || '')} ~ ${esc(t.end || '')}${t.status === 'closed' ? ' · 마감됨' : ''}${(t.due || {}).entry ? ` · 입력 마감 ${esc(t.due.entry)}` : ''}</small></summary><div class="db">${infoHTML(t)}</div></details>
    <details class="dr" data-pane="secs"${open('secs')}><summary>${dh('🏫', '반 · 나학평 담임', 'g')}<small>${secs.length}반 · ${secs.reduce((n, s) => n + (s.students || []).length, 0)}명</small></summary><div class="db">${secsHTML(t)}</div></details>
    <details class="dr" data-pane="cells"${open('cells')}><summary>${dh('🧩', '칸 (과목 · 출결 · 담임평가 …)', 'm')}<small>칸 ${live.length}개 · 맡은 선생님 · 평가 방식 · 순서</small></summary><div class="db">${cellsHTML(t)}</div></details>
    <details class="dr" data-pane="review"${open('review')}><summary>${dh('🧐', '검토 순서 · 검토관', 'p')}<small>${esc((t.review && t.review.stages || []).map(s => s.label).concat([(t.review && t.review.final && t.review.final.label) || '최종 승인']).join(' → '))}</small></summary><div class="db" data-rv></div></details>
    <details class="dr" data-pane="lists"${open('lists')}><summary>${dh('📋', '공통 목록', 'b')}<small>특별활동 ${(A.LISTS.activities || []).length} · 부모교육 ${(A.LISTS.parentEdu || []).length} · 비전트립 ${(A.LISTS.visions || []).length} · 캠프 ${(A.LISTS.camps || []).length}</small></summary><div class="db">${listsHTML(t)}</div></details>`}
    <details class="dr" data-pane="print"${open('print')}><summary>${dh('🖨', '출력 모양', 'g')}<small>${esc(printSummary())}</small></summary><div class="db" data-prt>${printPaneHTML()}</div></details>
    <details class="dr" data-pane="lang"${open('lang')}><summary>${dh('🌐', '영문판 · 용어 바꾸기 · 번역 담당', 'm')}<small>영문 학년 · 용어 표 · 번역 담당</small></summary><div class="db">${langHTML()}</div></details>
    ${importCardHTML()}`;
  const rv = el.querySelector('[data-rv]');
  if(rv){
    const R = JSON.parse(JSON.stringify(t.review || C.DEFAULT_REVIEW()));
    const secs2 = secs.concat(A.SUBS.some(x => x.grp && !x.removed) ? [C.GRP_SEC] : []);
    const draw = () => { rv.innerHTML = (A.RVM ? `<div class="nh-sec">🧐 <b>검토관 한눈에</b> <small>과목마다 누가 검토하는지 — 칸을 눌러 바꿔요</small></div>` + A.RVM.mapHTML(A, R, { edit: true }) + `<div class="nh-sec" style="margin-top:16px">🪜 <b>단계 · 기본 검토관</b> <small>단계를 더하거나 빼고, 과목에 따로 정하지 않았을 때의 검토관을 정해요</small></div>` : '') + reviewEditorHTML(R, secs2, false) + `<div class="frow" style="margin-top:12px"><button class="nh-btn p" data-st="saverv">💾 검토 순서 저장 · 모든 칸에 적용</button><span class="nh-desc" style="margin:0">이미 검토 중인 칸은 지금 단계를 그대로 두고 사람만 바뀌어요. «👥 조별 칸»(반이 섞인 칸)은 담임 검토를 건너뛰어요.</span></div>`;
      bindReviewEditor(rv, R, secs2, draw); if(A.RVM) A.RVM.bindMap(rv, A, R, { edit: true, redraw: draw, pickPeople }); rv.querySelector('[data-st="saverv"]').onclick = () => saveReview(R); };
    draw();
  }
  el.querySelectorAll('details[data-pane]').forEach(d => d.addEventListener('toggle', () => { if(d.open){ PANE = d.dataset.pane; paneSave(PANE); } else if(PANE === d.dataset.pane){ PANE = ''; paneSave(''); } }));
  bindSetup(el);
  bindImport(el);
  bindPrint(el);
  { const g = el.querySelector('[data-grp]'); if(g) GRP.bindPane(A, g, () => { PANE = 'cells'; rerender(); }); }
}

/* ── 학기 정보 ── */
function infoHTML(t){
  return `<div class="frow">
      <div class="fl" style="max-width:200px"><label>학기 이름</label><input class="nh-in" data-ti="name" value="${esc(t.name || '')}"></div>
      <div class="fl" style="max-width:170px"><label>시작</label><input class="nh-in" type="date" data-ti="start" value="${esc(t.start || '')}"></div>
      <div class="fl" style="max-width:170px"><label>끝</label><input class="nh-in" type="date" data-ti="end" value="${esc(t.end || '')}"></div>
      <div class="fl" style="max-width:170px"><label>상태</label><select class="nh-sel" data-ti="status"><option value="open"${t.status !== 'closed' ? ' selected' : ''}>진행 중</option><option value="closed"${t.status === 'closed' ? ' selected' : ''}>마감 (지난 학기)</option></select></div></div>
    <div class="frow">
      <div class="fl" style="max-width:190px"><label>입력 마감</label><input class="nh-in" type="date" data-td="entry" value="${esc((t.due || {}).entry || '')}"></div>
      <div class="fl" style="max-width:190px"><label>검토 마감</label><input class="nh-in" type="date" data-td="review" value="${esc((t.due || {}).review || '')}"></div>
      <div class="fl" style="max-width:190px"><label>최종 승인 마감</label><input class="nh-in" type="date" data-td="final" value="${esc((t.due || {}).final || '')}"></div></div>
    <button class="nh-btn p sm" data-st="saveinfo">💾 저장</button>`;
}
/* ── 반 · 담임 ── */
function secsHTML(t){
  return `<div class="nh-desc">나학평 담임을 바꾸면 그 반의 «담임 검토» 단계와 담임이 맡은 칸(출결 · 특별활동 …)의 담당도 함께 바뀔지 물어봐요.</div>
    <div class="nh-tw"><table class="nh-t"><thead><tr><th>반</th><th>학생</th><th>나학평 담임</th><th></th></tr></thead><tbody>${(t.sections || []).map(s => `<tr>
      <td><b>${esc(C.secLabel(s))}</b></td><td>${(s.students || []).length}명${outOf(s).length ? ` <span class="so-chip" title="이 학기 나학평을 쓰지 않는 학생 — «학생 보기 · 고치기»에서 다시 넣을 수 있어요">🚫 뺀 학생 ${outOf(s).length} · ${esc(outText(s))}</span>` : ''}</td>
      <td><select class="nh-sel" style="height:32px" data-shr="${esc(s.id)}">${hrOpts(s.hrUid)}</select></td>
      <td><button class="nh-btn xs" data-sstu="${esc(s.id)}">학생 보기 · 고치기</button></td></tr>`).join('')}</tbody></table></div>
    <div class="frow" style="margin-top:10px"><button class="nh-btn sm" data-st="resync">🔄 반편성에서 학생 다시 맞추기</button><button class="nh-btn sm" data-st="addsec">＋ 반 더하기</button></div>`;
}

/* ═══════════ v199 🧩 칸 한눈에 — «과목 × 반» 표 한 장 + 옆 창 (현우님 고름: 시안 A + C의 오른쪽) ═══════════
   · 줄 = 과목(같은 이름끼리) · 담임 칸 종류 / 세로줄 = 반(학년 순 · 부서로 묶음)
   · 칸을 눌러 여러 개 고름 · 과목 이름 = 그 줄 전체 · 반 이름 = 그 세로줄 전체 (부서를 골라 두면 그 부서만)
   · 고른 칸에 한 번에: 선생님 · 평가 방식 · 평가 틀 함께 쓰기 · 빼기 / 빈 자리 «＋» = 그 반에 칸 더하기(같은 과목 틀을 이어받음)
   · 부서 묶음은 학기 문서(nhpTerms.depts) — 기본 초등부 1~5 · 중등부 6~9 · 고등부 10~12 */
let CV = '', MX_SEL = new Set(), MX_FOC = '', MX_DEPT = '', MX_F = '', MX_TRASH = false, TR_F = '', TR_SEL = new Set();
const MX_NEW = {};      // 방금 만든 칸 — 목록에 아직 안 들어왔어도(곧 들어옴) 고른 채로 둠
const mxFresh = id => MX_NEW[id] && Date.now() - MX_NEW[id] < 8000;
const cvLoad = () => { try{ return localStorage.getItem('nhp_cv') || ''; }catch(e){ return ''; } };
const cvSave = v => { try{ localStorage.setItem('nhp_cv', v); }catch(e){} };
const DEPT_DEF = () => [{ id: 'd1', name: '초등부', from: 1, to: 5 }, { id: 'd2', name: '중등부', from: 6, to: 9 }, { id: 'd3', name: '고등부', from: 10, to: 12 }];
const deptsOf = t => (Array.isArray(t.depts) && t.depts.length ? t.depts : DEPT_DEF());
const deptOfSec = (t, sec) => deptsOf(t).find(d => Number(sec.gradeNo) >= Number(d.from) && Number(sec.gradeNo) <= Number(d.to)) || null;
const deptIdOf = (t, sec) => (deptOfSec(t, sec) || {}).id || '';
const noFrame = s => s.kind === 'subj' && ((((s.type || 'E') === 'E' || s.type === 'M') && !(((s.setup || {}).items) || []).length) || ((s.type === 'S' || s.type === 'M') && !C.scoreCols((s.setup || {}).score).length));
const noTch = s => !(s.teacherUids || []).length;
function mxModel(t){
  const secs = (t.sections || []).slice().sort((a, b) => (Number(a.gradeNo) || 99) - (Number(b.gradeNo) || 99));
  const groups = deptsOf(t).map(d => ({ d, secs: secs.filter(s => deptIdOf(t, s) === d.id) })).filter(g => g.secs.length);
  const rest = secs.filter(s => !deptOfSec(t, s)); if(rest.length) groups.push({ d: { id: '_', name: '그 밖' }, secs: rest });
  const live = A.SUBS.filter(s => !s.removed);
  const rows = [];
  ['hr', 'att', 'parent', 'vision', 'camp', 'act', 'book', 'serve'].forEach(k => {
    const cells = {}; live.filter(s => s.kind === k && !s.grp).forEach(s => { if(!cells[s.secId]) cells[s.secId] = s; });
    rows.push({ key: 'k:' + k, kind: k, name: C.KINDS[k].ko.split(' (')[0], icon: C.KINDS[k].icon, cells, grp: [], special: true });
  });
  const by = {};
  live.filter(s => s.kind === 'subj').forEach(s => {
    let key = 's:' + C.normKey(s.name);
    if(!s.grp){ let n = 2; while(by[key] && by[key].cells[s.secId]) key = 's:' + C.normKey(s.name) + '#' + (n++); }     // 한 반에 같은 이름이 둘이면 줄을 하나 더
    const r = (by[key] = by[key] || { key, kind: 'subj', name: s.name, cells: {}, grp: [], ord: 1e9 });
    if(s.grp) r.grp.push(s); else r.cells[s.secId] = s;
    r.ord = Math.min(r.ord, s.order || 100);
  });
  Object.values(by).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, 'ko')).forEach(r => rows.push(r));
  return { secs, groups, rows };
}
const mxRowOf = (M, id) => M.rows.find(r => Object.values(r.cells).some(s => s.id === id)) || null;
const nameLines = uids => { const n = names(uids); const lost = (uids || []).length - n.length; return n.map(x => `<span>${esc(x)}</span>`).join('') + (lost > 0 ? `<span class="q">외 ${lost}명 (명부에 없음)</span>` : ''); };
/* v247 👤 선생님별 보기 — 한 분을 고르고 표에서 칸을 눌러 넣고 빼기 (저장을 눌러야 반영) */
let MX_T = null, MX_TP = {};      // MX_T: null = 끔 · '' = 켰지만 아직 안 고름 · uid / MX_TP: 칸 → true(넣기) · false(빼기) (저장 전)
const tHas = (s, u) => !!u && (s.teacherUids || []).includes(u);
const tWant = s => (s.id in MX_TP ? MX_TP[s.id] : tHas(s, MX_T));
const tKnown = u => A.staffPick().some(p => p.uid === u);      // 나학평을 열 수 있는 분만 새로 넣을 수 있음 (명부에 없는 분은 빼기만)
const tSet = (s, v) => { if(!MX_T || s.state === 'done') return; if(v && !tHas(s, MX_T) && !tKnown(MX_T)){ A.toast('명부에 없거나 나학평이 닫힌 분은 새로 넣을 수 없어요 — 빼기만 돼요.', 'err'); return; } if(v === tHas(s, MX_T)) delete MX_TP[s.id]; else MX_TP[s.id] = v; };
const tClean = () => { Object.keys(MX_TP).forEach(id => { const s = A.subOf(id); if(!MX_T || !s || s.removed || s.grp || s.state === 'done' || MX_TP[id] === tHas(s, MX_T)) delete MX_TP[id]; }); };
const tName = u => A.staffName(u) || '(명부에 없는 분)';
const tCells = u => A.SUBS.filter(s => !s.removed && !s.grp && tHas(s, u));
function mxCellT(s){
  const lock = s.state === 'done'; const pend = !!MX_T && (s.id in MX_TP); const has = tHas(s, MX_T);
  const others = (s.teacherUids || []).filter(u => u !== MX_T); const on = names(others); const lost = others.length - on.length;
  const k = pend ? (MX_TP[s.id] ? 'ta' : 'td') : has ? 'th' : 'tn';
  const what = pend ? (MX_TP[s.id] ? '넣을 칸 (저장 전)' : '뺄 칸 (저장 전)') : has ? '맡고 있음' : '맡지 않음';
  return `<button class="mx-c tv ${k}${lock ? ' lk' : ''}" data-mxt1="${esc(s.id)}"${!MX_T || lock ? ' disabled' : ''} aria-pressed="${MX_T && tWant(s) ? 'true' : 'false'}" title="${esc(A.subLabel(s))} · ${esc(C.secLabel(A.secOf(s.secId)))}${MX_T ? ' — ' + esc(tName(MX_T)) + ' ' + what : ''}${lock ? ' · 승인되어 잠김' : ''}"><b>${!MX_T ? '' : pend ? `<span>${MX_TP[s.id] ? '＋' : '－'} ${esc(tName(MX_T))}</span>` : has ? `<span>${esc(tName(MX_T))}</span>` : ''}</b><small>${esc(on.join(', '))}${lost > 0 ? ` 외 ${lost}` : ''}${lock ? ' 🔒' : ''}</small></button>`;
}
function mxCellHTML(s){
  if(MX_T !== null) return mxCellT(s);
  const st = C.stateOf(s); const sel = MX_SEL.has(s.id);
  const nt = noTch(s), nf = noFrame(s);
  const sub = s.kind === 'subj' ? (nf ? '틀 없음' : `${C.shareOf(s, A.SUBS) ? '🔗 ' : ''}${(((s.setup || {}).items) || []).length ? '틀 ' + s.setup.items.length : (C.TYPES[s.type] || C.TYPES.E).short}`) : ((s.cnt && s.cnt.done) ? `${s.cnt.done}/${s.cnt.total}` : '');
  const dim = (MX_F === 'frame' && !nf) || (MX_F === 'tch' && !nt);
  return `<button class="mx-c${sel ? ' sel' : ''}${nt ? ' nt' : nf ? ' nf' : ''}${s.state !== 'draft' ? ' st-' + st.k : ''}${dim ? ' dim' : ''}${MX_FOC === s.id ? ' foc' : ''}" data-mxc="${esc(s.id)}" aria-pressed="${sel ? 'true' : 'false'}" title="${esc(A.subLabel(s))} · ${esc(C.secLabel(A.secOf(s.secId)))}${nt ? ' · 맡은 선생님 없음' : ' · ' + esc(names(s.teacherUids).join(', '))}${s.state !== 'draft' ? ' · ' + esc(st.ko) : ''}"><small>${esc(s.state !== 'draft' ? st.ko : nt ? '선생님 없음' : sub)}</small><b>${nt ? '<span>미정</span>' : nameLines(s.teacherUids)}</b></button>`;
}
function mxHTML(t){
  const M = mxModel(t);
  if(MX_DEPT && !M.groups.some(g => g.d.id === MX_DEPT)) MX_DEPT = '';
  const vis = M.groups.filter(g => !MX_DEPT || g.d.id === MX_DEPT);
  const vsecs = vis.flatMap(g => g.secs);
  const all = A.SUBS.filter(s => !s.removed && !s.grp);
  MX_SEL = new Set([...MX_SEL].filter(id => all.some(s => s.id === id) || mxFresh(id)));
  if(MX_FOC && !all.some(s => s.id === MX_FOC) && !mxFresh(MX_FOC)) MX_FOC = '';
  const subj = all.filter(s => s.kind === 'subj');
  if(MX_T !== null){ MX_F = ''; MX_SEL.clear(); tClean(); }
  const hit = s => MX_F === 'frame' ? noFrame(s) : MX_F === 'tch' ? noTch(s) : true;
  /* v253 담임 칸 · 공통은 «🗂 담임 칸 · 공통» 탭에서 — 여기는 교과만 (👤 선생님별 보기에서는 그 선생님이 맡은 모든 칸을 보려고 함께) */
  const rows = M.rows.filter(r => (!r.special || (MX_T !== null && Object.keys(r.cells).length)) && (!MX_F || vsecs.some(sec => r.cells[sec.id] && hit(r.cells[sec.id]))));
  { // 보이지 않는 칸(다른 부서 · 걸러진 줄)은 고른 것에서 뺀다 — 안 보이는 칸이 함께 바뀌지 않게
    const shown = new Set(); rows.forEach(r => vsecs.forEach(sec => { if(r.cells[sec.id]) shown.add(r.cells[sec.id].id); }));
    MX_SEL = new Set([...MX_SEL].filter(id => shown.has(id) || mxFresh(id)));
    if(MX_FOC && !shown.has(MX_FOC) && !mxFresh(MX_FOC)) MX_FOC = '';
    Object.keys(MX_TP).forEach(id => { if(!shown.has(id)) delete MX_TP[id]; });
  }
  const cols = `grid-template-columns:var(--mxn,150px) repeat(${Math.max(1, vsecs.length)},minmax(54px,1fr))`;
  const fbtn = (k, l, cur, attr) => `<button class="mx-f${cur === k ? ' on' : ''}" data-${attr}="${esc(k)}">${l}</button>`;
  const head = `<div class="mx-tool"><div class="mx-stat"><span>반 <b>${M.secs.length}</b></span><span>교과 칸 <b>${subj.length}</b></span><span>틀 준비 <b class="ok">${subj.filter(s => !noFrame(s)).length}</b> / ${subj.length}</span><span>선생님 없음 <b class="${subj.some(noTch) ? 'bad' : ''}">${subj.filter(noTch).length}</b></span></div>
      <span class="nh-sp"></span>${trashList().length || MX_TRASH ? `<button class="nh-btn sm tr-open${MX_TRASH ? ' on' : ''}" data-mxa="trash" aria-pressed="${MX_TRASH}" title="뺀 칸 — 선생님 · 평가 틀 · 학생 입력을 그대로 보관해요">🗑 뺀 칸 <b>${trashList().length}</b></button>` : ''}</div>
    <div class="mx-tool"><span class="mx-l">부서</span>${fbtn('', '전체', MX_DEPT, 'mxdept')}${M.groups.map(g => fbtn(g.d.id, `${esc(g.d.name)}${g.d.from ? ` ${esc(g.d.from)}~${esc(g.d.to)}` : ''}`, MX_DEPT, 'mxdept')).join('')}<button class="nh-btn xs ghost" data-mxa="depts">부서 묶음 고치기</button>
      <span class="nh-sp"></span><span class="mx-l">보기</span>${MX_T !== null ? '' : fbtn('', '모두', MX_F, 'mxf') + fbtn('frame', '틀 없는 칸만', MX_F, 'mxf') + fbtn('tch', '선생님 없는 칸만', MX_F, 'mxf')}<button class="mx-f tvb${MX_T !== null ? ' on' : ''}" data-mxa="tview" aria-pressed="${MX_T !== null}" title="선생님 한 분을 고르고, 표에서 칸을 눌러 넣고 빼요">👤 선생님별 보기</button></div>${MX_T !== null ? mxTHead() : ''}`;
  const grid = `<div class="mx-tw"><div class="mx-t" style="min-width:${120 + vsecs.length * 56}px">
      <div class="mx-r mx-h1" style="${cols}"><div class="mx-n">과목 · 칸</div>${vis.map(g => `<div class="mx-d" style="grid-column:span ${g.secs.length}">${esc(g.d.name)}</div>`).join('')}</div>
      <div class="mx-r mx-h2" style="${cols}"><div class="mx-n"></div>${vsecs.map(sec => `<button class="mx-col" data-mxcol="${esc(sec.id)}" title="${esc(C.secLabel(sec))} — 이 반 전체 고르기"><b>${esc(sec.gradeNo || '')}</b> ${esc(String(sec.name || '').replace(/반$/, ''))}</button>`).join('')}</div>
      ${rows.map((r, i) => { const n = vsecs.filter(sec => r.cells[sec.id]).length; const head2 = i === 0 || rows[i - 1].special !== r.special ? `<div class="mx-sub">${r.special ? '🗂 담임 칸 · 공통' : '📘 교과'}</div>` : '';
        const types = r.special ? '' : [...new Set(Object.values(r.cells).concat(r.grp).map(s => (C.TYPES[s.type] || C.TYPES.E).short))].join(' · ');
        return head2 + `<div class="mx-r${!n && !r.grp.length ? ' off' : ''}${i % 2 ? ' z' : ''}" style="${cols}"><button class="mx-n" data-mxrow="${esc(r.key)}" title="${MX_T !== null ? '이 줄 전체에 넣기 · 빼기' : '이 줄 전체 고르기'}"><span class="t">${r.icon ? esc(r.icon) + ' ' : ''}${esc(r.name)}</span><small>${r.special ? (n ? `${n}반` : '안 씀') : esc(types)}</small></button>
          ${r.grp.length && !n ? `<div class="mx-g" style="grid-column:span ${Math.max(1, vsecs.length)}">👥 조별 과목 — 조마다 칸 ${r.grp.length}개 («👥 조별 과목» 탭에서)</div>`
            : vsecs.map(sec => r.cells[sec.id] ? mxCellHTML(r.cells[sec.id]) : MX_T !== null ? '<span class="mx-c none" aria-hidden="true"></span>' : `<button class="mx-c add" data-mxadd="${esc(r.key)}|${esc(sec.id)}" title="${esc(r.name)} — ${esc(C.secLabel(sec))}에 칸 더하기" aria-label="${esc(r.name)} ${esc(C.secLabel(sec))}에 칸 더하기">＋</button>`).join('')}</div>`; }).join('') || '<div class="nh-empty">여기에 해당하는 칸이 없어요.</div>'}
    </div></div>`;
  return `<div class="mx-wrap"><div class="mx-main">${head}${grid}</div><aside class="mx-side${MX_TRASH ? ' tr' : ''}">${MX_TRASH ? trashHTML() : MX_T !== null ? mxTSide(M) : mxSideHTML(M)}</aside></div>${MX_T !== null ? mxTBar() : mxBarHTML(M)}`;
}
function mxSideHTML(M){
  const f = MX_FOC && A.subOf(MX_FOC); const r = f && mxRowOf(M, f.id);
  if(!f || !r) return `<div class="mx-hint"><b>칸을 누르면</b> 그 과목을 듣는 모든 반과 평가 틀이 여기에 보여요.<br><br>· 칸을 여러 개 누르면 함께 골라져요.<br>· <b>과목 이름</b>을 누르면 그 줄 전체, <b>반 이름</b>을 누르면 그 반 전체가 골라져요. 부서를 먼저 고르면 그 부서만요.<br>· 고른 뒤 아래 띠에서 선생님 · 평가 방식 · 평가 틀 함께 쓰기 · 빼기를 한 번에 해요.<br>· 빈 자리의 <b>＋</b>를 누르면 그 반에 칸이 생겨요 (같은 과목의 틀을 이어받아요).</div>`;
  const cells = M.secs.filter(sec => r.cells[sec.id]).map(sec => r.cells[sec.id]);
  const st = f.setup || {}; const items = st.items || []; const sc = C.scoreCols(st.score); const narr = (st.narr || []).filter(n => String(n.t || '').trim());
  const key = C.shareOf(f, A.SUBS);
  const frame = f.kind !== 'subj' ? '' : `<div class="mx-ft"><b>평가 틀</b> <small>${esc(C.secLabel(A.secOf(f.secId)))}${key ? ` · 🔗 ${C.shareMembers(key, A.SUBS).length}반 함께 씀` : ''}</small><span class="nh-sp"></span><button class="nh-btn xs" data-mxgo="s/${esc(f.id)}/set">틀 고치기 →</button></div>
      <div class="mx-fr">${items.length ? items.slice(0, 14).map((it, i) => `<div><i>${i + 1}</i><span>${it.g ? `<em>${esc(it.g)}</em> ` : ''}${esc(it.t || '')}</span></div>`).join('') + (items.length > 14 ? `<div><i></i><span>… 외 ${items.length - 14}항목</span></div>` : '') : (noFrame(f) ? '<div class="none">아직 평가 항목이 없어요.</div>' : '')}
        ${sc.length ? `<div class="x">시험: ${sc.map(c => esc(c.t || '(이름 없음)') + (Number(c.w) > 0 ? ` ${esc(c.w)}%` : '')).join(' · ')}</div>` : ''}${narr.length ? `<div class="x">서술 칸: ${narr.map(n => esc(n.t)).join(' · ')}</div>` : ''}</div>`;
  return `<div class="mx-st"><b>${r.icon ? esc(r.icon) + ' ' : ''}${esc(r.name)}</b>${f.kind === 'subj' ? ` <span class="ch type">${esc((C.TYPES[f.type] || C.TYPES.E).short)}</span>` : ''}<small>${cells.length}개 반</small></div>
    <div class="mx-ls">${cells.map(s => { const sec = A.secOf(s.secId); const k2 = C.shareOf(s, A.SUBS);
      return `<button class="mx-li${MX_SEL.has(s.id) ? ' sel' : ''}${s.id === f.id ? ' foc' : ''}" data-mxpick="${esc(s.id)}"><span class="cb">${MX_SEL.has(s.id) ? '✓' : ''}</span><span class="a"><b>${esc(sec ? `${sec.gradeNo || ''}학년 ${sec.name}` : '')}</b><small>${noTch(s) ? '<em class="bad">선생님 없음</em>' : esc(names(s.teacherUids).join(', '))}</small></span><span class="b">${s.kind === 'subj' ? (noFrame(s) ? '<em class="warn">틀 없음</em>' : `${k2 ? '🔗 ' : ''}${((s.setup || {}).items || []).length ? ((s.setup || {}).items || []).length + '항목' : '준비됨'}`) : ''}<small>${esc(C.stateOf(s).ko)}</small></span></button>`; }).join('')}</div>
    <div class="frow" style="margin:8px 0 12px"><button class="nh-btn xs" data-mxrow="${esc(r.key)}">이 줄 전체 고르기</button><button class="nh-btn xs" data-mxgo="s/${esc(f.id)}/in">입력 화면 열기 →</button></div>
    ${frame}`;
}
function tPeople(){      // 묶음별 선생님 + 칸에 남아 있지만 명부에 없거나 나학평이 닫힌 분
  const G = tGroups(A.TERM); const known = new Set(G.people.map(p => p.uid));
  const lost = [...new Set(A.SUBS.filter(s => !s.removed && !s.grp).flatMap(s => s.teacherUids || []))].filter(u => !known.has(u));
  const groups = G.groups.map(g => ({ name: g.name, people: g.people.map(p => ({ uid: p.uid, name: p.name })) }));
  if(lost.length) groups.push({ name: '⚠ 명부에 없거나 닫힌 분', people: lost.map(u => ({ uid: u, name: tName(u) })) });
  return groups;
}
function mxTHead(){
  const groups = tPeople();
  return `<div class="mx-tool mx-tvh"><span class="mx-l">선생님</span><select class="nh-sel" data-mxtsel aria-label="선생님 고르기"><option value="">— 선생님을 골라 주세요 —</option>${groups.map(g => `<optgroup label="${esc(g.name)}">${g.people.map(p => `<option value="${esc(p.uid)}"${MX_T === p.uid ? ' selected' : ''}>${esc(p.name)} (${tCells(p.uid).length}칸)</option>`).join('')}</optgroup>`).join('')}</select>
      <span class="tv-lg"><i class="th"></i>맡은 칸 <i class="ta"></i>넣을 칸 <i class="td"></i>뺄 칸</span><span class="nh-desc" style="margin:0">칸을 누르면 넣고, 다시 누르면 빼요 · 과목 · 반 이름을 누르면 그 줄 전체 · <b>«저장»을 눌러야 바뀌어요</b></span></div>`;
}
function mxTSide(M){
  const groups = tPeople();
  let top = `<div class="mx-hint"><b>선생님을 고르면</b> 그분이 맡은 칸이 표에 초록으로 켜져요.<br>칸을 눌러 넣고 빼고, 아래 띠의 <b>«저장»</b>을 눌러 주세요.</div>`;
  if(MX_T){
    const mine2 = tCells(MX_T); const by = [];
    M.rows.forEach(r => { const L = M.secs.filter(sec => r.cells[sec.id] && tHas(r.cells[sec.id], MX_T)); if(L.length) by.push({ r, L }); });
    const grpN = A.SUBS.filter(s => !s.removed && s.grp && tHas(s, MX_T)).length;
    top = `<div class="mx-st"><b>👤 ${esc(tName(MX_T))}</b><small>맡은 칸 ${mine2.length}</small></div>
      <div class="tv-my">${by.map(x => `<div><b>${x.r.icon ? esc(x.r.icon) + ' ' : ''}${esc(x.r.name)}</b><span>${x.L.map(sec => `${esc(sec.gradeNo || '')} ${esc(String(sec.name || '').replace(/반$/, ''))}`).join(' · ')}</span></div>`).join('') || '<div class="none">아직 맡은 칸이 없어요.</div>'}${grpN ? `<div class="none">＋ 조별 과목 ${grpN}칸 (아래 «조별 과목»에서 고쳐요)</div>` : ''}</div>`;
  }
  return top + `<div class="mx-ft" style="margin-top:12px"><b>선생님 고르기</b><small>이름 옆 숫자 = 맡은 칸</small></div>
    <div class="tv-pl">${groups.map(g => `<div class="tv-g">${esc(g.name)}</div><div class="tv-ps">${g.people.map(p => `<button class="tv-p${MX_T === p.uid ? ' on' : ''}" data-mxtpick="${esc(p.uid)}" aria-pressed="${MX_T === p.uid}">${esc(p.name)} <small>${tCells(p.uid).length}</small></button>`).join('')}</div>`).join('')}</div>`;
}
function mxTBar(){
  const ids = Object.keys(MX_TP); if(!MX_T || !ids.length) return '';
  const a = ids.filter(id => MX_TP[id]).length, d = ids.length - a;
  return `<div class="mx-bar"><b>${esc(tName(MX_T))} 선생님</b><span class="w">${[a ? `넣기 ${a}칸` : '', d ? `빼기 ${d}칸` : ''].filter(Boolean).join(' · ')} — 아직 저장 전</span><span class="nh-sp"></span><button class="x" data-mxa="tundo">되돌리기</button><button class="gold" data-mxa="tsave">저장</button></div>`;
}
const tDirty = () => { tClean(); return Object.keys(MX_TP).length; };
async function tLeaveOk(){      // 저장 안 한 것이 있으면 물어봄
  const n = tDirty(); if(!n) return true;
  if(!(await A.confirm('저장하지 않은 것이 있어요', `<b>${esc(tName(MX_T))}</b> 선생님 — 넣고 뺀 <b>${n}칸</b>을 아직 저장하지 않았어요. 버리고 넘어갈까요?`, '버리고 넘어가기', true))) return false;
  MX_TP = {}; return true;
}
async function mxTSave(){
  const u = MX_T; tClean(); const todo = Object.keys(MX_TP).map(id => ({ s: A.subOf(id), v: MX_TP[id] })).filter(x => x.s); if(!u || !todo.length) return;
  const none = todo.filter(x => !x.v && (x.s.teacherUids || []).every(t => t === u)).length;
  if(none && !(await A.confirm('맡은 선생님이 없게 되는 칸', `이대로 하면 <b>${none}칸</b>은 맡은 선생님이 없게 돼요 (표에 «미정»으로 보여요). 계속할까요?`, '계속', true))) return;
  const want = {}; todo.forEach(x => { want[x.s.id] = x.v; });
  const res = await mxEach(todo.map(x => x.s), s => { const cur = s.teacherUids || []; const v = want[s.id];
    const nx = v ? (cur.includes(u) ? null : cur.concat([u])) : (cur.includes(u) ? cur.filter(t => t !== u) : null);
    if(!nx) return null; return A.saveSub(s.id, { teacherUids: nx, turn: C.turnOf(Object.assign({}, s, { teacherUids: nx })) }); }, '선생님을 바꾸는 중…');
  MX_TP = {};
  try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
  A.toast(`${tName(u)} 선생님 — ${res.n}칸을 바꿨어요 ✓${res.bad ? ` · ${res.bad}칸은 못 바꿈` : ''} — 되돌리려면 ⏱ 설정 타임머신`, res.bad ? 'err' : ''); PANE = 'cells'; rerender();
}
function mxBarHTML(M){
  const sel = [...MX_SEL].map(id => A.subOf(id)).filter(s => s && !s.removed && !s.grp);
  if(!sel.length) return '';
  const rs = [...new Set(sel.map(s => (mxRowOf(M, s.id) || {}).name).filter(Boolean))];
  const nSubj = sel.filter(s => s.kind === 'subj').length;
  return `<div class="mx-bar"><b>${sel.length}칸 고름</b><span class="w">${esc(rs.slice(0, 3).join(' · '))}${rs.length > 3 ? ` 외 ${rs.length - 3}` : ''}</span><span class="nh-sp"></span>
    <button class="hr" data-mxa="hr" title="고른 칸마다 그 반의 나학평 담임 선생님이 맡아요">🏫 각 반 담임으로</button><button data-mxa="tch" title="고른 칸의 지금 선생님을 보면서 넣고 빼요">👥 맡은 선생님</button><button class="nm" data-mxa="name"${nSubj ? '' : ' disabled'} title="고른 교과 칸의 과목 이름을 한 번에 바꿔요">🏷 이름 바꾸기</button><button data-mxa="type"${nSubj ? '' : ' disabled'}>평가 방식</button><button class="gold" data-mxa="share"${nSubj >= 2 ? '' : ' disabled'} title="고른 교과 칸들이 한 평가 틀을 함께 써요">평가 틀 함께 쓰기</button>
    ${sel.length === 1 ? `<button data-mxgo="s/${esc(sel[0].id)}/${sel[0].kind === 'subj' ? 'set' : 'in'}">칸 열기</button>` : ''}<button class="del" data-mxa="del">칸 빼기</button><button class="x" data-mxa="clear" aria-label="고르기 풀기">고르기 풀기</button></div>`;
}
function mxDraw(){
  const box = document.getElementById('mx-root'); if(!box || !A.TERM) return;
  const tw = box.querySelector('.mx-tw'); const x = tw ? tw.scrollLeft : 0, y = window.scrollY;
  const f = document.activeElement; let back = '';
  if(f && box.contains(f)){ const k = ['mxc', 'mxt1', 'mxtpick', 'mxtsel', 'mxrow', 'mxcol', 'mxpick', 'mxadd', 'mxdept', 'mxf', 'mxa', 'trf', 'trpick', 'trback'].find(k2 => k2 in f.dataset); if(k) back = `[data-${k}="${CSS.escape(f.dataset[k])}"]`; }
  box.innerHTML = mxHTML(A.TERM);
  if(back){ const el = box.querySelector(back); if(el) el.focus({ preventScroll: true }); }
  const tw2 = box.querySelector('.mx-tw'); if(tw2) tw2.scrollLeft = x; window.scrollTo(0, y);
}
const mxLockedOut = L => { const ok = L.filter(s => s.state !== 'done'); return { ok, locked: L.length - ok.length }; };
async function mxEach(list, fn, label){
  window.showLoading && showLoading(label || '바꾸는 중…'); let n = 0, bad = 0;
  try{ for(const s0 of list){
    const s = A.subOf(s0.id);                         // 창을 열어 둔 사이 바뀌었을 수 있어 — 지금 모습으로 (그새 빠졌거나 승인된 칸은 건너뜀)
    if(!s || s.removed || s.state === 'done'){ bad++; continue; }
    try{ mine(); await fn(s); n++; }catch(e){ bad++; console.warn('칸 한꺼번에', s.id, e); } } }
  finally{ window.hideLoading && hideLoading(); }
  return { n, bad };
}
function mxBind(el){
  const box = el.querySelector('#mx-root'); if(!box) return;
  box.onchange = async e => { const x = e.target; if(!x || !('mxtsel' in x.dataset)) return;
    if(x.value !== MX_T && await tLeaveOk()){ MX_T = x.value; MX_TP = {}; } mxDraw(); };
  box.onclick = async e => {
    const b = e.target.closest('button'); if(!b || !box.contains(b)) return;
    const d = b.dataset; const t = A.TERM; const M = mxModel(t);
    if(d.st) return;                                   // 시간표 · 지난 학기 — 아래 공통 처리로
    e.stopPropagation();
    const vsecs = M.groups.filter(g => !MX_DEPT || g.d.id === MX_DEPT).flatMap(g => g.secs);
    const toggleAll = ids => { if(!ids.length) return; const all = ids.every(id => MX_SEL.has(id)); ids.forEach(id => { if(all) MX_SEL.delete(id); else MX_SEL.add(id); }); if(!all) MX_FOC = MX_FOC && ids.includes(MX_FOC) ? MX_FOC : ids[0]; };
    if(MX_T !== null){      // 👤 선생님별 보기 — 칸 · 줄 · 반을 누르면 그 선생님을 넣고 뺌 (저장 전)
      const flip = L => { let ok = L.filter(s => s.state !== 'done'); if(!tKnown(MX_T)) ok = ok.filter(s => tHas(s, MX_T)); if(!MX_T || !ok.length) return; const all = ok.every(tWant); ok.forEach(s => tSet(s, !all)); };
      if(d.mxt1){ const s = A.subOf(d.mxt1); if(s) tSet(s, !tWant(s)); return mxDraw(); }
      if(d.mxtpick){ if(d.mxtpick !== MX_T && await tLeaveOk()){ MX_T = d.mxtpick; MX_TP = {}; } return mxDraw(); }
      if(d.mxrow){ const r = M.rows.find(x => x.key === d.mxrow); if(r) flip(vsecs.filter(sec => r.cells[sec.id]).map(sec => r.cells[sec.id])); return mxDraw(); }
      if(d.mxcol){ flip(M.rows.map(r => r.cells[d.mxcol]).filter(Boolean)); return mxDraw(); }
      if(d.mxa === 'tundo'){ MX_TP = {}; return mxDraw(); }
      if(d.mxa === 'tsave') return mxTSave();
      if(d.mxa === 'tview'){ if(await tLeaveOk()){ MX_T = null; MX_TP = {}; } return mxDraw(); }
      if('mxdept' in d && d.mxdept !== MX_DEPT && !(await tLeaveOk())) return mxDraw();
      if(d.mxa === 'trash' && !(await tLeaveOk())) return;
      if(d.mxa === 'trash'){ MX_T = null; MX_TP = {}; }
    }
    if(d.mxa === 'tview'){ MX_T = ''; MX_TP = {}; MX_TRASH = false; MX_SEL.clear(); return mxDraw(); }
    if('mxdept' in d){ MX_DEPT = d.mxdept; return mxDraw(); }
    if('mxf' in d){ MX_F = d.mxf; return mxDraw(); }
    if(d.mxc){ if(MX_SEL.has(d.mxc)) MX_SEL.delete(d.mxc); else MX_SEL.add(d.mxc); MX_FOC = d.mxc; return mxDraw(); }
    if(d.mxpick){ if(MX_SEL.has(d.mxpick)) MX_SEL.delete(d.mxpick); else MX_SEL.add(d.mxpick); MX_FOC = d.mxpick; return mxDraw(); }
    const hit = s => MX_F === 'frame' ? noFrame(s) : MX_F === 'tch' ? noTch(s) : true;      // «~만» 보기에서는 그 칸들만 골라짐 (흐린 칸 · 숨은 줄은 빼고)
    if(d.mxrow){ const r = M.rows.find(x => x.key === d.mxrow); if(r) toggleAll(vsecs.filter(sec => r.cells[sec.id] && hit(r.cells[sec.id])).map(sec => r.cells[sec.id].id)); return mxDraw(); }
    if(d.mxcol){ toggleAll(M.rows.map(r => r.cells[d.mxcol]).filter(x => x && hit(x)).map(s => s.id)); return mxDraw(); }
    if(d.mxgo){ A.go(d.mxgo); return; }
    if(d.mxadd){ const i = d.mxadd.lastIndexOf('|'); return mxAdd(M.rows.find(x => x.key === d.mxadd.slice(0, i)), A.secOf(d.mxadd.slice(i + 1))); }
    const sel = [...MX_SEL].map(id => A.subOf(id)).filter(s => s && !s.removed && !s.grp);
    if(d.mxa === 'clear'){ MX_SEL.clear(); return mxDraw(); }
    if(d.mxa === 'trash'){ MX_TRASH = !MX_TRASH; TR_SEL.clear(); return mxDraw(); }
    if('trf' in d){ TR_F = d.trf; return mxDraw(); }
    if(d.trpick){ if(TR_SEL.has(d.trpick)) TR_SEL.delete(d.trpick); else TR_SEL.add(d.trpick); return mxDraw(); }
    if(d.trback) return trashBack(d.trback === '*' ? [...TR_SEL] : [d.trback]);
    if(d.mxa === 'depts') return mxDepts();
    if(d.mxa === 'tch') return mxTeachers(sel);
    if(d.mxa === 'hr') return mxHr(sel);
    if(d.mxa === 'type') return mxType(sel.filter(s => s.kind === 'subj'));
    if(d.mxa === 'name') return mxRename(sel.filter(s => s.kind === 'subj'));
    if(d.mxa === 'share') return mxShare(sel.filter(s => s.kind === 'subj'));
    if(d.mxa === 'del') return mxDel(sel);
  };
}
/* ── v222 선생님 묶음 — 부서(초등 · 중등 · 고등)마다: 그 부서 반의 담임 + 그 부서 칸을 맡은 선생님 · 손으로 옮긴 것(학기 문서 staffDept)이 먼저 ── */
function tGroups(t){
  const depts = deptsOf(t).filter(d => (t.sections || []).some(sec => deptIdOf(t, sec) === d.id));
  const man = t.staffDept || {}; const sc = {}, hr = {};
  const bump = (u, d, n) => { if(!u) return; sc[u] = sc[u] || {}; sc[u][d] = (sc[u][d] || 0) + n; };
  (t.sections || []).forEach(sec => { const d = deptIdOf(t, sec) || '_'; if(sec.hrUid){ (hr[sec.hrUid] = hr[sec.hrUid] || []).push(Number(sec.gradeNo) || 0); bump(sec.hrUid, d, 100); } });
  A.SUBS.filter(s => !s.removed && !s.grp).forEach(s => { const sec = A.secOf(s.secId); if(!sec) return; const d = deptIdOf(t, sec) || '_'; (s.teacherUids || []).forEach(u => bump(u, d, 1)); });
  const ids = new Set(depts.map(d => d.id));
  const hand = u => !!(man[u] && (ids.has(man[u]) || man[u] === '_'));
  const deptOf = u => { if(hand(u)) return man[u]; const o = sc[u] || {}; const best = Object.keys(o).filter(k => ids.has(k)).sort((x, y) => o[y] - o[x])[0]; return best || '_'; };
  const role = s => { const g = (hr[s.uid] || []).slice().sort((x, y) => x - y); const base = g.length ? `담임 ${g.join(' · ')}` : [s.role === 'partner' ? '협력' : '', s.position || ''].filter(Boolean).join(' '); return (base + (otherOrg(s) ? ' 그루터기' : '')).trim(); };
  const people = A.staffPick().map(s => ({ uid: s.uid, name: s.name || '', role: role(s), hr: !!(hr[s.uid] || []).length, dept: deptOf(s.uid), hand: hand(s.uid) }));
  const groups = depts.map(d => ({ id: d.id, name: d.name, sub: `${d.from}~${d.to}학년`, people: people.filter(p => p.dept === d.id) })).concat([{ id: '_', name: '그 밖', sub: '부서에 들지 않은 선생님', people: people.filter(p => p.dept === '_') }]);
  return { depts, groups: groups.filter(g => g.people.length), people };
}
/* ── v247 👥 맡은 선생님 — 왼쪽: 고른 칸의 지금 선생님(저장 전 미리 보기) · 오른쪽: 체크로 넣고 빼기 ──
   체크 = 고른 칸 모두 · ▬ = 일부 칸만 · 빈 칸 = 없음. 저장은 «처음 모습에서 넣은 사람 · 뺀 사람»만 지금 명단에 반영 (그새 다른 분이 고친 것을 덮지 않게) */
const tchDelta = (orig, want) => ({ add: want.filter(u => !orig.includes(u)), del: orig.filter(u => !want.includes(u)) });
const tchApply = (cur, dl) => cur.filter(u => !dl.del.includes(u)).concat(dl.add.filter(u => !cur.includes(u)));
const tchSame = (a, b) => a.length === b.length && a.every((u, i) => u === b[i]);
async function mxTeachers(sel){
  const { ok, locked } = mxLockedOut(sel); if(!ok.length) return A.toast('고른 칸이 모두 승인되어 잠겨 있어요.', 'err');
  let G = tGroups(A.TERM); let q = '', edit = false;
  const M = mxModel(A.TERM); const rowName = s => (mxRowOf(M, s.id) || {}).name || A.subLabel(s);
  const oneRow = new Set(ok.map(rowName)).size === 1;
  const secNo = s => { const sec = A.secOf(s.secId); return sec ? (Number(sec.gradeNo) || 99) : 99; };
  ok.sort((x, y) => (oneRow ? 0 : String(rowName(x)).localeCompare(String(rowName(y)), 'ko')) || secNo(x) - secNo(y));
  const orig = {}, want = {}; ok.forEach(s => { orig[s.id] = (s.teacherUids || []).slice(); want[s.id] = orig[s.id].slice(); });
  const hrOf = s => { const sec = A.secOf(s.secId); return (sec && sec.hrUid) || ''; };
  const held = u => ok.filter(s => want[s.id].includes(u)).length;
  const closed = [...new Set(ok.flatMap(s => orig[s.id]))].filter(u => !G.people.some(p => p.uid === u));      // 나학평이 닫혔거나 명부에 없는 분 — 빼기 쉽게 따로
  const putAll = (u, on) => ok.forEach(s => { const w = want[s.id]; const i = w.indexOf(u);
    if(on && i < 0){ const o = orig[s.id]; if(o.includes(u)) want[s.id] = o.filter(x => x === u || w.includes(x)).concat(w.filter(x => !o.includes(x))); else w.push(u); }
    if(!on && i >= 0) w.splice(i, 1); });
  const m = A.modal(`${oneRow ? esc(rowName(ok[0])) + ' · ' : ''}${ok.length}칸 — 맡은 선생님`, `<div class="tp tp2">
      <div class="tp-cur"><div class="tp-ch"><b>고른 칸 — 지금 맡은 선생님</b><small>× 를 누르면 그 칸에서만 빠져요</small></div><div class="tp-cl" data-cur></div></div>
      <div class="tp-pk">
        <div class="tp-row tp-find"><span class="tp-l">찾기</span><input class="nh-in" data-q placeholder="이름 찾기" aria-label="이름 찾기" style="flex:1;min-width:120px"><button class="nh-btn sm" data-ed></button></div>
        <div class="tp-row tp-qk"><span class="tp-l">한 번에</span><button class="nh-btn xs" data-qk="hr" title="고른 칸마다 그 반의 담임 선생님만 남겨요">🏫 각 반 담임만</button><button class="nh-btn xs" data-qk="hrp" title="지금 선생님은 그대로 두고 그 반 담임을 더해요">＋ 각 반 담임 더하기</button><button class="nh-btn xs ghost" data-qk="none">모두 비우기</button><button class="nh-btn xs ghost" data-qk="reset">처음으로</button></div>
        <div class="nh-desc" style="margin:0">☑ 고른 칸 모두 · ▬ 일부 칸만 · ☐ 없음 — 누르면 <b>모든 칸에 넣고</b>, 다시 누르면 <b>모든 칸에서 빼요</b>. 나학평을 열 수 있는 선생님만 나와요.</div>
        <div data-list class="tp-list"></div></div>
      <div class="tp-pre" data-pre aria-live="polite"></div></div>`,
    `<span class="nh-desc" data-n style="margin:0 auto 0 0"></span><button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok></button>`, 'wide');
  const $ = k => m.box.querySelector(k);
  const vis = p => !q || p.name.includes(q);
  const changed = () => ok.filter(s => { const dl = tchDelta(orig[s.id], want[s.id]); return dl.add.length + dl.del.length > 0; });
  const pre = () => {
    const P = changed(); let a = 0, d = 0; P.forEach(s => { const dl = tchDelta(orig[s.id], want[s.id]); a += dl.add.length; d += dl.del.length; });
    const none = P.filter(s => !want[s.id].length).length;
    $('[data-n]').textContent = P.length ? `바뀌는 칸 ${P.length}` : '바뀐 것 없음';
    const b = $('[data-ok]'); b.textContent = P.length ? `${P.length}칸 저장` : '저장'; b.disabled = edit || !P.length;
    $('[data-pre]').innerHTML = edit ? '묶음을 옮기면 바로 저장돼요 (이 학기에만 · 평가 내용에는 영향이 없어요).'
      : !P.length ? '선생님을 체크하거나, 고른 칸의 이름 옆 ×를 눌러 주세요. «저장»을 눌러야 바뀌어요.'
      : `<b>이렇게 바뀌어요</b> ${ok.length}칸 중 <b>${P.length}칸</b>${a ? ` · 넣기 ${a}` : ''}${d ? ` · 빼기 ${d}` : ''}${none ? ` · <b class="bad">${none}칸은 맡은 선생님이 없게 돼요</b>` : ''}${locked ? ` · 승인되어 잠긴 ${locked}칸은 건드리지 않음` : ''}`;
  };
  const drawCur = () => {
    $('[data-cur]').innerHTML = ok.map((s, i) => { const o = orig[s.id], w = want[s.id]; const gone = o.filter(u => !w.includes(u));
      const chips = w.map(u => `<button class="tp-chip${o.includes(u) ? '' : ' a'}" data-rm="${i}|${esc(u)}" title="${esc(tName(u))} — 이 칸에서 빼기" aria-label="${esc(tName(u))} 이 칸에서 빼기">${o.includes(u) ? '' : '＋ '}${esc(tName(u))} <i>×</i></button>`).join('')
        + gone.map(u => `<button class="tp-chip d" data-back="${i}|${esc(u)}" title="${esc(tName(u))} — 다시 넣기" aria-label="${esc(tName(u))} 다시 넣기"><s>${esc(tName(u))}</s> <i>↩</i></button>`).join('');
      return `<div class="tp-c${gone.length || w.some(u => !o.includes(u)) ? ' ch' : ''}"><b>${oneRow ? '' : `<small>${esc(rowName(s))}</small>`}${esc(C.secLabel(A.secOf(s.secId)) || '')}</b><span>${chips || ''}${w.length ? '' : '<em class="bad">선생님 없음</em>'}</span></div>`; }).join('')
      + (locked ? `<div class="tp-c lk"><b>🔒 잠긴 칸</b><span>승인된 ${locked}칸은 여기서 고칠 수 없어요</span></div>` : '');
  };
  const marks = () => { m.box.querySelectorAll('.tp-p input[type=checkbox]').forEach(c => { const n = held(c.value); c.checked = n === ok.length; c.indeterminate = n > 0 && n < ok.length;
      const l = c.closest('.tp-p'); l.classList.toggle('on', n > 0); const i = l.querySelector('i'); if(i){ i.textContent = n ? `${n}/${ok.length}칸` : ''; i.hidden = !n; } });
    m.box.querySelectorAll('[data-gall]').forEach(c => { const g = G.groups.find(y => y.id === c.dataset.gall); const P = g ? g.people.filter(vis) : []; const ns = P.map(p => held(p.uid));
      c.checked = !!P.length && ns.every(n => n === ok.length); c.indeterminate = !c.checked && ns.some(n => n > 0); }); };
  const sync = () => { drawCur(); marks(); pre(); };
  const draw = () => {
    $('[data-ed]').textContent = edit ? '✓ 묶음 고치기 끝' : '묶음 고치기'; $('[data-ed]').classList.toggle('g', edit);
    m.box.querySelectorAll('[data-qk]').forEach(b => { b.disabled = edit; });
    const opt = cur => G.depts.map(d => `<option value="${esc(d.id)}"${cur === d.id ? ' selected' : ''}>${esc(d.name)}</option>`).join('') + `<option value="_"${cur === '_' ? ' selected' : ''}>그 밖</option>`;
    const row = p => edit ? `<label class="tp-p ed"><span class="nm">${esc(p.name)}</span><select class="nh-sel" data-dept="${esc(p.uid)}" aria-label="${esc(p.name)} 묶음">${opt(p.dept)}</select></label>`
        : `<label class="tp-p"><input type="checkbox" value="${esc(p.uid)}"><span class="nm">${esc(p.name)}</span><small>${esc(p.role)}</small><i hidden></i></label>`;
    $('[data-list]').innerHTML = (G.groups.map(g => { const P = g.people.filter(vis); if(!P.length) return '';
      const nHr = g.people.filter(p => p.hr).length;
      return `<section class="tp-g"><div class="tp-gh"><label><input type="checkbox" data-gall="${esc(g.id)}"${edit ? ' disabled' : ''}><b>${esc(g.name)}</b></label><small>${esc(g.sub)} · ${g.people.length}명${nHr ? ` · 담임 ${nHr}` : ''}</small><span class="nh-sp"></span>
          ${edit ? '' : `${nHr ? `<button class="nh-btn xs" data-ghr="${esc(g.id)}" aria-label="${esc(g.name)} 담임만 모든 칸에">담임만</button>` : ''}<button class="nh-btn xs" data-gset="${esc(g.id)}" aria-label="${esc(g.name)} 모두 넣기">모두</button><button class="nh-btn xs ghost" data-gclr="${esc(g.id)}" aria-label="${esc(g.name)} 모두 빼기">빼기</button>`}</div>
        <div class="tp-ps">${P.map(row).join('')}</div></section>`; }).join('')
      + (closed.length && !edit ? `<section class="tp-g"><div class="tp-gh"><b>⚠ 나학평이 닫혔거나 명부에 없는 분</b><small>고른 칸에 남아 있어요 — 누르면 모든 칸에서 빠져요 (새로 넣을 수는 없어요)</small></div><div class="tp-ps">${closed.map(u => `<label class="tp-p"><input type="checkbox" value="${esc(u)}"><span class="nm">${esc(tName(u))}</span><i hidden></i></label>`).join('')}</div></section>` : ''))
      || '<div class="nh-empty">찾는 이름이 없어요.</div>';
    sync();
  };
  m.box.addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; const d = b.dataset;
    if(d.rm || d.back){ const v = d.rm || d.back; const k = v.indexOf('|'); const s = ok[Number(v.slice(0, k))]; const u = v.slice(k + 1); if(!s) return;
      if(d.rm) want[s.id] = want[s.id].filter(x => x !== u); else { const o = orig[s.id], w = want[s.id]; want[s.id] = o.filter(x => x === u || w.includes(x)).concat(w.filter(x => !o.includes(x))); }
      return sync(); }
    if(d.qk){ ok.forEach(s => { const h = hrOf(s);
        if(d.qk === 'hr'){ if(h) want[s.id] = [h]; } else if(d.qk === 'hrp'){ if(h && !want[s.id].includes(h)) want[s.id].push(h); } else if(d.qk === 'none') want[s.id] = []; else want[s.id] = orig[s.id].slice(); });
      if((d.qk === 'hr' || d.qk === 'hrp') && ok.some(s => !hrOf(s))) A.toast(`담임이 없는 반 ${ok.filter(s => !hrOf(s)).length}칸은 그대로 두었어요.`);
      return sync(); }
    const g = G.groups.find(x => x.id === (d.ghr || d.gset || d.gclr));
    if(d.ghr && g){ g.people.forEach(p => putAll(p.uid, false)); g.people.filter(p => p.hr && vis(p)).forEach(p => putAll(p.uid, true)); return sync(); }
    if(d.gset && g){ g.people.filter(vis).forEach(p => putAll(p.uid, true)); return sync(); }
    if(d.gclr && g){ g.people.forEach(p => putAll(p.uid, false)); return sync(); }
    if('ed' in d){ edit = !edit; return draw(); } });
  m.box.addEventListener('change', async e => { const x = e.target;
    if(x.dataset.gall){ const g = G.groups.find(y => y.id === x.dataset.gall); if(g) g.people.filter(vis).forEach(p => putAll(p.uid, x.checked)); return sync(); }
    if(x.dataset.dept){ const man = Object.assign({}, A.TERM.staffDept || {}); man[x.dataset.dept] = x.value;
      if(await saveTerm({ staffDept: man })){ G = tGroups(A.TERM); draw(); } return; }
    if(x.type === 'checkbox' && x.value){ putAll(x.value, x.checked && !closed.includes(x.value)); sync(); } });      // 명부에 없는 분은 빼기만 (새로 넣지 않음)
  $('[data-q]').addEventListener('input', e => { q = e.target.value.trim(); draw(); });
  $('[data-c]').onclick = () => m.close();
  $('[data-ok]').onclick = async () => {
    const P = changed(); if(!P.length) return;
    const none = P.filter(s => !want[s.id].length).length;
    if(none && !(await A.confirm('맡은 선생님이 없게 되는 칸', `이대로 하면 <b>${none}칸</b>은 맡은 선생님이 없게 돼요 (표에 «미정»으로 보여요). 계속할까요?`, '계속', true))) return;
    m.close();
    const res = await mxEach(P, s => { const cur = s.teacherUids || []; const nx = tchApply(cur, tchDelta(orig[s.id], want[s.id])); if(tchSame(cur, nx)) return null;
      return A.saveSub(s.id, { teacherUids: nx, turn: C.turnOf(Object.assign({}, s, { teacherUids: nx })) }); }, '선생님을 바꾸는 중…');
    try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
    A.toast(`${res.n}칸의 맡은 선생님을 바꿨어요 ✓${res.bad ? ` · ${res.bad}칸은 못 바꿈` : ''} — 되돌리려면 ⏱ 설정 타임머신`, res.bad ? 'err' : ''); PANE = 'cells'; rerender();
  };
  draw();
}
/* ── v222 🏫 각 반 담임으로 — 고른 칸마다 그 반의 나학평 담임이 맡음 ── */
async function mxHr(sel){
  const { ok, locked } = mxLockedOut(sel); if(!ok.length) return A.toast('고른 칸이 모두 승인되어 잠겨 있어요.', 'err');
  const hrOf = s => { const sec = A.secOf(s.secId); return (sec && sec.hrUid) || ''; };
  const noHr = ok.filter(s => !hrOf(s));
  const todo = ok.filter(s => { const h = hrOf(s); const cur = s.teacherUids || []; return h && !(cur.length === 1 && cur[0] === h); });
  const same = ok.length - noHr.length - todo.length;
  if(!todo.length) return A.toast(noHr.length ? `담임이 정해지지 않은 반이에요 (${noHr.length}칸) — «반 · 나학평 담임»에서 먼저 정해 주세요.` : '이미 모두 그 반 담임이 맡고 있어요.', noHr.length ? 'err' : '');
  const list = todo.slice(0, 12).map(s => `${esc(C.secLabel(A.secOf(s.secId)))} <small>${esc(A.subLabel(s))}</small> — ${esc(names(s.teacherUids).join(', ') || '미정')} → <b>${esc(A.staffName(hrOf(s)) || '(담임)')}</b>`).join('<br>') + (todo.length > 12 ? `<br><small>외 ${todo.length - 12}칸</small>` : '');
  const off = [...new Set(todo.map(hrOf))].filter(u => !A.nhpOk(u));
  if(!(await A.confirm(`🏫 각 반 담임으로 — ${todo.length}칸`, `<div class="ck-sum">${list}</div>이 칸들을 <b>그 반의 나학평 담임 선생님</b>이 맡아요 (지금 맡은 선생님은 빠져요).${same ? `<br>· 이미 담임이 맡은 ${same}칸은 그대로` : ''}${noHr.length ? `<br>· 담임이 없는 반의 ${noHr.length}칸은 그대로` : ''}${locked ? `<br>· 승인되어 잠긴 ${locked}칸은 건드리지 않음` : ''}${off.length ? `<br><b style="color:var(--danger)">⚠ ${off.map(u => esc(A.staffName(u))).join(' · ')} 선생님은 나학평이 닫혀 있어요.</b>` : ''}<br><small>되돌리려면 ⏱ 설정 타임머신에서요.</small>`, '담임으로 바꾸기'))) return;
  const res = await mxEach(todo, s => { const h = hrOf(s); if(!h) return null; return A.saveSub(s.id, { teacherUids: [h], turn: C.turnOf(Object.assign({}, s, { teacherUids: [h] })) }); }, '담임 선생님으로 바꾸는 중…');
  try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
  A.toast(`${res.n}칸을 각 반 담임 선생님으로 바꿨어요 ✓${res.bad ? ` · ${res.bad}칸은 못 바꿈` : ''}`, res.bad ? 'err' : ''); PANE = 'cells'; rerender();
}
/* ── v222 🗑 뺀 칸 (휴지통) — 칸은 지워지지 않고 removed 표시만 · 여기서 그대로 되살림 (조별 과목으로 옮긴 칸은 «조 편성 타임머신»에서) ── */
/* 뺀 때 · 뺀 사람 — updatedAt 은 검토 순서를 다시 맞출 때도 바뀌므로 따로 적어 둠 (승인되어 잠긴 칸은 규칙상 적을 수 없어 건너뜀) */
const rmStamp = s => (s && s.state === 'done') ? {} : { rmAt: Date.now(), rmBy: A.CU.uid };
const trMs = t => (t && typeof t.toMillis === 'function') ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : 0);
function trashList(){ return A.SUBS.filter(s => s.removed && !s.grp && !s.grpTo).sort((a, b) => (Number(b.rmAt) || 0) - (Number(a.rmAt) || 0) || String(A.subLabel(a)).localeCompare(String(A.subLabel(b)), 'ko')); }
function trashWhy(s){
  if(!A.secOf(s.secId)) return '반이 없어졌어요';
  if(A.SUBS.some(x => !x.removed && !x.grp && x.id !== s.id && x.secId === s.secId && x.kind === s.kind && (s.kind !== 'subj' || C.normKey(x.name) === C.normKey(s.name)))) return '같은 칸이 이미 있어요';
  if(s.kind === 'subj' && A.SUBS.some(x => x.grp && !x.removed && C.normKey(x.name) === C.normKey(s.name))) return '지금은 조별 과목이에요';
  return '';
}
function trashHTML(){
  const L = trashList(); const me = A.CU.uid;
  const n = s => (s.cnt && s.cnt.done) || 0;
  const S = L.filter(s => TR_F === 'in' ? n(s) > 0 : TR_F === 'me' ? s.rmBy === me : true);
  TR_SEL = new Set([...TR_SEL].filter(id => S.some(s => s.id === id && !trashWhy(s))));
  const when = s => { const m = Number(s.rmAt) || 0; if(!m) return ''; const d = new Date(m), now = new Date(); const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === now.toDateString() ? `오늘 ${hm}` : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; };
  const f = (k, l) => `<button class="mx-f${TR_F === k ? ' on' : ''}" data-trf="${k}" aria-pressed="${TR_F === k}">${l}</button>`;
  return `<div class="tr-h"><b>🗑 뺀 칸 ${L.length}</b><small>이번 학기</small><span class="nh-sp"></span><button class="nh-btn xs" data-mxa="trash">닫기</button></div>
    <div class="tr-f">${f('', `모두 ${L.length}`)}${f('in', `입력이 있는 칸 ${L.filter(s => n(s) > 0).length}`)}${f('me', '내가 뺀 것')}</div>
    ${S.map(s => { const why = trashWhy(s); const it = ((s.setup || {}).items || []).length; const keep = [n(s) ? `학생 ${n(s)}명 입력` : '', s.kind === 'subj' && it ? `평가 틀 ${it}항목` : ''].filter(Boolean).join(' · ');
      return `<div class="tr-i"><button class="cb${TR_SEL.has(s.id) ? ' on' : ''}" data-trpick="${esc(s.id)}" aria-pressed="${TR_SEL.has(s.id)}" aria-label="${esc(A.subLabel(s))} ${esc(C.secLabel(A.secOf(s.secId)) || '')} 고르기"${why ? ' disabled' : ''}>${TR_SEL.has(s.id) ? '✓' : ''}</button>
        <div class="a"><div><b>${esc(A.subLabel(s))}</b> <small>${esc(C.secLabel(A.secOf(s.secId)) || '')}</small></div><small>${esc([when(s), s.rmBy && A.staffName(s.rmBy) ? A.staffName(s.rmBy) + ' 선생님이 뺌' : '', names(s.teacherUids).length ? '맡은 선생님 ' + names(s.teacherUids).join(', ') : ''].filter(Boolean).join(' · '))}</small>
          <div><span class="k${keep ? ' on' : ''}">${keep ? esc(keep) + ' 보관 중' : '입력 없음'}</span>${why ? `<span class="k bad">${esc(why)}</span>` : ''}</div></div>
        <button class="nh-btn xs" data-trback="${esc(s.id)}"${why ? ' disabled' : ''}>되살리기</button></div>`; }).join('') || '<div class="nh-empty">여기에 해당하는 뺀 칸이 없어요.</div>'}
    ${TR_SEL.size ? `<div class="tr-b"><button class="nh-btn sm p" data-trback="*">고른 ${TR_SEL.size}칸 되살리기</button></div>` : ''}
    <div class="nh-desc" style="margin-top:10px">뺀 칸은 지워지지 않아요 — 선생님 · 평가 틀 · 학생 입력을 그대로 보관해요. 조별 과목으로 바꾸며 접어 둔 반별 칸은 «👥 조별 과목» 탭의 «⏱ 조 편성 타임머신»에서 되살려요. 누가 · 언제 뺐는지는 이번 판(v222)부터 남아요.</div>`;
}
async function trashBack(ids){
  const L = ids.map(id => A.subOf(id)).filter(s => s && s.removed && !s.grp && !s.grpTo && !trashWhy(s)); if(!L.length) return;
  const inN = L.reduce((a, s) => a + ((s.cnt && s.cnt.done) || 0), 0);
  const list = L.slice(0, 8).map(s => `${esc(A.subLabel(s))} <small>${esc(C.secLabel(A.secOf(s.secId)))}${names(s.teacherUids).length ? ' · ' + esc(names(s.teacherUids).join(', ')) : ''}</small>`).join('<br>') + (L.length > 8 ? `<br><small>외 ${L.length - 8}칸</small>` : '');
  if(!(await A.confirm(`🗑 되살리기 — ${L.length}칸`, `<div class="ck-sum">${list}</div>뺄 때 모습 그대로 돌아와요 — 맡은 선생님의 «내 할 일»에 다시 보이고 출력에도 나와요.${inN ? `<br>학생 입력 <b>${inN}명분</b>도 함께 돌아와요.` : ''}`, '되살리기'))) return;
  window.showLoading && showLoading('되살리는 중…'); let n = 0, bad = 0;
  try{ for(const s0 of L){ const s = A.subOf(s0.id); if(!s || !s.removed || s.grpTo || trashWhy(s)){ bad++; continue; }
      try{ mine(); await A.saveSub(s.id, s.state === 'done' ? { removed: false } : { removed: false, turn: C.turnOf(Object.assign({}, s, { removed: false })), rmAt: FS.deleteField(), rmBy: FS.deleteField() }); TR_SEL.delete(s.id); MX_NEW[s.id] = Date.now(); n++; }catch(e){ bad++; console.warn('되살리기', s.id, e); } } }
  finally{ window.hideLoading && hideLoading(); }
  try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
  A.toast(`${n}칸을 되살렸어요 ✓${bad ? ` · ${bad}칸은 못 되살림` : ''}`, bad ? 'err' : ''); PANE = 'cells'; rerender();
}
/* v253 🏷 고른 교과 칸 이름 한꺼번에 — 이름 · 출력 과목명만 바꿈 (점수 · 학생 글 · 평가 틀 · 함께 쓰기 · 순서는 그대로) · 승인된 칸은 건너뜀 · ⏱ 설정 타임머신에 직전 이름 */
async function mxRename(sel){
  const { ok, locked } = mxLockedOut(sel); if(!ok.length) return A.toast(sel.length ? '고른 칸이 모두 승인되어 잠겨 있어요.' : '교과 칸을 골라 주세요.', 'err');
  const same = new Set(ok.map(s => s.name)).size === 1 ? ok[0].name : '';
  const sec = s => C.secLabel(A.secOf(s.secId)) || '';
  const L = ok.slice().sort((a, b) => (Number((A.secOf(a.secId) || {}).gradeNo) || 99) - (Number((A.secOf(b.secId) || {}).gradeNo) || 99));
  const m = A.modal(`🏷 고른 ${ok.length}칸 — 이름 바꾸기`, `<div class="fl"><label>과목 이름 (나학평 화면)</label><input class="nh-in" data-k="name" maxlength="40" value="${esc(same)}" placeholder="${same ? '' : '칸마다 이름이 달라요 — 넣으면 모두 같게 · 비우면 칸마다 지금 이름 그대로'}"></div>
    <div class="fl"><label>출력 과목명</label><div class="rn-pm"><label class="ck"><input type="radio" name="rnp" value="keep" checked>그대로 두기</label><label class="ck"><input type="radio" name="rnp" value="clear">새 이름과 같게 (비우기)</label><label class="ck"><input type="radio" name="rnp" value="set">따로 넣기</label></div>
      <input class="nh-in" data-k="print" maxlength="40" placeholder="출력에 나올 과목명" style="display:none;margin-top:6px"></div>
    ${kdHTML(null, true)}
    <div class="rn-l" data-l></div>
    <div class="nh-desc" style="margin-top:8px">점수 · 학생 글 · 평가 틀 · 함께 쓰기 · 순서는 그대로예요.${locked ? ` 승인되어 잠긴 <b>${locked}칸</b>은 바꾸지 않아요.` : ''} 되돌리려면 ⏱ 설정 타임머신.</div>`,
    `<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>${ok.length}칸 바꾸기</button>`, 'mid');
  const N = m.box.querySelector('[data-k="name"]'), P = m.box.querySelector('[data-k="print"]'), Lb = m.box.querySelector('[data-l]');
  const mode = () => (m.box.querySelector('input[name=rnp]:checked') || {}).value || 'keep';
  const paint = () => {
    const nv = N.value.trim(); const md = mode(); P.style.display = md === 'set' ? '' : 'none';
    const gdup = nv && A.SUBS.some(x => x.grp && !x.removed && C.normKey(x.name) === C.normKey(nv));
    Lb.innerHTML = (gdup ? '<div class="nh-warn" style="margin:6px">이 이름은 지금 «👥 조별 과목»이에요 — 같은 이름으로 바꾸면 표에서 한 줄로 합쳐져 보여요.</div>' : '') + L.map(s => { const dup = nv && (A.SUBS.some(x => !x.removed && !x.grp && x.kind === 'subj' && x.secId === s.secId && !ok.includes(x) && C.normKey(x.name) === C.normKey(nv)) || ok.filter(y => y.secId === s.secId).length > 1);
      const pr = md === 'keep' ? (s.printName ? ` <small>출력: ${esc(s.printName)}</small>` : '') : md === 'set' && P.value.trim() ? ` <small>출력: ${esc(P.value.trim())}</small>` : '';
      return `<div class="rn-r"><b>${esc(sec(s))}</b><span>${esc(s.name)} → <em>${esc(nv || s.name)}</em>${pr}</span>${dup ? '<i class="ch warn">이 반에 같은 이름 과목이 이미 있어요</i>' : ''}</div>`; }).join(''); };
  N.oninput = paint; P.oninput = paint; m.box.querySelectorAll('input[name=rnp]').forEach(r => { r.onchange = () => { paint(); if(mode() === 'set') P.focus(); }; });
  kdBind(m.box, null, 'E', true);
  paint(); setTimeout(() => { N.focus(); N.select(); }, 30);
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const nv = N.value.trim().replace(/\s+/g, ' ').slice(0, 40); const md = mode(); const pv = P.value.trim().replace(/\s+/g, ' ').slice(0, 40);
    if(!nv && (same || (md === 'keep' && kdRead(m.box, 'a') == null && kdRead(m.box, 'b') == null))) return A.toast('과목 이름을 넣어 주세요.', 'err');      // 이름이 칸마다 다르면 비워 두고 출력 과목명 · 꼬리표만 바꿀 수 있음      // 이름이 칸마다 다르면 비워 두고 출력 과목명만 바꿀 수 있음
    if(md === 'set' && !pv) return A.toast('출력 과목명을 넣어 주세요.', 'err');
    const ka = kdRead(m.box, 'a'), kb = kdRead(m.box, 'b');      // v290 꼬리표 — null = 그대로
    if((ka === '' && m.box.querySelector('[data-kd="a"]').value === '__own') || (kb === '' && m.box.querySelector('[data-kd="b"]').value === '__own')) return A.toast('꼬리표에 넣을 글을 적어 주세요.', 'err');
    const kdCh = s => (ka != null && (s.printKdA || '') !== ka) || (kb != null && (s.printKdB || '') !== kb);
    const todo = ok.filter(s => (nv && s.name !== nv) || (md === 'clear' && s.printName) || (md === 'set' && s.printName !== pv) || kdCh(s));
    m.close(); if(!todo.length) return A.toast('바뀐 것이 없어요.');
    const rnT = nv ? todo.filter(s => s.name !== nv && (s.kind || 'subj') === 'subj') : []; const rnIds = rnT.map(s => s.id), rnOld = rnT.map(s => C.rvKeyOf(s));
    const res = await mxEach(todo, s => { const p = nv ? { name: nv } : {}; if(md === 'clear') p.printName = ''; if(md === 'set') p.printName = pv; if(ka != null) p.printKdA = ka; if(kb != null) p.printKdB = kb; return A.saveSub(s.id, p); }, '이름을 바꾸는 중…');
    A.toast(`${res.n}칸 ${nv ? `이름을 «${nv}»(으)로` : '출력 이름 · 꼬리표를'} 바꿨어요 ✓${res.bad ? ` · ${res.bad}칸은 못 바꿈` : ''}${locked ? ` · 잠긴 ${locked}칸은 그대로` : ''} — 되돌리려면 ⏱ 설정 타임머신`, res.bad ? 'err' : ''); if(rnIds.length) await rvRenamed(rnIds, nv, rnOld); PANE = 'cells'; rerender();
  };
}
async function mxType(sel){
  const { ok, locked } = mxLockedOut(sel); if(!ok.length) return A.toast('바꿀 수 있는 교과 칸이 없어요.', 'err');
  const m = A.modal(`평가 방식 — ${ok.length}칸`, `<div class="tlist">${C.TYPE_ORDER.map((k, i) => `<label class="tl-row" style="cursor:pointer"><input type="radio" name="mxty" value="${k}"${i === 0 ? ' checked' : ''}><div><b>${esc(C.TYPES[k].ko)}</b> <small style="color:var(--ink-3)">${esc(C.TYPES[k].d)}</small></div><span></span></label>`).join('')}</div>
    <div class="nh-info">이미 입력한 내용과 만들어 둔 항목은 지우지 않고 남겨 둬요 (방식을 되돌리면 다시 보여요).${locked ? ` 승인된 ${locked}칸은 그대로 두어요.` : ''}</div>${ok.some(s => { const k = C.shareOf(s, A.SUBS); return k && C.shareMembers(k, A.SUBS).some(x => !ok.includes(x)); }) ? '<div class="nh-warn">평가 틀을 함께 쓰는 묶음의 <b>일부만</b> 고르셨어요 — 묶음 전체를 같은 방식으로 맞추는 것이 좋아요 (방식이 다르면 함께 쓰는 틀이 서로 어긋나요).</div>' : ''}`, '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>바꾸기</button>');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const ty = (m.box.querySelector('input[name=mxty]:checked') || {}).value; if(!ty) return; m.close();
    const res = await mxEach(ok.filter(s => (s.type || 'E') !== ty), async s => { if(A.keepFrame) await A.keepFrame(s, 'frtype'); return A.saveSub(s.id, { type: ty, setup: C.setupForType(s.setup, ty) }); }, '평가 방식을 바꾸는 중…');      // ⏱ v211 그 칸 타임머신에 바꾸기 직전 틀
    A.toast(`${res.n}칸을 «${C.TYPES[ty].ko}»로 바꿨어요 ✓${res.bad ? ` · ${res.bad}칸은 못 바꿈` : ''}`, res.bad ? 'err' : ''); PANE = 'cells'; rerender();
  };
}
async function mxShare(sel){
  if(sel.length < 2) return A.toast('교과 칸을 두 개 이상 골라 주세요.', 'err');
  const best = sel.slice().sort((a, b) => ((b.setup || {}).items || []).length - ((a.setup || {}).items || []).length)[0];
  const diff = new Set(sel.map(s => C.normKey(s.name))).size > 1;
  const m = A.modal(`🔗 평가 틀 함께 쓰기 — ${sel.length}칸`, `<div class="nh-desc">고른 칸들이 <b>한 평가 틀</b>을 함께 써요. 한 곳에서 고치면 묶인 칸 모두 바뀌어요 (학생 입력 · 점수는 칸마다 따로).</div>
    ${diff ? '<div class="nh-warn">과목 이름이 서로 다른 칸이 섞여 있어요 — 같은 틀을 써도 되는지 확인해 주세요.</div>' : ''}
    <div class="fl"><label>이 칸의 평가 틀로 맞추기</label><select class="nh-sel" data-k="base">${sel.map(s => `<option value="${esc(s.id)}"${s === best ? ' selected' : ''}>${esc(s.name)} · ${esc(C.secLabel(A.secOf(s.secId)))} · ${esc((C.TYPES[s.type] || C.TYPES.E).short)} · 항목 ${((s.setup || {}).items || []).length}개 · ${esc(names(s.teacherUids).join(', ') || '담당 없음')}</option>`).join('')}</select></div>
    <div data-more></div>
    <div class="nh-info">작성 중인 칸은 고른 칸의 틀로 바뀌고(이미 넣은 5단계 · 글은 같은 글의 항목끼리 이어짐), 검토 중인 칸은 묶기만 해요. 승인된 칸은 그대로 두어요.</div>`, '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>묶기</button>', 'mid');
  { // 기준 칸이 이미 다른 칸과 묶여 있으면 — 그 칸들도 계속 함께 쓴다는 것을 알림
    const more = () => { const b0 = A.subOf(m.box.querySelector('[data-k="base"]').value); const k0 = b0 && C.shareOf(b0, A.SUBS); const out = k0 ? C.shareMembers(k0, A.SUBS).filter(x => !sel.some(y => y.id === x.id)) : [];
      m.box.querySelector('[data-more]').innerHTML = out.length ? `<div class="nh-warn">이 칸은 이미 고르지 않은 <b>${out.length}칸</b>(${out.slice(0, 4).map(x => esc(C.secLabel(A.secOf(x.secId)) || x.name)).join(' · ')}${out.length > 4 ? ' …' : ''})과 함께 쓰고 있어요 — 그 칸들도 계속 같은 틀을 써요. 따로 쓰게 하려면 그 칸의 «평가 틀»에서 «이 칸만 풀기»를 하세요.</div>` : ''; };
    m.box.querySelector('[data-k="base"]').onchange = more; more(); }
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const base = A.subOf(m.box.querySelector('[data-k="base"]').value); if(!base) return; m.close();
    window.showLoading && showLoading('묶는 중…');
    try{ const r = await shareCells(base, sel.map(s => s.id), { join: true }); A.toast(`${r.n + 1}칸을 함께 쓰기로 묶었어요 🔗${r.held ? ` (검토 중 ${r.held}칸은 묶기만)` : ''}${r.locked ? ` · 승인된 ${r.locked}칸은 그대로` : ''}`); }
    catch(e){ A.toast('묶지 못했어요 — ' + A.errText(e), 'err'); }
    window.hideLoading && hideLoading(); PANE = 'cells'; rerender();
  };
}
async function mxDel(sel){
  const { ok, locked } = mxLockedOut(sel); if(!ok.length) return A.toast('고른 칸이 모두 승인되어 잠겨 있어요.', 'err');
  const filled = ok.filter(s => s.cnt && s.cnt.done > 0).length;
  const list = ok.slice(0, 8).map(s => `${esc(A.subLabel(s))} <small>${esc(C.secLabel(A.secOf(s.secId)))}</small>`).join('<br>') + (ok.length > 8 ? `<br><small>외 ${ok.length - 8}칸</small>` : '');
  if(!(await A.confirm(`칸 빼기 — ${ok.length}칸`, `<div class="ck-sum">${list}</div>이 칸들을 뺍니다. 출력에 나오지 않고, 맡은 선생님의 «내 할 일»에서도 사라져요.${filled ? `<br><b>이미 입력이 있는 칸이 ${filled}개</b> 있어요 — 지우지 않고 보관해요 (빈 자리의 ＋를 누르면 입력과 함께 돌아와요).` : ''}${locked ? `<br>승인된 ${locked}칸은 그대로 두어요.` : ''}`, '빼기', true))) return;
  const res = await mxEach(ok, s => A.saveSub(s.id, Object.assign({ removed: true, turn: [] }, rmStamp(s))), '칸을 빼는 중…');
  ok.forEach(s => MX_SEL.delete(s.id));
  A.toast(`${res.n}칸을 뺐어요${res.bad ? ` · ${res.bad}칸은 못 뺌` : ''}`, res.bad ? 'err' : ''); PANE = 'cells'; rerender();
}
/* 빈 자리 ＋ — 보관해 둔 같은 칸이 있으면 되살리고, 없으면 새로 (교과는 같은 과목의 방식 · 틀을 이어받고, 그 과목이 함께 쓰는 중이면 같이 묶임) */
async function mxAdd(r, sec){
  if(!r || !sec) return;
  const old = A.SUBS.find(s => s.removed && !s.grp && s.secId === sec.id && s.kind === r.kind && (r.kind !== 'subj' || C.normKey(s.name) === C.normKey(r.name)));
  const sibs = Object.values(r.cells);
  const dep = deptIdOf(A.TERM, sec);
  const sib = r.kind !== 'subj' ? null : (sibs.filter(s => { const x = A.secOf(s.secId); return x && deptIdOf(A.TERM, x) === dep; }).sort((a, b) => ((b.setup || {}).items || []).length - ((a.setup || {}).items || []).length)[0] || sibs.slice().sort((a, b) => ((b.setup || {}).items || []).length - ((a.setup || {}).items || []).length)[0] || r.grp[0] || null);
  const key = sib ? C.shareOf(sib, A.SUBS) : '';
  const msg = old ? `보관해 둔 칸을 다시 꺼내요${old.cnt && old.cnt.done ? ` (입력 ${old.cnt.done}명분이 함께 돌아와요)` : ''}${r.kind === 'subj' ? ' — 평가 방식 · 평가 틀은 뺄 때 모습 그대로예요' : ''}.`
    : r.kind === 'subj' ? (sib ? `평가 방식 · 평가 틀은 <b>${esc(C.secLabel(A.secOf(sib.secId)) || '같은 과목')}</b> 것을 이어받아요${key ? ' (함께 쓰기로 묶여요)' : ''}. 맡은 선생님은 더한 뒤 정해 주세요.` : '맡은 선생님과 평가 틀은 더한 뒤 정해 주세요.')
    : '맡은 선생님은 그 반 나학평 담임이에요.';
  if(!(await A.confirm('＋ 칸 더하기', `<b>${esc(r.name)}</b> 칸을 <b>${esc(C.secLabel(sec))}</b>에 더할까요?<br>${msg}`, '더하기'))) return;
  try{
    let id;
    if(old){ mine(); await A.saveSub(old.id, { removed: false, turn: C.turnOf(Object.assign({}, old, { removed: false })) }); id = old.id; }
    else if(r.kind === 'subj'){
      const extra = sib ? Object.assign({ type: sib.type || 'E', setup: C.keepTn(JSON.parse(JSON.stringify(sib.setup || C.emptySetup(sib.type || 'E'))), null), order: sib.order || 100 }, key ? { share: key } : {}) : {};
      id = await newCell(sec, 'subj', r.name, extra);
      if(key && sib && !sib.share && key === 'sh_' + sib.id && sib.state !== 'done'){ mine(); await A.saveSub(sib.id, { share: key }); }
    } else id = await newCell(sec, r.kind);
    MX_NEW[id] = Date.now(); MX_SEL = new Set([id]); MX_FOC = id;
    A.toast(r.kind === 'subj' && !old ? '칸을 더했어요 — 아래 띠에서 «👥 맡은 선생님»로 맡은 선생님을 정해 주세요.' : '칸을 더했어요 ✓'); PANE = 'cells'; rerender();
  }catch(e){ A.toast('더하지 못했어요 — ' + A.errText(e), 'err'); }
}
/* ＋ 과목 더하기 — 이름 · 방식 · 반(부서째로)을 한 번에 */
function mxAddSubj(M, pre){
  const t = A.TERM;
  const m = A.modal('＋ 과목 더하기', `<div class="frow"><div class="fl"><label>과목 이름</label><input class="nh-in" data-k="name" placeholder="예: 뿌리깊은 나무"></div>
      <div class="fl" style="max-width:190px"><label>평가 방식</label><select class="nh-sel" data-k="type">${C.TYPE_ORDER.map(k => `<option value="${k}">${esc(C.TYPES[k].ko)}</option>`).join('')}</select></div></div>
    <div class="fl"><label>이 과목을 듣는 반 <small style="font-weight:400;color:var(--ink-3)">부서 이름을 누르면 그 부서 전체</small></label>
      ${M.groups.map(g => `<div class="mx-pk"><button class="nh-btn xs" data-dall="${esc(g.d.id)}">${esc(g.d.name)}</button>${g.secs.map(sec => `<label class="ck"><input type="checkbox" data-sec="${esc(sec.id)}" data-d="${esc(g.d.id)}"${(pre ? pre === sec.id : MX_DEPT === g.d.id) ? ' checked' : ''}>${esc(sec.gradeNo || '')} ${esc(sec.name)}</label>`).join('')}</div>`).join('')}</div>
    <label class="ck" style="margin-top:6px"><input type="checkbox" data-k="share" checked>고른 반들이 평가 틀을 함께 쓰기 (한 곳에서 만들면 모든 반에)</label>
    <div class="nh-desc">이미 같은 이름의 과목이 있는 반은 건너뛰어요. 맡은 선생님은 더한 뒤 표에서 줄 전체를 골라 한 번에 정할 수 있어요.</div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>더하기</button>', 'mid');
  m.box.querySelectorAll('[data-dall]').forEach(b => { b.onclick = () => { const L = Array.from(m.box.querySelectorAll(`[data-d="${b.dataset.dall}"]`)); const all = L.every(i => i.checked); L.forEach(i => { i.checked = !all; }); }; });
  m.box.querySelector('[data-c]').onclick = () => m.close();
  setTimeout(() => m.box.querySelector('[data-k="name"]').focus(), 30);
  m.box.querySelector('[data-ok]').onclick = async () => {
    const name = m.box.querySelector('[data-k="name"]').value.trim(); const type = m.box.querySelector('[data-k="type"]').value;
    const ids = Array.from(m.box.querySelectorAll('[data-sec]:checked')).map(i => i.dataset.sec);
    if(!name) return A.toast('과목 이름을 넣어 주세요.', 'err');
    if(!ids.length) return A.toast('반을 하나 이상 골라 주세요.', 'err');
    const share = m.box.querySelector('[data-k="share"]').checked;
    m.close(); window.showLoading && showLoading('과목을 더하는 중…');
    const made = []; let skip = 0, bad = 0;
    const setup = C.emptySetup(type);
    for(const sid of ids){
      const sec = A.secOf(sid); if(!sec) continue;
      if(A.SUBS.some(s => !s.removed && !s.grp && s.kind === 'subj' && s.secId === sid && C.normKey(s.name) === C.normKey(name))){ skip++; continue; }
      try{
        const old = A.SUBS.find(s => s.removed && !s.grp && s.kind === 'subj' && s.secId === sid && C.normKey(s.name) === C.normKey(name));
        if(old){ mine(); await A.saveSub(old.id, { removed: false, turn: C.turnOf(Object.assign({}, old, { removed: false })) }); made.push({ id: old.id, old: true }); }
        else made.push({ id: await newCell(sec, 'subj', name, { type, setup: JSON.parse(JSON.stringify(setup)) }) });
      }catch(e){ bad++; console.warn('과목 더하기', sid, e); }
    }
    const fresh = made.filter(x => !x.old).map(x => x.id);
    if(share && fresh.length > 1){ const key = 'sh_' + fresh[0]; for(const id of fresh){ try{ mine(); await FS.updateDoc(FS.doc(A.db, 'nhpSubjects', id), { share: key, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }); }catch(e){ console.warn('함께 쓰기', id, e); } } }
    window.hideLoading && hideLoading();
    made.forEach(x => { MX_NEW[x.id] = Date.now(); }); MX_SEL = new Set(made.map(x => x.id)); MX_FOC = (made[0] || {}).id || '';
    const rev = made.filter(x => x.old).length;
    A.toast(`«${name}» ${made.length}칸을 더했어요${rev ? ` (그중 ${rev}칸은 보관해 둔 칸을 예전 모습 그대로 되살림)` : ''}${skip ? ` · 이미 있는 ${skip}반은 건너뜀` : ''}${bad ? ` · ${bad}반은 못 더함` : ''} — 아래 띠에서 «👥 맡은 선생님»로 맡은 선생님을 정해 주세요.`, bad ? 'err' : ''); PANE = 'cells'; rerender();
  };
}
/* 부서 묶음 고치기 — 학년 범위로 */
function mxDepts(){
  let D = JSON.parse(JSON.stringify(deptsOf(A.TERM)));
  const m = A.modal('부서 묶음 고치기', '<div data-b></div>', '<button class="nh-btn" data-add style="margin-right:auto">＋ 부서</button><button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>저장</button>');
  const b = m.box.querySelector('[data-b]');
  const read = () => { D = Array.from(b.querySelectorAll('[data-dp]')).map(r => ({ id: r.dataset.id, name: r.querySelector('[data-f=name]').value.trim(), from: Math.round(Number(r.querySelector('[data-f=from]').value)) || 0, to: Math.round(Number(r.querySelector('[data-f=to]').value)) || 0 })); };
  const draw = () => { b.innerHTML = `<div class="nh-desc">표의 세로줄(반)을 묶는 기준이에요. 학년 범위로 정해요 — 평가 내용에는 영향이 없고 설정 화면에서만 써요.</div>` + D.map((d, i) => `<div class="frow" data-dp="${i}" data-id="${esc(d.id || C.rid('d'))}" style="align-items:flex-end"><div class="fl"><label>부서 이름</label><input class="nh-in" data-f="name" value="${esc(d.name || '')}"></div><div class="fl" style="max-width:100px"><label>학년부터</label><input class="nh-in" type="number" min="1" max="12" data-f="from" value="${esc(d.from || '')}"></div><div class="fl" style="max-width:100px"><label>학년까지</label><input class="nh-in" type="number" min="1" max="12" data-f="to" value="${esc(d.to || '')}"></div><button class="nh-btn xs r" data-rm="${i}" style="margin-bottom:6px" aria-label="이 부서 빼기">✕</button></div>`).join('');
    b.querySelectorAll('[data-rm]').forEach(x => { x.onclick = () => { read(); D.splice(+x.dataset.rm, 1); draw(); }; }); };
  draw();
  m.box.querySelector('[data-add]').onclick = () => { read(); D.push({ id: C.rid('d'), name: '', from: '', to: '' }); draw(); };
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    read();
    if(!D.length) return A.toast('부서를 하나 이상 두세요.', 'err');
    if(D.some(d => !d.name || !(d.from >= 1) || !(d.to >= d.from))) return A.toast('이름과 학년 범위를 확인해 주세요 (부터 ≤ 까지).', 'err');
    const srt = D.slice().sort((x, y) => x.from - y.from);
    if(srt.some((d, i) => i && d.from <= srt[i - 1].to)) return A.toast('학년 범위가 서로 겹쳐요.', 'err');
    m.close(); MX_DEPT = '';
    if(await saveTerm({ depts: srt }, '부서 묶음을 저장했어요 ✓')){ PANE = 'cells'; rerender(); }
  };
}

/* ↕ v248 출력 순서 — 교과 줄을 끌어서, 모든 반이 같은 순서로 (저장을 눌러야 반영 · 그 전에는 아무것도 안 바뀜)
   · 칸의 order 한 필드만 고쳐 씀 (학생 입력 · 평가 틀 · 맡은 선생님 · 상태는 그대로) · 담임 칸 · 공통(담임평가 · 출결 …)은 자리가 정해져 있어 여기 없음
   · 한 반에 같은 이름이 둘이면 줄이 따로 · 조 편성 칸은 같은 과목 줄을 따라감 */
let ORD = null, ORD_DRAG = '', ORD_TERM = '';      // ORD: 저장 전 줄 순서(key 배열) — null이면 지금 저장된 순서
function ordModel(t){
  if(ORD && ORD_TERM !== t.id) ORD = null;      // 다른 학기로 옮기면 끌어 둔 순서는 버림
  const secs = (t.sections || []).slice();
  const at = {}; A.SUBS.forEach((s, i) => { at[s.id] = i; });
  const by = {};
  A.SUBS.filter(s => !s.removed && s.kind === 'subj').forEach(s => {
    let key = 's:' + C.normKey(s.name);
    if(!s.grp){ let n = 2; while(by[key] && by[key].cells[s.secId]) key = 's:' + C.normKey(s.name) + '#' + (n++); }
    const r = (by[key] = by[key] || { key, name: s.name, cells: {}, grp: [], ord: 1e9 });
    if(s.grp) r.grp.push(s); else r.cells[s.secId] = s;
    r.ord = Math.min(r.ord, s.order || 100);
  });
  const saved = Object.values(by).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, 'ko'));
  let rows = saved;
  if(ORD){ const ix = {}; ORD.forEach((k, i) => { ix[k] = i; }); rows = saved.slice().sort((a, b) => (ix[a.key] === undefined ? 1e6 + saved.indexOf(a) : ix[a.key]) - (ix[b.key] === undefined ? 1e6 + saved.indexOf(b) : ix[b.key])); }
  // 저장하면 바뀔 칸 — 줄 번호대로 100, 101 …
  const ch = []; rows.forEach((r, i) => { Object.values(r.cells).concat(r.grp).forEach(s => { if((s.order || 0) !== 100 + i) ch.push({ s, to: 100 + i }); }); });
  // 교과 자리(100 ~) 안에 끼어 있는 담임 칸(예전에 ▲▼로 교과와 자리를 바꾼 것)은 정해진 자리로 — 교과 사이에 섞여 나오지 않게
  A.SUBS.filter(s => !s.removed && s.kind !== 'subj' && C.KINDS[s.kind] && (s.order || 0) >= 100 && (s.order || 0) < 100 + rows.length).forEach(s => ch.push({ s, to: C.KINDS[s.kind].order, fixed: true }));
  // 지금 반마다 실제 출력 순서가 이 줄 순서와 다른 반 (저장 전 알림)
  const off = new Set();
  secs.forEach(sec => { const want = rows.filter(r => r.cells[sec.id]).map(r => r.cells[sec.id].id);
    const now = want.map(id => A.subOf(id)).filter(Boolean).slice().sort((a, b) => (a.order || 0) - (b.order || 0) || at[a.id] - at[b.id]).map(s => s.id);      // 같은 번호면 출력과 같이 지금 놓인 차례
    if(now.join() !== want.join()) off.add(sec.id); });
  return { secs, rows, ch, off, dirty: !!ORD && ORD.join() !== saved.map(r => r.key).join() };
}
function ordHTML(t){
  const M = ordModel(t);
  if(!M.rows.length) return '<div class="nh-info">아직 교과 칸이 없어요 — «☰ 반별로»에서 과목을 더한 뒤 순서를 정해요.</div>';
  const secN = new Set(M.ch.map(x => x.s.secId)).size;
  return `<div class="ord-top"><div class="nh-desc" style="margin:0">교과 줄을 <b>끌어서</b> 위아래로 옮기거나 ▲▼를 눌러요. <b>저장</b>하면 모든 반의 통지표가 이 순서로 나와요 — 그 반에 없는 과목은 건너뛰어요. 담임평가 · 출결 같은 담임 칸은 자리가 정해져 있어요.</div>
      <div class="ord-act">${M.off.size ? `<span class="ch warn" title="지금은 이 반들의 순서가 아래 줄 순서와 달라요 — 저장하면 맞춰져요">순서가 다른 반 ${M.off.size}곳</span>` : '<span class="ch ok">모든 반이 이 순서</span>'}
        <button class="nh-btn sm" data-ord="reset"${M.dirty ? '' : ' disabled'}>처음으로</button>
        <button class="nh-btn sm g" data-ord="save"${M.ch.length ? '' : ' disabled'}>${M.ch.length ? `저장 — ${secN}개 반 · ${M.ch.length}칸` : '바뀐 것 없음'}</button></div></div>
    <div class="ord-sc"><table class="ord-t"><thead><tr><th class="on">교과 (출력 순서)</th>${M.secs.map(sec => `<th class="${M.off.has(sec.id) ? 'off' : ''}" title="${esc(C.secLabel(sec))}${M.off.has(sec.id) ? ' — 지금은 순서가 달라요' : ''}"><span>${esc(C.secLabel(sec))}</span></th>`).join('')}</tr></thead>
      <tbody>${M.rows.map((r, i) => `<tr draggable="true" data-ordk="${esc(r.key)}"><td class="on"><span class="ord-g" aria-hidden="true"></span><b class="ord-no">${i + 1}</b><span class="ord-nm" title="${esc(r.name)}">${esc(r.name)}</span>${r.grp.length ? `<span class="ch gray" title="조 편성 칸 ${r.grp.length}개도 이 줄을 따라가요">조 ${r.grp.length}</span>` : ''}
          <span class="ord-ud"><button class="nh-btn xs" data-ordup="${esc(r.key)}" aria-label="${esc(r.name)} 위로"${i ? '' : ' disabled'}>▲</button><button class="nh-btn xs" data-orddn="${esc(r.key)}" aria-label="${esc(r.name)} 아래로"${i < M.rows.length - 1 ? '' : ' disabled'}>▼</button></span></td>
          ${M.secs.map(sec => { const c = r.cells[sec.id]; return `<td>${c ? `<i class="ord-d" title="${esc(C.secLabel(sec))} · ${esc(r.name)}"></i>` : '<i class="ord-x" aria-hidden="true"></i>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function ordMove(key, to){      // to: 놓일 자리(0부터)
  const M = ordModel(A.TERM); const ks = M.rows.map(r => r.key); const i = ks.indexOf(key); if(i < 0) return;
  to = Math.max(0, Math.min(ks.length - 1, to)); if(to === i) return;
  ks.splice(i, 1); ks.splice(to, 0, key); ORD = ks; ORD_TERM = A.TERM.id;
  const root = document.getElementById('ord-root'); if(root){ root.innerHTML = ordHTML(A.TERM); const b = root.querySelector(`[data-ordk="${CSS.escape(key)}"]`); if(b) b.classList.add('moved'); }
}
async function ordSave(){
  const M = ordModel(A.TERM); if(!M.ch.length) return;
  const nFix = M.ch.filter(x => x.fixed).length, nGrp = M.ch.filter(x => x.s.grp).length;
  const secs = [...new Set(M.ch.map(x => x.s.secId))].map(id => A.secOf(id)).filter(Boolean).map(C.secLabel);
  if(!(await A.confirm('↕ 출력 순서 저장', `교과 <b>${M.rows.length}줄</b>의 순서를 모든 반에 맞춰요 — <b>${secs.length}개 반 · ${M.ch.length}칸</b>의 순서가 바뀌어요.<div class="nh-info" style="margin:10px 0 0">칸의 «순서»만 바뀌어요. 학생 입력 · 평가 틀 · 맡은 선생님 · 검토 상태는 그대로예요. 되돌리려면 ⏱ 설정 타임머신${nGrp ? ` (조 편성 칸 ${nGrp}개의 순서는 타임머신에 남지 않아요)` : ''}.${nFix ? ` 교과 사이에 끼어 있던 담임 칸 ${nFix}개는 정해진 자리로 돌아가요.` : ''}</div><div class="nh-desc" style="margin:8px 0 0">${esc(secs.join(' · '))}</div>`, '저장'))) return;
  window.showLoading && showLoading('순서를 맞추는 중…'); let n = 0, bad = 0;
  try{
    const list = ordModel(A.TERM).ch.filter(x => { const s = A.subOf(x.s.id); return s && !s.removed; });
    for(let i = 0; i < list.length; i += 300){
      const part = list.slice(i, i + 300);
      try{ mine(); const bt = FS.writeBatch(A.db); part.forEach(x => bt.update(FS.doc(A.db, 'nhpSubjects', x.s.id), { order: x.to })); await bt.commit(); part.forEach(x => { const s = A.subOf(x.s.id); if(s) s.order = x.to; }); n += part.length; }
      catch(e){ bad += part.length; console.warn('출력 순서', e); }
    }
  } finally{ window.hideLoading && hideLoading(); }
  A.SUBS.sort((x, y) => (x.order || 0) - (y.order || 0));
  if(!bad) ORD = null;
  A.toast(bad ? `${n}칸은 바꿨고 ${bad}칸은 못 바꿨어요 — 다시 «저장»을 눌러 주세요` : `출력 순서를 모든 반에 맞췄어요 (${n}칸) — 되돌리려면 ⏱ 설정 타임머신`, bad ? 'err' : ''); PANE = 'cells'; rerender();
}
function ordBind(el){
  const root = el.querySelector('#ord-root'); if(!root) return;
  root.addEventListener('click', e => { const b = e.target.closest('[data-ordup],[data-orddn],[data-ord]'); if(!b || b.disabled) return; const d = b.dataset;
    if(d.ordup || d.orddn){ const k = d.ordup || d.orddn; const ks = ordModel(A.TERM).rows.map(r => r.key); ordMove(k, ks.indexOf(k) + (d.ordup ? -1 : 1)); const nb = root.querySelector(`[data-ord${d.ordup ? 'up' : 'dn'}="${CSS.escape(k)}"]`); if(nb && !nb.disabled) nb.focus(); return; }
    if(d.ord === 'reset'){ ORD = null; root.innerHTML = ordHTML(A.TERM); return; }
    if(d.ord === 'save'){ ordSave(); return; } });
  const rowAt = e => e.target.closest && e.target.closest('tr[data-ordk]');
  const clear = () => root.querySelectorAll('.dz-a,.dz-b,.drag').forEach(x => x.classList.remove('dz-a', 'dz-b', 'drag'));
  root.addEventListener('dragstart', e => { const r = rowAt(e); if(!r) return; ORD_DRAG = r.dataset.ordk; r.classList.add('drag'); try{ e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ORD_DRAG); }catch(x){} });
  root.addEventListener('dragover', e => { const r = rowAt(e); if(!r || !ORD_DRAG) return; e.preventDefault(); const bx = r.getBoundingClientRect(); const after = e.clientY > bx.top + bx.height / 2;
    root.querySelectorAll('.dz-a,.dz-b').forEach(x => x.classList.remove('dz-a', 'dz-b')); if(r.dataset.ordk !== ORD_DRAG) r.classList.add(after ? 'dz-b' : 'dz-a'); });
  root.addEventListener('drop', e => { const r = rowAt(e); if(!r || !ORD_DRAG) return; e.preventDefault(); const key = ORD_DRAG; ORD_DRAG = '';
    const bx = r.getBoundingClientRect(); const after = e.clientY > bx.top + bx.height / 2; const ks = ordModel(A.TERM).rows.map(x => x.key); const from = ks.indexOf(key); let to = ks.indexOf(r.dataset.ordk) + (after ? 1 : 0); if(from < to) to--; clear(); ordMove(key, to); });
  root.addEventListener('dragend', () => { ORD_DRAG = ''; clear(); });
}

/* ── 칸 ── v253 정비: 탭 = 교과 한눈에 · 담임 칸 · 공통 · 반별로 · 출력 순서 · 조별 과목 / 모든 탭 위에 같은 단추 한 줄 ── */
const CVS = ['mx', 'kinds', 'list', 'ord', 'grp'];
function cellsHTML(t){
  if(!CVS.includes(CV)) CV = CVS.includes(cvLoad()) ? cvLoad() : (innerWidth >= 900 ? 'mx' : 'list');
  const grpN = A.SUBS.filter(s => s.grp && !s.removed).length;
  const kindN = A.SUBS.filter(s => !s.removed && !s.grp && s.kind !== 'subj').length;
  const tb = (k, l, n) => `<button data-cv="${k}" class="${CV === k ? 'on' : ''}" role="tab" aria-selected="${CV === k}">${l}${n ? ` <i class="cv-n">${n}</i>` : ''}</button>`;
  const tabs = `<div class="cv-tabs" role="tablist">${tb('mx', '▦ 교과 한눈에')}${tb('kinds', '🗂 담임 칸 · 공통', kindN)}${tb('list', '☰ 반별로')}${tb('ord', '↕ 출력 순서')}${tb('grp', '👥 조별 과목', grpN)}</div>`;
  const tool = CV === 'ord' ? '' : `<div class="cv-tool"><button class="nh-btn sm g" data-st="addsubj">＋ 과목 더하기</button>${CV === 'list' ? '<button class="nh-btn sm" data-st="fromtt" title="고른 반에 시간표의 새 과목을 더해요">📅 시간표에서 새 과목</button>' : ''}<button class="nh-btn sm" data-st="inherit">↩ 지난 학기 평가 틀</button><button class="nh-btn sm" data-st="kdoff" aria-pressed="${!!t.kdOff}" title="출력에서 과목 이름 옆 작은 글(교과 · 시험)을 이 학기 모든 과목에서 한 번에 끄거나 켜요">🏷 과목명 꼬리표: ${t.kdOff ? '모두 꺼짐' : '켜짐'}</button><button class="nh-btn sm" data-st="shareall" title="같은 이름 과목을 여러 반이 한 평가 틀로 쓰게 묶어요 — 한 곳에서 고치면 묶인 반 모두 바뀌어요 (학생 입력 · 점수는 반마다)">🔗 같은 과목 함께 쓰기</button></div>`;
  if(CV === 'ord') return tabs + `<div id="ord-root">${ordHTML(t)}</div>`;
  if(CV === 'mx') return tabs + tool + `<div id="mx-root">${mxHTML(t)}</div>
    <div class="nh-desc" style="margin-top:12px">💡 담임평가 · 출결 · 특별활동 같은 칸은 <b>«🗂 담임 칸 · 공통»</b>, 칸 이름(출력 이름) · 듣는 학생은 <b>«☰ 반별로»</b>, 교과 순서는 <b>«↕ 출력 순서»</b>에서 해요.</div>`;
  if(CV === 'kinds') return tabs + tool + kindsHTML(t);
  if(CV === 'grp') return tabs + tool + `<div data-grp>${GRP.paneHTML(A)}</div>`;
  return tabs + tool + cellsListHTML(t);
}
/* 🗂 담임 칸 · 공통 — 칸 종류 × 반: 켜면 그 반에 칸(담임이 맡음) · 끄면 «뺀 칸»으로 보관 (글 그대로, 다시 켜면 돌아옴) */
const KIND_ORDER = ['hr', 'att', 'act', 'parent', 'vision', 'camp', 'book', 'serve'];
const kindSecs = t => (t.sections || []).slice().sort((a, b) => (Number(a.gradeNo) || 99) - (Number(b.gradeNo) || 99));
const kindCell = (sec, k) => A.SUBS.find(s => s.secId === sec.id && s.kind === k && !s.removed && !s.grp) || null;
function kindsHTML(t){
  const secs = kindSecs(t);
  if(!secs.length) return '<div class="nh-info">아직 반이 없어요 — «🏫 반 · 담임»에서 반을 더해 주세요.</div>';
  const hrItems = ((t.hr || {}).items || []).map(x => x.t).filter(Boolean).join(', ') || '품성 및 학교생활';
  const set = k => k === 'hr' ? `<button class="nh-btn xs" data-st="hritems" title="새로 만드는 담임평가 칸에 쓰여요">항목 이름: ${esc(hrItems)} ✏️</button>`
    : k === 'act' ? '<button class="nh-btn xs" data-jump="lists" title="특별활동 목록은 공통 목록에서">📋 활동 목록 고치기</button>'
    : ['parent', 'vision', 'camp'].includes(k) ? '<button class="nh-btn xs" data-jump="lists">📋 공통 목록</button>' : '';
  const cols = `grid-template-columns:minmax(170px,210px) repeat(${secs.length},minmax(120px,1fr)) minmax(170px,1.2fr)`;
  const rows = KIND_ORDER.filter(k => C.KINDS[k]).map((k, i) => {
    const on = secs.filter(sec => kindCell(sec, k)).length;
    return `<div class="kd-r${i % 2 ? ' z' : ''}" style="${cols}"><div class="kd-n"><span class="kd-t">${esc(C.KINDS[k].icon)} ${esc(C.KINDS[k].ko.split(' (')[0])}</span><span class="kd-m"><small>${on ? `${on}반` : '안 씀'}</small>
        <button class="kd-all" data-kall="${k}" title="${on === secs.length ? '모든 반에서 빼기' : '모든 반에 켜기'}">${on === secs.length ? '모두 끄기' : '모두 켜기'}</button></span></div>
      ${secs.map(sec => { const c = kindCell(sec, k);
        if(!c) return `<div class="kd-c"><button class="kd-b" data-kon="${k}|${esc(sec.id)}" aria-pressed="false" aria-label="${esc(C.secLabel(sec))} ${esc(C.KINDS[k].ko)} 켜기" title="켜기"></button></div>`;
        const st = C.stateOf(c); const nt = !(c.teacherUids || []).length;
        return `<div class="kd-c on"><button class="kd-b on" data-kon="${k}|${esc(sec.id)}" aria-pressed="true" aria-label="${esc(C.secLabel(sec))} ${esc(C.KINDS[k].ko)} 끄기" title="${c.state === 'done' ? '승인되어 잠김' : '끄기'}"${c.state === 'done' ? ' disabled' : ''}>✓</button>
          <span class="kd-w"><b class="${nt ? 'q' : ''}">${nt ? '미정' : esc(names(c.teacherUids).join(', ') || '(명부에 없는 분)')}</b>${c.state !== 'draft' ? `<small class="ch ${st.tone}">${esc(st.ko)}</small>` : ''}</span>
          <button class="kd-e" data-tch="${esc(c.id)}" title="맡은 선생님 바꾸기" aria-label="${esc(C.secLabel(sec))} ${esc(C.KINDS[k].ko.split(' (')[0])} 맡은 선생님 바꾸기">✏️</button></div>`; }).join('')}
      <div class="kd-s">${on ? `<button class="nh-btn xs" data-khr="${k}" title="켜진 반마다 그 반 나학평 담임이 맡게 해요">🏫 모두 담임으로</button>` : ''}${set(k)}</div></div>`; }).join('');
  return `<div class="nh-desc" style="margin:0 0 8px">반마다 쓸 칸을 켜고 꺼요. <b>켜면</b> 그 반 나학평 담임이 맡는 칸이 생기고, <b>끄면</b> «뺀 칸»으로 보관해요 — 이미 쓴 글은 지우지 않고, 다시 켜면 돌아와요. 승인된 칸은 끌 수 없어요.</div>
    <div class="kd-tw"><div class="kd-t" style="min-width:${360 + secs.length * 124}px">
      <div class="kd-r kd-h" style="${cols}"><div class="kd-n">칸 종류</div>${secs.map(sec => `<div class="kd-hc"><b>${esc(sec.gradeNo || '')}</b> ${esc(C.secLabel(sec))}</div>`).join('')}<div class="kd-hc">설정</div></div>
      ${rows}</div></div>`;
}
async function kindOn(sec, k){
  const old = A.SUBS.filter(s => s.secId === sec.id && s.kind === k && s.removed && !s.grp && !s.grpTo).sort((a, b) => (Number(b.rmAt) || 0) - (Number(a.rmAt) || 0))[0];
  if(old){ await save(old.id, old.state === 'done' ? { removed: false } : { removed: false, turn: C.turnOf(Object.assign({}, old, { removed: false })), rmAt: FS.deleteField(), rmBy: FS.deleteField() }); return 'back'; }      // 승인된 칸은 규칙상 removed 만 (trashBack 과 같음)
  await newCell(sec, k); return 'new';
}
async function kindOff(c){ await save(c.id, Object.assign({ removed: true, turn: [] }, rmStamp(c))); }
async function kindHrFlag(){      // 담임평가를 쓰는 반이 있는지 — 새 반을 더할 때 담임평가 칸을 같이 만들지 정함
  const t = A.TERM; const on = A.SUBS.some(s => s.kind === 'hr' && !s.removed && !s.grp);
  if(!!(t.hr && t.hr.on) !== on){ try{ await saveTerm({ hr: Object.assign({}, t.hr || {}, { on }) }); }catch(e){ console.warn(e); } }
}
async function kindToggle(k, secId){
  const sec = A.secOf(secId); if(!sec || !C.KINDS[k]) return;
  const c = kindCell(sec, k); const nm = `${C.secLabel(sec)} ${C.KINDS[k].ko.split(' (')[0]}`;
  try{
    if(c){
      if(isLocked(c)) return;
      const ent = await A.getEntry(c.id, true); const n = Object.keys((ent && ent.rows) || {}).length;
      if(!(await A.confirm('칸 끄기', `<b>${esc(nm)}</b> 칸을 끌까요?<br>출력과 맡은 선생님의 «내 할 일»에서 빠져요.${n ? `<br><b>이미 ${n}명 입력이 있어요</b> — 지우지 않고 보관해요 (다시 켜면 돌아와요).` : ''}`, '끄기', true))) return;
      const c2 = A.subOf(c.id);      // 묻는 사이 바뀌었을 수 있어 — 지금 모습으로
      if(!c2 || c2.removed) return; if(isLocked(c2)) return;
      await kindOff(c2); A.toast(`${nm} 칸을 껐어요 — 다시 켜면 돌아와요.`);
    } else { const r = await kindOn(sec, k); A.toast(r === 'back' ? `${nm} — 보관해 둔 칸을 다시 켰어요 ✓` : `${nm} 칸을 켰어요 ✓`); }
    if(k === 'hr') await kindHrFlag();
    try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
  }catch(e){ A.toast('바꾸지 못했어요 — ' + A.errText(e), 'err'); }
  finally{ PANE = 'cells'; rerender(); }      // 취소 · 잠김으로 돌아가도 단추가 다시 눌리게
}
async function kindAll(k){
  const secs = kindSecs(A.TERM); const nm = C.KINDS[k].ko.split(' (')[0];
  const offAll = secs.every(sec => kindCell(sec, k));
  if(offAll){
    const L = secs.map(sec => kindCell(sec, k)).filter(Boolean); const lk = L.filter(c => c.state === 'done'); const ok = L.filter(c => c.state !== 'done');
    if(!ok.length) return A.toast('모두 승인되어 잠긴 칸이에요.', 'err');
    if(!(await A.confirm('모든 반에서 끄기', `<b>${esc(nm)}</b> 칸을 ${ok.length}반에서 끌까요? 이미 쓴 글은 보관해요 (다시 켜면 돌아와요).${lk.length ? `<br>승인된 ${lk.length}반은 그대로 두어요.` : ''}`, '모두 끄기', true))) return;
    const res = await mxEach(ok, s => kindOff(s), '칸을 끄는 중…');
    A.toast(`${nm} — ${res.n}반에서 껐어요${res.bad ? ` · ${res.bad}반은 못 끔` : ''}`, res.bad ? 'err' : '');
  } else {
    const todo = secs.filter(sec => !kindCell(sec, k));
    if(!(await A.confirm('모든 반에 켜기', `<b>${esc(nm)}</b> 칸을 아직 없는 ${todo.length}반에 켤까요? 그 반 나학평 담임이 맡아요 (보관해 둔 칸이 있으면 그대로 돌아와요).`, '모두 켜기'))) return;
    window.showLoading && showLoading('칸을 켜는 중…'); let n = 0, bad = 0;
    try{ for(const sec of todo){ try{ await kindOn(sec, k); n++; }catch(e){ bad++; console.warn('켜기', sec.id, e); } } } finally{ window.hideLoading && hideLoading(); }
    A.toast(`${nm} — ${n}반에 켰어요 ✓${bad ? ` · ${bad}반은 못 켬` : ''}`, bad ? 'err' : '');
  }
  if(k === 'hr') await kindHrFlag();
  try{ await applyReview(A.TERM); }catch(e){ console.warn(e); }
  PANE = 'cells'; rerender();
}
async function editHrItems(){
  const t = A.TERM; const cur = ((t.hr || {}).items || []).map(x => x.t).filter(Boolean).join(', ') || '품성 및 학교생활';
  const v = await A.prompt('💬 담임평가 항목 이름', '쉼표로 여러 개 — <b>새로 만드는</b> 담임평가 칸에 쓰여요 (이미 있는 칸은 그 칸의 «평가 틀»에서 고쳐요).', cur, { required: '이름을 넣어 주세요' });
  if(v == null) return;
  const old = ((t.hr || {}).items || []);
  const all = [...new Set(String(v).split(',').map(x => x.trim().slice(0, 60)).filter(Boolean))];
  if(all.length > 12) A.toast('항목은 12개까지예요 — 앞의 12개만 저장해요.', 'err');
  const items = all.slice(0, 12).map(x => (old.find(o => o.t === x) || { id: C.rid('n'), t: x }));
  if(!items.length) return;
  await saveTerm({ hr: Object.assign({}, t.hr || {}, { items }) }, '담임평가 항목 이름을 저장했어요 ✓'); PANE = 'cells'; rerender();
}
function cellsListHTML(t){
  const secs = t.sections || [];
  const ss = A.SUBS.filter(s => s.secId === SEC && !s.removed && !s.grp).sort((a, b) => ((a.kind === 'subj') === (b.kind === 'subj') ? 0 : a.kind === 'subj' ? -1 : 1) || (a.kind === 'subj' ? (a.order || 0) - (b.order || 0) : KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)));
  const nS = ss.filter(s => s.kind === 'subj').length;
  let z = 0;
  return `<div class="cv-sec"><select class="nh-sel" data-csec aria-label="반 고르기">${secs.map(s => `<option value="${esc(s.id)}"${s.id === SEC ? ' selected' : ''}>${esc(C.secLabel(s))}</option>`).join('')}</select><span class="nh-desc" style="margin:0">교과 ${nS} · 담임 칸 ${ss.length - nS} — 순서는 «↕ 출력 순서», 담임 칸을 켜고 끄기는 «🗂 담임 칸 · 공통»에서</span></div>
    ${ss.length ? `<div class="cell-tb"><div class="cell-row cell-hd"><span>칸</span><span class="hide-m">상태</span><span class="hide-m">평가 방식</span><span class="hide-m">맡은 선생님</span><span class="hide-m">듣는 학생</span><span style="text-align:right">고치기</span></div>
      ${ss.map((s, i) => { const grpHead = i === 0 || (ss[i - 1].kind === 'subj') !== (s.kind === 'subj') ? (z = 0, `<div class="cell-sub">${s.kind === 'subj' ? `📘 교과 ${nS}` : `🗂 담임 칸 · 공통 ${ss.length - nS}`}</div>`) : '';
        return grpHead + `<div class="cell-row${(z++) % 2 ? ' z' : ''}">
        <div class="cl-n"><span class="cl-ic">${esc(s.kind === 'subj' ? '📘' : ((C.KINDS[s.kind] || {}).icon || '•'))}</span><span class="cl-t"><b data-open="${esc(s.id)}" title="이 칸 열기">${esc(A.subLabel(s))}</b>${s.printName ? `<small>출력: ${esc(s.printName)}</small>` : ''}${s.kind === 'subj' && (s.printKdA || s.printKdB) ? `<small>꼬리표: ${esc(C.kdOf(s, s.type) || '안 보임')}</small>` : ''}</span></div>
        <div class="hide-m cl-s">${A.stateChip(s)}</div>
        <div class="hide-m">${s.kind === 'subj' ? `<select class="nh-sel" style="height:30px;font-size:12px;width:100%" data-type="${esc(s.id)}"${s.state === 'done' ? ' disabled' : ''}>${C.TYPE_ORDER.map(k => `<option value="${k}"${s.type === k ? ' selected' : ''}>${esc(C.TYPES[k].ko)}</option>`).join('')}</select>` : A.typeChip(s)}</div>
        <div class="hide-m cl-p"><button class="nh-btn xs ic cl-e" data-tch="${esc(s.id)}" title="맡은 선생님 바꾸기" aria-label="${esc(A.subLabel(s))} 맡은 선생님 바꾸기">✏️</button><span class="cl-pp">${(s.teacherUids || []).length ? peopleChips(s.teacherUids) : '<span class="ch warn">미정</span>'}</span></div>
        <div class="hide-m">${(s.studentIds || []).length ? `<span class="ch warn" title="일부 학생만 듣는 칸">${s.studentIds.length}명</span>` : '<span class="ch gray">반 모두</span>'}</div>
        <div class="cl-a"><button class="nh-btn xs ic" data-cedit="${esc(s.id)}" title="이름 · 출력 이름">🏷 이름</button><button class="nh-btn xs ic" data-cstu="${esc(s.id)}" title="듣는 학생 고르기">👥 학생</button><button class="nh-btn xs r ic" data-cdel="${esc(s.id)}" title="이 칸 빼기">🗑</button></div>
      </div>`; }).join('')}</div>` : '<div class="nh-desc">이 반에 칸이 없어요.</div>'}`;
}
/* ── 공통 목록 ── */
function listsHTML(t){
  const L = A.LISTS || {};
  const secs = t.sections || [];
  const act = (L.activities || []).slice().sort((a, b) => (a.o || 0) - (b.o || 0));
  const secName = ids => (ids || []).length ? ids.map(id => { const s = secs.find(x => x.id === id); return s ? C.secLabel(s) : ''; }).filter(Boolean).join(', ') : '모든 반';
  return `<div class="nh-desc">학기 공통 목록이에요. 반마다 칸(특별활동 · 부모교육 · 비전트립 · 캠프)에서 이 목록을 써요. <b>목록 담당</b>으로 고른 분도 고칠 수 있어요: ${peopleChips(t.listEditors || [])} <button class="nh-btn xs" data-st="listeds">고르기</button></div>
    <div class="nh-sec">🎉 <b>특별활동</b> ${act.length}개 <span class="nh-sp"></span><button class="nh-btn xs g" data-lacts="" title="특별활동 창을 열어요 — 학사일정에서 담기 · 복사 · 날짜 · 학생마다 다르게 · 지난 기록 참고">🎉 특별활동 창 열기</button><button class="nh-btn xs" data-lpaste="activities">여러 줄 붙여넣기</button></div>
    <div class="nh-desc" style="margin:0 0 6px">활동을 더하거나 고치는 일은 «🎉 특별활동 창»에서 해요 (진행 현황의 «🎉 특별활동»과 같은 창).</div>
    <div class="tlist">${act.map((a, i) => `<div class="tl-row"><b style="color:var(--ink-3)">${i + 1}</b><div><b>${esc(a.t)}</b> <span class="ch gray">${esc(a.d || '날짜 없음')}</span> <span class="ch ${a.def === 'none' ? 'warn' : 'mint'}">${a.def === 'none' ? '고른 학생만' : '모두 참여'}</span> <span class="ch gray">${esc(secName(a.secs))}</span>${a.per ? ' <span class="ch info">학생마다 글</span>' : ''}<div class="nh-desc" style="margin:4px 0 0;white-space:pre-wrap">${esc(a.c || '')}</div></div>
      <div style="display:flex;gap:4px"><button class="nh-btn xs" data-lacts="${esc(a.id)}">고치기</button><button class="nh-btn xs r" data-ldel="activities" data-i="${esc(a.id)}">빼기</button></div></div>`).join('') || '<div class="nh-desc">아직 없어요.</div>'}</div>
    <div class="nh-sec">👪 <b>부모교육 및 과제</b> <span class="nh-sp"></span><button class="nh-btn xs g" data-ladd="parentEdu">＋ 항목</button></div>
    <div class="tlist">${(L.parentEdu || []).map((a, i) => `<div class="tl-row"><b style="color:var(--ink-3)">${i + 1}</b><div><b>${esc(a.t)}</b> <span class="ch gray">${esc(a.d || '')}</span> <span class="ch mint">${esc(C.PE_TARGET[a.target] || '부모')}</span></div>
      <div style="display:flex;gap:4px"><button class="nh-btn xs" data-ledit="parentEdu" data-i="${esc(a.id)}">고치기</button><button class="nh-btn xs r" data-ldel="parentEdu" data-i="${esc(a.id)}">빼기</button></div></div>`).join('') || '<div class="nh-desc">아직 없어요. 반마다 부모교육 칸의 «평가 틀»에서 그 반에 해당하는 항목을 골라요.</div>'}</div>
    <div class="nh-sec">🧭 <b>비전트립</b> <span class="nh-sp"></span><button class="nh-btn xs g" data-ladd="visions">＋ 비전트립</button></div>
    <div class="tlist">${(L.visions || []).map((a, i) => `<div class="tl-row"><b style="color:var(--ink-3)">${i + 1}</b><div><b>${esc(a.ref || a.theme || '비전트립')}</b> <span class="ch gray">${esc(a.period || '')}</span><div class="nh-desc" style="margin:4px 0 0">${esc(a.theme || '')}</div></div>
      <div style="display:flex;gap:4px"><button class="nh-btn xs" data-ledit="visions" data-i="${esc(a.id)}">고치기</button><button class="nh-btn xs r" data-ldel="visions" data-i="${esc(a.id)}">빼기</button></div></div>`).join('') || '<div class="nh-desc">아직 없어요.</div>'}</div>
    <div class="nh-sec">🏕 <b>캠프</b> <span class="nh-sp"></span><button class="nh-btn xs g" data-ladd="camps">＋ 캠프</button></div>
    <div class="tlist">${(L.camps || []).map((a, i) => `<div class="tl-row"><b style="color:var(--ink-3)">${i + 1}</b><div><b>${esc(a.ref || a.theme || '캠프')}</b> <span class="ch gray">${esc(a.period || '')}</span><div class="nh-desc" style="margin:4px 0 0">${esc(a.theme || '')}</div></div>
      <div style="display:flex;gap:4px"><button class="nh-btn xs" data-ledit="camps" data-i="${esc(a.id)}">고치기</button><button class="nh-btn xs r" data-ldel="camps" data-i="${esc(a.id)}">빼기</button></div></div>`).join('') || '<div class="nh-desc">아직 없어요.</div>'}</div>`;
}
/* ── 영문 · 용어 ── */
function langHTML(){
  const cfg = A.CFG || {};
  const rep = cfg.rep || [];
  const lv = cfg.levelEn || {};
  const cls = cfg.classEn || {};
  const names0 = Object.keys(C.EN_CLASS).filter(k => k !== '삼마');
  return `<div class="nh-sec">🔁 <b>기본 용어 바꾸기</b> <small>출력본에서 «기본 용어 바꾸기»를 켜면 적용 (원본은 그대로)</small></div>
    <div class="tlist" data-replist>${rep.map((r, i) => `<div class="tl-row"><b style="color:var(--ink-3)">${i + 1}</b><div><b>${esc(r.f)}</b> → <b>${esc(r.t)}</b></div><button class="nh-btn xs r" data-repdel="${i}">빼기</button></div>`).join('') || '<div class="nh-desc">아직 없어요.</div>'}</div>
    <div class="frow" style="align-items:flex-end;margin-top:6px"><div class="fl" style="max-width:200px"><label>바꿀 말</label><input class="nh-in" data-repf placeholder="예: 휴교"></div><div class="fl" style="max-width:200px"><label>새 말</label><input class="nh-in" data-rept placeholder="예: 휴업"></div><button class="nh-btn sm" data-st="repadd">＋ 더하기</button></div>
    <div class="pk" style="margin-bottom:10px">${C.REP_SUGGEST.map(r => `<button class="nh-btn xs" data-repsug="${esc(r.f)}|${esc(r.t)}">${esc(r.f)} → ${esc(r.t)}</button>`).join('')}</div>
    <div class="nh-sec">🌐 <b>영문 5단계 이름</b></div>
    <div class="frow">${C.LEVELS.map(l => `<div class="fl" style="max-width:170px"><label>${esc(l.ko)} (${l.v})</label><input class="nh-in" data-lven="${l.v}" value="${esc(lv[l.v] || l.en)}"></div>`).join('')}</div>
    <div class="nh-sec">🌐 <b>반 영문 이름</b></div>
    <div class="frow">${names0.map(k => `<div class="fl" style="max-width:170px"><label>${esc(k)}반</label><input class="nh-in" data-clsen="${esc(k)}" value="${esc(cls[k] || C.EN_CLASS[k])}"></div>`).join('')}</div>
    <div class="nh-sec">👤 <b>번역 담당</b> <small>번역 표(같은 글은 한 번 번역하면 모두에)를 고칠 수 있는 분 — 나학평 담당은 늘 됨</small></div>
    <div class="frow" style="align-items:center">${peopleChips(cfg.translators || [])}<button class="nh-btn xs" data-st="translators">고르기</button></div>
    <button class="nh-btn p sm" data-st="savelang" style="margin-top:10px">💾 영문 · 용어 저장</button>`;
}
/* ── 🖨 출력 모양 (v144) — 표지 · 속지 · 마지막 확인 칸 (nhpConfig/main.print · 모든 학기 기본) ── */
let PRT = null;
let CFG0 = {};      // ⏱ v211 화면을 열 때의 nhpConfig/main — 저장 전에 화면이 A.CFG 를 바로 고치므로 «직전» 값은 여기서
function printSummary(){ const d = C.TH.pick(A.CFG); return `표지 ${C.TH.coverLabel(d.cover)} · 속지 ${C.TH.innerLabel(d.inner)}${d.inner !== 'old' ? ' · 음영 ' + C.TH.shadeLabel(d.shade) : ''}${d.sign && d.sign.on ? ' · 확인 칸' : ''}${d.wm ? '' : ' · 워터마크 끔'}`; }
/* 음영 보기 — 예시 5단계 표 (가상 글) */
function shadeSampleHTML(){
  const inner = PRT.inner || C.TH.innerForCover(PRT.cover);
  if(inner === 'old') return '<div class="nh-desc" style="margin:4px 0 0">예전 모양 속지는 예전 그대로 (머리 줄 파란 음영)예요.</div>';
  const mk = v => [1, 2, 3, 4, 5].map(i => ({ mk: 1, x: i === v ? 'O' : '' }));
  const t = { cls: 'eval', cols: [12, 53, 7, 7, 7, 7, 7], rows: [
    { hd: 1, cells: [{ x: '평가', cs: 2 }].concat(C.LEVELS.map(l => ({ x: l.ko, sm: 1 }))) },
    { cells: [{ x: '태도', rs: 2, b: 1, kd: 'tx', gp: 1 }, { x: '수업 준비를 갖추고 바른 자세로 참여한다.' }].concat(mk(1)) },
    { cells: [{ x: '설명을 조용히 듣고 집중한다.' }].concat(mk(2)) },
    { cells: [{ x: '이해', rs: 3, b: 1, kd: 'tx', gp: 1 }, { x: '배운 내용을 자기 말로 설명한다.' }].concat(mk(2)) },
    { cells: [{ x: '질문에 알맞게 답한다.' }].concat(mk(3)) },
    { cells: [{ x: '모둠 활동에서 맡은 일을 해낸다.' }].concat(mk(1)) }] };
  return `<div class="shd-pv"><div class="nr${C.themeClass(inner, PRT.shade)}" style="width:680px"><section class="nb nsub">${C.tableHTML(t, false, inner)}</section></div></div>`;
}
function sampleDoc(){
  const t = A.TERM || {}; const sec = (t.sections || [])[0] || {};
  return { lang: 'ko', cover: { term: C.termLabel(t) || '2026학년도 2학기', cls: sec.name || '이레반', grade: sec.grade || '1학년', name: '예시 학생', hr: A.staffName(sec.hrUid) || '담임' },
    blocks: [{ id: 'x1', k: 'hr', h: { t: 'hr', name: '담임평가' } }, { id: 'x2', k: 'att', h: { t: 'text', x: '출결' } }, { id: 'x3', k: 'sec', h: { t: 'fixed', key: 'subjects' } }, { id: 'x4', k: 'subj', h: { t: 'subj', name: '교과 1' } }, { id: 'x5', k: 'subj', h: { t: 'subj', name: '교과 2' } }, { id: 'x6', k: 'act', h: { t: 'fixed', key: 'act' } }] };
}
function printPaneHTML(){
  const cur = C.TH.pick(A.CFG);
  PRT = PRT || { cover: cur.cover, inner: ((A.CFG.print || {}).inner) || '', shade: cur.shade, wm: cur.wm, sign: Object.assign({ on: false, title: '학교장', principal: '', dateText: '' }, (A.CFG.print || {}).sign || {}) };
  const doc = sampleDoc();
  const tile = c => `<label class="cv-tile${PRT.cover === c.k ? ' on' : ''}" title="${esc(c.d)}"><input type="radio" name="prt-cover" value="${esc(c.k)}"${PRT.cover === c.k ? ' checked' : ''}>
      <span class="cv-mini">${c.k === 'old' ? `<span class="cv-old"><img src="${esc(A.COVER)}" alt=""><b>${esc(doc.cover.term)}</b><small>${esc(doc.cover.cls)} ${esc(doc.cover.grade)} 이름 : ${esc(doc.cover.name)}</small></span>` : `<span class="np cv-np">${C.TH.coverHTML(doc, c.k, { emblem: A.LOGO, contents: C.TH.contentsOf(doc, C.KEY_HEAD) })}</span>`}</span>
      <b>${esc(C.TH.optText(c))}</b><small>${esc(c.d)}</small></label>`;
  const autoInner = C.TH.innerForCover(PRT.cover);
  const groups = C.TH.COVER_GROUPS.map(g => `<div class="cv-g">${esc(g.ko)}</div><div class="cv-tiles">${C.TH.COVERS.filter(c => c.g === g.k).map(tile).join('')}</div>`).join('');
  return `<div class="nh-desc">표지와 속지 모양을 골라요 — <b>모든 학기 · 원본 · 출력본</b>에 기본으로 쓰여요 (원본은 «내용»만 보관하므로 모양을 바꿔도 내용은 그대로). 출력 화면과 미리보기에서 이번에만 다른 모양으로 뽑을 수도 있어요.</div>
    <div class="nh-sec">📕 <b>표지</b></div>
    ${groups}
    <div class="nh-sec">📄 <b>속지</b> <small>표지를 고르면 어울리는 속지가 저절로 — 따로 고를 수도 있어요</small></div>
    <div class="pk">${[{ k: '', ko: `표지에 맞춤 (지금: ${C.TH.innerLabel(autoInner)})`, d: '' }].concat(C.TH.INNERS).map(x => `<label class="ck" style="margin-right:14px" title="${esc(x.d || '')}"><input type="radio" name="prt-inner" value="${esc(x.k)}"${(PRT.inner || '') === x.k ? ' checked' : ''}><b>${esc(C.TH.optText(x))}</b>${x.d ? ` <small style="color:var(--ink-3)">${esc(x.d)}</small>` : ''}</label>`).join('')}</div>
    <div class="nh-sec">🎨 <b>표 음영</b> <small>모든 표 — 머리 줄 · 이름 칸은 옅게, 줄이 둘 이상이면 한 줄 걸러 더 옅게 · 선은 옅게 — 읽기 편하게 (흑백 프린터에서는 옅은 회색)</small></div>
    <div class="pk">${C.TH.SHADES.map(x => `<label class="ck" style="margin-right:14px" title="${esc(x.d)}"><input type="radio" name="prt-shade" value="${esc(x.k)}"${PRT.shade === x.k ? ' checked' : ''}><b>${esc(C.TH.optText(x))}</b> <small style="color:var(--ink-3)">${esc(x.d)}</small></label>`).join('')}</div>
    <div data-shpv>${shadeSampleHTML()}</div>
    <div class="nh-sec">🛡 <b>교표 워터마크</b> <small>모든 속지 가운데에 교표를 아주 연하게 — 표지와 검토용 출력에는 넣지 않아요</small></div>
    <label class="ck"><input type="checkbox" data-prwm${PRT.wm !== false ? ' checked' : ''}>넣기</label>
    <div class="nh-sec">✍️ <b>마지막 «확인» 칸</b> <small>«위와 같이 … 학교생활을 평가합니다» · 날짜 · 담임 / 학교장 이름과 도장 자리</small></div>
    <label class="ck"><input type="checkbox" data-prs="on"${PRT.sign.on ? ' checked' : ''}>넣기</label>
    <div class="frow" style="margin-top:6px"><div class="fl" style="max-width:160px"><label>두 번째 이름 칸</label><input class="nh-in" data-prs="title" value="${esc(PRT.sign.title || '학교장')}"></div>
      <div class="fl" style="max-width:200px"><label>이름</label><input class="nh-in" data-prs="principal" value="${esc(PRT.sign.principal || '')}" placeholder="비우면 담임만"></div>
      <div class="fl" style="max-width:240px"><label>날짜 글 (비우면 학기 끝 날짜)</label><input class="nh-in" data-prs="dateText" value="${esc(PRT.sign.dateText || '')}" placeholder="예: 2026년 12월 18일"></div></div>
    <div class="frow" style="margin-top:4px"><button class="nh-btn p sm" data-st="saveprint">💾 출력 모양 저장</button><button class="nh-btn sm" data-st="prtsample">👀 첫 반 첫 학생으로 미리보기</button>
      <span class="nh-desc" style="margin:0">흰 종이 · 표는 아주 옅은 음영만 · 가장자리 12mm 안 («처음 C안» 표지의 띠만 종이 끝까지)</span></div>
    <div data-tn>${tnHTML()}</div>`;
}
/* 🙍 v218 과목별 선생님 이름 — 출력에 넣을지 과목마다 한꺼번에 (모든 반) · 펼치면 반별로
   · 칸의 setup.noT 한 가지만 고쳐 씀 (그 칸을 고치는 중인 선생님의 틀과 섞이지 않게 — 선생님 화면은 저장할 때 서버 것과 합침)
   · 승인(잠김)된 칸은 건드리지 않음 · 함께 쓰기로 묶인 칸은 같이 맞춤 · 스위치로 언제든 되돌릴 수 있어 따로 보관하지 않음 (쓰기를 칸마다 한 번만) */
let TN_OPEN = {}, TN_PICK = {};
const tnOff = s => !!((s && s.setup) || {}).noT;
const tnName = s => ((((s.setup || {}).tn || {}).per) ? '학생마다 다르게 · ' : '') + (s.printTeacher || names(C.printTeachers(s)).join(', ') || '—');      // 👤 v248 도움(입력만) 선생님은 빼고
function tnModel(){
  const by = {}; const secs = (A.TERM && A.TERM.sections) || [];
  const secIx = s => { const i = secs.findIndex(x => x.id === s.secId); return s.grp ? 1e6 : (i < 0 ? 1e5 : i); };
  A.SUBS.filter(s => !s.removed && s.kind === 'subj').forEach(s => {
    const key = C.normKey(s.name); const r = (by[key] = by[key] || { key, name: s.name, cells: [], ord: 1e9 });
    r.cells.push(s); r.ord = Math.min(r.ord, s.order || 100);
  });
  return Object.values(by).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, 'ko')).map(r => { r.cells.sort((a, b) => secIx(a) - secIx(b)); return r; });
}
function tnHTML(){
  const t = A.TERM; if(!t || t.src === 'import') return '';
  const rows = tnModel(); if(!rows.length) return '';
  const sw = (attr, on, dis, label) => `<label class="nh-sw"><input type="checkbox" ${attr}${on ? ' checked' : ''}${dis ? ' disabled' : ''} aria-label="${esc(label)}"><span class="sw" aria-hidden="true"></span></label>`;
  const body = rows.map(r => {
    const n = r.cells.length, on = r.cells.filter(s => !tnOff(s)).length, lk = r.cells.filter(s => s.state === 'done').length;
    const free = r.cells.filter(s => s.state !== 'done'), allOn = free.length ? free.every(s => !tnOff(s)) : on === n;      // 큰 스위치는 바꿀 수 있는(잠기지 않은) 칸 기준
    const tch = new Set(); r.cells.forEach(s => (s.teacherUids || []).forEach(u => tch.add(u)));
    const shown = Array.from(new Set(r.cells.filter(s => !tnOff(s)).map(tnName)));
    const who = !on ? '— (넣지 않음)' : shown.length === 1 ? shown[0] : `반마다 다름 · ${shown[0]} …`;
    const chip = on === n ? '<span class="ch mint">모두 넣음</span>' : !on ? '<span class="ch gray">모두 뺌</span>' : `<span class="ch warn">섞임 · ${on} / ${n}</span>`;
    const open = !!TN_OPEN[r.key], pick = !!TN_PICK[r.key];
    return `<div class="tn-r${open || pick ? ' open' : ''}" data-tnrow="${esc(r.key)}"><div class="tn-nm"><b>${esc(r.name)}</b><small>선생님 ${tch.size}명${lk ? ` · 🔒 승인 ${lk}칸` : ''}</small></div><span class="tn-n">${n}칸</span><span class="tn-who" title="${esc(who)}">${esc(who)}</span><span>${chip}</span>
        <div class="tn-a">${Array.from(tch).some(u => A.staffName(u)) ? `<button class="tn-x" data-tnp="${esc(r.key)}" aria-expanded="${pick}">이름 고르기 ${pick ? '▴' : '▾'}</button>` : ''}${n > 1 ? `<button class="tn-x" data-tnx="${esc(r.key)}" aria-expanded="${open}">반별 ${open ? '▴' : '▾'}</button>` : ''}${sw(`data-tn="${esc(r.key)}"`, allOn, lk === n, `${r.name} — 출력에 선생님 이름 넣기 (모든 반)`)}</div></div>
      ${pick ? tnPickHTML(r) : ''}
      ${open ? `<div class="tn-sub">${r.cells.map(s => `<div class="tn-c${s.state === 'done' ? ' lk' : ''}"><b>${esc(A.whereOf(s))}</b><small>${s.state === 'done' ? '🔒 승인됨' : tnOff(s) ? '뺌' : '넣음'}</small>${sw(`data-tnc="${esc(s.id)}"`, !tnOff(s), s.state === 'done', `${A.whereOf(s)} ${r.name} — 출력에 선생님 이름 넣기`)}</div>`).join('')}</div>` : ''}`;
  }).join('');
  return `<div class="nh-sec">🙍 <b>과목별 선생님 이름</b> <small>출력에 넣을지 과목마다 한꺼번에 — 모든 반에 함께 적용 · 스위치를 누르면 바로 저장돼요 («출력 모양 저장»과 따로)</small></div>
    <div class="tn"><div class="tn-h"><span>과목</span><span>칸</span><span>지금 출력에 나가는 이름</span><span>지금 상태</span><span>출력에 선생님 이름</span></div>${body}
      <div class="tn-f"><span>누르면 바뀔 칸 수를 먼저 보여 주고 확인을 받아요.</span><span>🔒 승인(잠김)된 칸은 건드리지 않아요.</span><span>스위치를 다시 누르면 언제든 되돌아가요.</span><span>«이름 고르기» — 그 과목 모든 반에서 누구 이름이 나갈지 한꺼번에 (이름 나감 ↔ 도움 · 입력만).</span><span>칸 하나만 바꾸려면 그 칸 «평가 틀» 맨 아래에서도 돼요.</span></div></div>`;
}
/* 👤 v249 과목 전체(모든 반)에서 누구 이름이 나가는지 한꺼번에 — 선생님마다 «이름 나감 ↔ 도움 · 입력만»
   · 그 선생님이 맡은 칸의 setup.tn.help.<uid> 한 자리만 고쳐 씀 (학생마다 고른 것 · 다른 선생님 · 틀 · 맡은 선생님은 그대로)
   · 승인(잠김)된 칸은 건드리지 않음 · 이 설정은 칸마다 따로라 «함께 쓰기» 칸으로 번지지 않음 */
function tnPickModel(r){
  const order = [], by = {};
  r.cells.forEach(s => (s.teacherUids || []).forEach(u => { if(!A.staffName(u)) return; if(!by[u]){ by[u] = { uid: u, cells: [], on: 0, help: 0, lock: 0, fOn: 0, fHelp: 0 }; order.push(u); }
    const h = C.tnHelp(s.setup || {}).has(u); by[u].cells.push(s); if(h) by[u].help++; else by[u].on++; if(s.state === 'done') by[u].lock++; else if(h) by[u].fHelp++; else by[u].fOn++; }));      // fOn · fHelp: 바꿀 수 있는(잠기지 않은) 칸만
  return order.map(u => by[u]);
}
function tnPickHTML(r){
  const list = tnPickModel(r);
  const off = r.cells.filter(tnOff).length, fixed = r.cells.filter(s => s.printTeacher && !tnOff(s)).length;
  return `<div class="tn-sub tn-pk" data-tnpk="${esc(r.key)}"><div class="tn-pkh"><b>${esc(r.name)} — 누구 이름이 나가나요 (모든 반 · ${r.cells.length}칸)</b><small>이름을 누르면 그 선생님이 맡은 모든 반에서 «이름 나감 ↔ 도움 · 입력만»이 바뀌어요 — 도움 선생님도 입력은 똑같이 할 수 있어요</small></div>
      <div class="ktn-cs top">${list.map(x => { const n = x.cells.length, st = !x.help ? 'on' : !x.on ? 'hp' : 'mx';
        return `<button type="button" class="tnc ${st}" data-tnh="${esc(r.key)}" data-u="${esc(x.uid)}" aria-pressed="${st === 'on' ? 'true' : st === 'hp' ? 'false' : 'mixed'}"${x.lock === n ? ' disabled' : ''} title="${esc(x.cells.map(s => A.whereOf(s) + (C.tnHelp(s.setup || {}).has(x.uid) ? ' (도움)' : '')).join(' · '))}"><b>${esc(A.staffName(x.uid))}</b><small>${st === 'on' ? `이름 나감 · ${n}칸` : st === 'hp' ? `도움 · 입력만 · ${n}칸` : `섞임 · 이름 ${x.on} · 도움 ${x.help}`}</small></button>`; }).join('')}</div>
      ${off ? `<div class="ktn-w">선생님 이름을 빼 둔 칸 ${off}개는 여기서 골라도 이름이 나가지 않아요 (오른쪽 스위치).</div>` : ''}
      ${fixed ? `<div class="ktn-w">«출력 교사 이름»을 직접 적어 둔 칸 ${fixed}개는 적어 둔 이름이 나가요 (학기 설정 › 칸).</div>` : ''}</div>`;
}
async function tnHelpSet(key, uid){
  const r = tnModel().find(x => x.key === key); if(!r) return;
  const x = tnPickModel(r).find(y => y.uid === uid); if(!x) return;
  const toHelp = !x.fHelp;                                       // 바꿀 수 있는 칸이 모두 «이름 나감»일 때만 도움으로 · 도움이거나 섞였으면 이름 나감으로 (잠긴 칸은 셈에서 뺌)
  const need = x.cells.filter(s => C.tnHelp(s.setup || {}).has(uid) !== toHelp);
  const todo = need.filter(s => s.state !== 'done'), locked = need.filter(s => s.state === 'done');
  const nm = A.staffName(uid);
  if(!todo.length){ A.toast(locked.length ? `바꿀 칸 ${locked.length}개가 모두 승인되어 잠겨 있어요 — «🔓 다시 열기» 뒤에 바꿀 수 있어요.` : '이미 그렇게 되어 있어요.', locked.length ? 'err' : undefined); return; }
  const list = todo.slice(0, 14).map(s => esc(A.whereOf(s))).join(' · ') + (todo.length > 14 ? ` … 외 ${todo.length - 14}칸` : '');
  if(!(await A.confirm(`👤 ${esc(r.name)} — ${esc(nm)} 선생님`, `<b>${todo.length}칸</b>에서 ${esc(nm)} 선생님을 <b>${toHelp ? '«도움 · 입력만»으로 바꿔요 — 출력에 이름이 나가지 않아요' : '«이름 나감»으로 바꿔요 — 출력에 이름이 나가요'}</b>.<br><span style="color:var(--ink-2)">${list}</span>${locked.length ? `<br><br>🔒 승인되어 잠긴 <b>${locked.length}칸</b>은 그대로 둬요.` : ''}<br><br><span style="color:var(--ink-2)">입력 권한 · 맡은 선생님 · 평가 틀 · 학생 입력 · 검토 상태는 건드리지 않아요. 다시 누르면 되돌아가요.</span>`, toHelp ? '도움으로' : '이름 나감으로'))) return;
  let wrote = 0; const safe = /^[A-Za-z0-9_-]+$/.test(uid);
  const res = await mxEach(todo, async s => {
    const cur = C.tnHelp(s.setup || {}); if(cur.has(uid) === toHelp) return;      // 그새 이미 바뀜
    if(!(s.teacherUids || []).includes(uid)) return;
    const raw = ((s.setup || {}).tn || {}).help;
    const map = {}; cur.forEach(u => { map[u] = true; }); if(toHelp) map[uid] = true; else delete map[uid];
    const stamp = { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid };
    if(safe && !Array.isArray(raw)) await FS.updateDoc(FS.doc(A.db, 'nhpSubjects', s.id), Object.assign({ ['setup.tn.help.' + uid]: toHelp ? true : FS.deleteField() }, stamp));
    else await FS.updateDoc(FS.doc(A.db, 'nhpSubjects', s.id), Object.assign({ 'setup.tn.help': map }, stamp));      // 옛 배열 모양 · 점 주소로 못 쓰는 id
    const st = Object.assign({}, s.setup || {}); st.tn = Object.assign({}, st.tn || {}, { help: map }); s.setup = st; wrote++;
  }, '선생님 이름을 바꾸는 중…');
  setTimeout(() => { try{ const back = todo.map(s => A.subOf(s.id)).filter(s => s && !s.removed && s.state !== 'done' && (s.teacherUids || []).includes(uid) && C.tnHelp(s.setup || {}).has(uid) !== toHelp); if(back.length){ A.toast(`${back.length}칸이 그새 다시 바뀌었어요 (그 칸 선생님이 같은 때 틀을 저장) — «섞임»을 확인해 한 번 더 눌러 주세요.`, 'err'); tnRedraw(); } }catch(e){} }, 4000);
  A.toast(`${nm} 선생님 — ${wrote}칸에서 ${toHelp ? '도움(입력만)으로 바꿨어요. 출력에 이름이 나가지 않아요' : '출력에 이름이 나가요'} ✓` + (res.bad ? ` · ${res.bad}칸은 바꾸지 못했어요 (승인됐거나 저장 실패)` : '') + (locked.length ? ` · 잠긴 ${locked.length}칸은 그대로` : ''), res.bad ? 'err' : undefined);
}
function tnRedraw(){ const el = document.querySelector('[data-prt] div[data-tn]'); if(el) el.innerHTML = tnHTML(); }
/* cells: 바꾸려는 칸들 · on: true = 넣기, false = 빼기 */
async function tnSet(cells, on, label){
  // 함께 쓰기로 묶인 칸은 틀을 같이 쓰므로 함께 (안 그러면 «다름»이 되고, 누가 틀을 고칠 때 한쪽으로 덮임)
  const map = {};
  cells.forEach(c => { const s = A.subOf(c.id); if(!s || s.removed) return; map[s.id] = s; const k = C.shareOf(s, A.SUBS); if(k) C.shareMembers(k, A.SUBS).forEach(x => { if(x.kind === 'subj') map[x.id] = x; }); });
  const all = Object.values(map);
  const need = all.filter(s => tnOff(s) === on);                 // 지금 값이 바라는 것과 다른 칸만
  const todo = need.filter(s => s.state !== 'done'), locked = need.filter(s => s.state === 'done');
  const extra = todo.filter(s => !cells.some(c => c.id === s.id));
  if(!todo.length){ A.toast(locked.length ? `바꿀 칸 ${locked.length}개가 모두 승인되어 잠겨 있어요 — «🔓 다시 열기» 뒤에 바꿀 수 있어요.` : `이미 모두 ${on ? '넣게' : '빼게'} 되어 있어요.`, locked.length ? 'err' : undefined); return false; }
  const list = todo.slice(0, 14).map(s => esc(A.whereOf(s)) + (extra.includes(s) ? ` <small>(함께 쓰기 · ${esc(s.name)})</small>` : '')).join(' · ') + (todo.length > 14 ? ` … 외 ${todo.length - 14}칸` : '');
  if(!(await A.confirm(`🙍 ${esc(label)} — 선생님 이름 ${on ? '넣기' : '빼기'}`, `<b>${todo.length}칸</b>의 출력(미리보기 · 통지표 · PDF)에 선생님 이름을 <b>${on ? '넣어요' : '넣지 않아요'}</b>.<br><span style="color:var(--ink-2)">${list}</span>${locked.length ? `<br><br>🔒 승인되어 잠긴 <b>${locked.length}칸</b>은 그대로 둬요.` : ''}${extra.length ? `<br><br>🔗 «함께 쓰기»로 묶인 ${extra.length}칸도 같이 맞춰요.` : ''}<br><br><span style="color:var(--ink-2)">맡은 선생님 · 평가 틀 · 학생 입력 · 검토 상태는 건드리지 않아요. 언제든 다시 켜고 끌 수 있어요.</span>`, on ? '넣기' : '빼기'))) return false;
  let wrote = 0;
  const res = await mxEach(todo, async s => {
    if(tnOff(s) !== on) return;                                   // 그새 이미 바뀜
    await FS.updateDoc(FS.doc(A.db, 'nhpSubjects', s.id), { 'setup.noT': on ? FS.deleteField() : true, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid });
    const st = Object.assign({}, s.setup || {}); if(on) delete st.noT; else st.noT = true; s.setup = st; wrote++;
  }, '선생님 이름을 바꾸는 중…');
  // 함께 쓰는 칸의 선생님이 바로 그 순간 틀을 저장하면 한 칸이 예전 값으로 돌아갈 수 있어 — 잠시 뒤 다시 보고 알림
  setTimeout(() => { try{ const back = todo.map(s => A.subOf(s.id)).filter(s => s && !s.removed && s.state !== 'done' && tnOff(s) === on); if(back.length){ A.toast(`${back.length}칸이 그새 다시 바뀌었어요 (그 칸 선생님이 같은 때 틀을 저장) — 표에서 «섞임»을 확인해 한 번 더 눌러 주세요.`, 'err'); tnRedraw(); } }catch(e){} }, 4000);
  A.toast(`${wrote}칸 — 출력에 선생님 이름을 ${on ? '넣어요' : '넣지 않아요'} ✓` + (res.bad ? ` · ${res.bad}칸은 바꾸지 못했어요 (승인됐거나 저장 실패)` : '') + (locked.length ? ` · 잠긴 ${locked.length}칸은 그대로` : ''), res.bad ? 'err' : undefined);
  return true;
}
async function tnChange(x){
  const want = x.checked; x.checked = !want;                      // 확인 전에는 스위치를 그대로
  let cells = [], label = '';
  if(x.dataset.tn !== undefined){ const r = tnModel().find(r => r.key === x.dataset.tn); if(!r) return; cells = r.cells; label = `${r.name} (모든 반)`; }
  else { const s = A.subOf(x.dataset.tnc); if(!s) return; cells = [s]; label = `${A.whereOf(s)} ${s.name}`; }
  x.disabled = true;
  try{ await tnSet(cells, want, label); }catch(e){ A.toast('바꾸지 못했어요 — ' + A.errText(e), 'err'); }
  tnRedraw();
}
function bindPrint(el){
  const box = el.querySelector('[data-prt]'); if(!box) return;
  box.onchange = e => {
    const x = e.target;
    if(x.dataset.tn !== undefined || x.dataset.tnc !== undefined){ tnChange(x); return; }      // 🙍 v218 과목별 선생님 이름 — 바로 저장 (출력 모양 저장과 따로)
    if(x.name === 'prt-cover'){ PRT.cover = x.value; box.innerHTML = printPaneHTML(); return; }
    if(x.name === 'prt-inner' || x.name === 'prt-shade'){ PRT[x.name === 'prt-inner' ? 'inner' : 'shade'] = x.value; const pv = box.querySelector('[data-shpv]'); if(pv) pv.innerHTML = shadeSampleHTML(); return; }
    if(x.dataset.prwm !== undefined){ PRT.wm = x.checked; return; }      // v294 교표 워터마크
    if(x.dataset.prs){ PRT.sign[x.dataset.prs] = x.type === 'checkbox' ? x.checked : x.value.trim(); }
  };
}
async function savePrint(){
  const patch = { print: { cover: PRT.cover, inner: PRT.inner || '', shade: PRT.shade || '1', wm: PRT.wm !== false, sign: Object.assign({}, PRT.sign) }, updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid };
  try{ await FS.setDoc(FS.doc(A.db, 'nhpConfig', 'main'), patch, { merge: true }); if(A.keep) A.keep('cfg', { print: CFG0.print === undefined ? null : CFG0.print }, '출력 모양'); A.CFG.print = patch.print; CFG0 = JSON.parse(JSON.stringify(A.CFG)); A.SEL = null; A.toast('출력 모양을 저장했어요 ✓'); PANE = 'print'; rerender(); }
  catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); }
}
async function printSample(){
  const t = A.TERM; const sec = (t.sections || [])[0]; const sid = sec && (sec.students || [])[0];
  if(!sid) return A.toast('미리볼 학생이 없어요.', 'err');
  window.showLoading && showLoading('예시를 만드는 중…');
  const keep = A.SEL, cfg0 = A.CFG.print;
  try{
    const doc = await A.liveDoc(sec.id, sid);
    const over = { cover: PRT.cover, inner: PRT.inner || C.TH.innerForCover(PRT.cover) };
    A.SEL = over;
    A.CFG.print = { cover: PRT.cover, inner: PRT.inner || '', shade: PRT.shade || '1', wm: PRT.wm !== false, sign: PRT.sign };      // v294 음영 · 워터마크도 고른 대로 미리보기
    const pages = await A.pagesOf(doc, { draft: true });
    A.CFG.print = cfg0;
    window.hideLoading && hideLoading();
    A.showPages(pages, `예시 — ${esc(doc.cover.name)} (저장 전 모양)`, doc, { draft: true, pageOpt: { draft: true, wm: PRT.wm !== false ? A.WM : '' } });
  }catch(e){ window.hideLoading && hideLoading(); A.toast('만들지 못했어요 — ' + A.errText(e), 'err'); }
  finally{ A.SEL = keep; A.CFG.print = cfg0; }      // v294 만들다 실패해도 고르던 모양이 남지 않게
}
function importCardHTML(){
  if(!(A.CU.role === 'super' || A.isMgr)) return '';
  return `<details class="dr" data-pane="import"${PANE === 'import' ? ' open' : ''}><summary>${dh('🗂', '지난 나학평 가져오기', 'y')}<small>예전 프로그램에서 옮긴 파일 (7_보관)</small></summary><div class="db" data-imp>${IMP.cardHTML(A)}</div></details>`;
}
function bindImport(el){ const box = el.querySelector('[data-imp]'); if(box) IMP.bind(A, box); }

/* ── 설정 저장 · 동작 ── */
async function saveTerm(patch, msg){
  mine();
  const KL = { start: '학기 정보', end: '학기 정보', due: '마감 날짜', days: '수업 일수', review: '검토 순서', depts: '부서 묶음', staffDept: '선생님 묶음', listEditors: '목록 담당', hr: '담임평가 항목', status: '학기 상태', kdOff: '과목명 꼬리표' };
  const kb = {}; Object.keys(patch).filter(k => k !== 'finAll' && JSON.stringify(A.TERM[k] === undefined ? null : A.TERM[k]) !== JSON.stringify(patch[k] === undefined ? null : patch[k])).forEach(k => { kb[k] = A.TERM[k] === undefined ? null : JSON.parse(JSON.stringify(A.TERM[k])); });      // 실제로 바뀌는 칸의 직전 값만
  try{ await FS.updateDoc(FS.doc(A.db, 'nhpTerms', A.TERM.id), Object.assign({}, patch, { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid })); if(A.keep) A.keep('term', kb, [...new Set(Object.keys(kb).map(k => KL[k] || k))].join(' · ')); Object.assign(A.TERM, patch); if(msg) A.toast(msg); return true; }
  catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); return false; }
}
async function saveReview(R){
  const t = Object.assign({}, A.TERM, { review: R });
  const finAll = C.finAllOf(t, t.sections || []);
  window.showLoading && showLoading('검토관을 모든 칸에 적는 중…');
  try{
    if(!(await saveTerm({ review: R, finAll }))){ window.hideLoading && hideLoading(); return false; }
    const n = await applyReview(Object.assign({}, A.TERM, { review: R }));
    A.toast(`검토 순서를 저장했어요 ✓ (칸 ${n}개 고침)`);
  }catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); window.hideLoading && hideLoading(); rerender(); return false; }
  window.hideLoading && hideLoading();
  rerender();
  return true;
}
async function saveLists(patch){
  mine();
  let srv = A.LISTS || {};
  try{ const d0 = await FS.getDoc(FS.doc(A.db, 'nhpLists', A.TERM.id)); srv = d0.exists() ? d0.data() : {}; }catch(e){}      // ⏱ v211 보관할 «직전»은 서버의 지금 값 (그 사이 다른 분이 고친 것도 남게)
  const kb = {}; Object.keys(patch).forEach(k => { if(JSON.stringify(srv[k] === undefined ? null : srv[k]) !== JSON.stringify(patch[k] === undefined ? null : patch[k])) kb[k] = srv[k] === undefined ? null : srv[k]; });
  try{ await FS.setDoc(FS.doc(A.db, 'nhpLists', A.TERM.id), Object.assign({ termId: A.TERM.id }, patch), { merge: true }); if(A.keep) A.keep('lists', kb, '공통 목록'); Object.assign(A.LISTS, patch); A.toast('목록을 저장했어요 ✓'); return true; }
  catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); return false; }
}
function rerender(){ const el = document.getElementById('nh-body'); if(el) render(A, el, PANE); }
async function newCell(sec, kind, name, extra){
  mine();
  const t = A.TERM;
  const ss = A.SUBS.filter(s => s.secId === sec.id && !s.removed);
  let cell;
  if(kind === 'subj'){
    const maxO = ss.filter(s => s.kind === 'subj').reduce((m, s) => Math.max(m, s.order || 100), 99);
    cell = Object.assign({ kind: 'subj', name, order: maxO + 1, type: 'E', setup: C.emptySetup('E'), teacherUids: [], secId: sec.id, termId: t.id, org: C.ORG, studentIds: [] }, extra || {});
  } else cell = specialCell(kind, sec, t.id, (t.hr && t.hr.items) || []);
  const data = finalizeCell(cell, t, sec);
  const ref = FS.doc(FS.collection(A.db, 'nhpSubjects'));
  await FS.setDoc(ref, Object.assign(data, { createdAt: FS.serverTimestamp(), updatedBy: A.CU.uid }));
  return ref.id;
}
function bindSetup(el){
  const t = A.TERM;
  el.querySelectorAll('[data-csec]').forEach(s => s.onchange = () => { SEC = s.value; PANE = 'cells'; rerender(); });
  mxBind(el);
  ordBind(el);
  el.onclick = async e => {
    const b = e.target.closest('button'); if(!b) return;
    const d = b.dataset;
    if(d.jump === 'hr'){ CV = 'kinds'; cvSave(CV); PANE = 'cells'; paneSave(PANE); rerender(); return; }
    if(d.jump){ const det = el.querySelector(`details[data-pane="${d.jump}"]`); if(!det) return; det.open = true; PANE = d.jump; paneSave(PANE);
      el.querySelectorAll('[data-jump]').forEach(x => x.classList.toggle('on', x === b)); det.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if(d.tnp !== undefined){ TN_PICK[d.tnp] = !TN_PICK[d.tnp]; tnRedraw(); const nb = el.querySelector(`[data-tnp="${CSS.escape(d.tnp)}"]`); if(nb) nb.focus(); return; }
    if(d.tnh !== undefined){ const k = d.tnh, u = d.u; b.disabled = true; try{ await tnHelpSet(k, u); }catch(e){ A.toast('바꾸지 못했어요 — ' + A.errText(e), 'err'); } tnRedraw(); const nb = el.querySelector(`[data-tnh="${CSS.escape(k)}"][data-u="${CSS.escape(u)}"]`); if(nb && !nb.disabled) nb.focus(); return; }
    if(d.tnx !== undefined){ TN_OPEN[d.tnx] = !TN_OPEN[d.tnx]; tnRedraw(); const nb = el.querySelector(`[data-tnx="${CSS.escape(d.tnx)}"]`); if(nb) nb.focus(); return; }
    if(d.st === 'redraw'){ rerender(); return; }
    if(d.st === 'keep'){ KEEP.openKeep(A, { saveTerm, updateSections, saveReview, saveLists, mine, applyReview: () => applyReview(A.TERM), after: () => { PRT = null; try{ CFG0 = JSON.parse(JSON.stringify(A.CFG)); }catch(e){} rerender(); } }); return; }
    if(d.cv){
      if(CV === 'ord' && d.cv !== 'ord' && ORD && ordModel(A.TERM).dirty && !(await A.confirm('저장하지 않은 순서가 있어요', '끌어서 바꾼 출력 순서를 아직 저장하지 않았어요. 버리고 다른 보기로 갈까요?', '버리고 가기'))) return;
      if(d.cv !== 'ord') ORD = null;
      CV = d.cv; cvSave(CV); PANE = 'cells'; rerender(); return; }
    if(d.st === 'saveprint'){ await savePrint(); return; }
    if(d.st === 'shareall'){ await shareAll(); return; }
    if(d.st === 'prtsample'){ await printSample(); return; }
    if(d.st === 'saveinfo'){
      const p = { due: {} };
      el.querySelectorAll('[data-ti]').forEach(i => { p[i.dataset.ti] = i.value; });
      el.querySelectorAll('[data-td]').forEach(i => { p.due[i.dataset.td] = i.value; });
      if(p.start && p.end && p.start > p.end) return A.toast('시작이 끝보다 뒤예요.', 'err');
      // v206 마감 차례 확인 — 입력 ≤ 검토 ≤ 최종 승인 (거꾸로면 한 번 물어봄 · 막지는 않음)
      { const D = p.due, L = [['entry', '입력 마감'], ['review', '검토 마감'], ['final', '최종 승인 마감']].filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(D[k] || ''));
        const bad = L.find(([k], i) => i > 0 && D[k] < D[L[i - 1][0]]);
        if(bad){ const prev = L[L.indexOf(bad) - 1];
          if(!(await A.confirm('마감 날짜 확인', `<b>${bad[1]}</b>(${A.esc(D[bad[0]])})이 <b>${prev[1]}</b>(${A.esc(D[prev[0]])})보다 앞이에요. 이대로 저장할까요?`, '이대로 저장'))) return; } }
      await saveTerm(p, '학기 정보를 저장했어요 ✓'); return;
    }
    if(d.st === 'resync'){ await resyncStudents(); return; }
    if(d.st === 'addsec'){ await addSection(); return; }
    if(d.sstu){ await editSecStudents(d.sstu); return; }
    if(d.st === 'addsubj'){ mxAddSubj(mxModel(t), CV === 'list' ? SEC : ''); return; }      // v253 모든 탭 같은 창 (반별로에서는 그 반을 골라 둠)
    if(d.kon){ const [k, sid] = d.kon.split('|'); b.disabled = true; await kindToggle(k, sid); return; }
    if(d.kall){ await kindAll(d.kall); return; }
    if(d.khr){ const L = kindSecs(A.TERM).map(sec => kindCell(sec, d.khr)).filter(Boolean); if(L.length){ PANE = 'cells'; await mxHr(L); } return; }
    if(d.st === 'hritems'){ await editHrItems(); return; }
    if(d.st === 'fromtt'){ await fromTimetable(); return; }
    if(d.st === 'kdoff'){ const off = !t.kdOff;      // v290 과목명 꼬리표 한 번에 끄기 · 켜기 (칸마다 정한 꼬리표는 그대로 보관)
      if(await saveTerm({ kdOff: off }, off ? '과목명 꼬리표를 모두 껐어요 — 출력에 «교과 · 시험» 같은 글이 나오지 않아요.' : '과목명 꼬리표를 다시 켰어요 ✓ 칸마다 정한 꼬리표대로 나와요.')){ PANE = 'cells'; rerender(); } return; }
    if(d.st === 'inherit'){ await inheritNow(); return; }
    if(d.tch){
      const s = A.subOf(d.tch); if(!s) return;
      if(isLocked(s)) return;
      const r = await pickPeople(A, `${A.subLabel(s)} — 맡은 선생님`, s.teacherUids || [], { help: '여러 분을 고르면 모두 입력할 수 있어요 (같은 칸을 함께 씀).' });
      if(r == null) return;
      const nd = Object.assign({}, s, { teacherUids: r });
      try{ await save(s.id, { teacherUids: r, turn: C.turnOf(nd) }); await applyReview(A.TERM); A.toast('맡은 선생님을 바꿨어요 ✓'); PANE = 'cells'; rerender(); }
      catch(err){ A.toast('바꾸지 못했어요 — ' + A.errText(err), 'err'); }
      return;
    }
    if(d.cedit){ if(!isLocked(A.subOf(d.cedit))) await editCellName(d.cedit); return; }
    if(d.cstu){ if(!isLocked(A.subOf(d.cstu))) await editCellStudents(d.cstu); return; }
    if(d.cdel){
      const s = A.subOf(d.cdel); if(!s || isLocked(s)) return;
      const ent = await A.getEntry(s.id, true);
      const n = Object.keys((ent && ent.rows) || {}).length;
      const ok = await A.confirm('칸 빼기', `«${esc(A.subLabel(s))}» 칸을 뺍니다.${n ? `<br><b>이미 ${n}명 입력이 있어요</b> — 지우지 않고 보관해요 (같은 종류 칸을 다시 더하면 돌아와요 · 과목은 «＋ 과목 더하기»가 아니라 나학평 담당에게 되살리기를 부탁하세요).` : ''}`, '빼기', true);
      if(!ok) return;
      try{ await save(s.id, Object.assign({ removed: true, turn: [] }, rmStamp(s))); A.toast('칸을 뺐어요.'); PANE = 'cells'; rerender(); }
      catch(err){ A.toast('빼지 못했어요 — ' + A.errText(err), 'err'); }
      return;
    }
    if(d.st === 'listeds'){ const r = await pickPeople(A, '공통 목록 담당', t.listEditors || []); if(r != null){ await saveTerm({ listEditors: r }, '목록 담당을 저장했어요 ✓'); PANE = 'lists'; rerender(); } return; }
    if('lacts' in d){ A.afterActs = () => { A.afterActs = null; PANE = 'lists'; rerender(); }; await ACTS.openActs(A, d.lacts || undefined); return; }
    if(d.ladd || d.ledit){ await editListItem(d.ladd || d.ledit, d.i); return; }
    if(d.ldel){
      const k = d.ldel; const arr = (A.LISTS[k] || []).filter(x => x.id !== d.i);
      if(!(await A.confirm('목록에서 빼기', '이 항목을 뺄까요? (반마다 체크한 기록은 남아 있어요)', '빼기', true))) return;
      if(await saveLists({ [k]: arr })){ PANE = 'lists'; rerender(); } return;
    }
    if(d.lpaste){ await pasteActivities(); return; }
    if(d.st === 'repadd' || d.repsug){
      let f, tt;
      if(d.repsug){ [f, tt] = d.repsug.split('|'); } else { f = el.querySelector('[data-repf]').value.trim(); tt = el.querySelector('[data-rept]').value.trim(); }
      if(!f) return A.toast('바꿀 말을 넣어 주세요.', 'err');
      A.CFG.rep = (A.CFG.rep || []).filter(r => r.f !== f).concat([{ f, t: tt }]);
      PANE = 'lang'; rerender(); A.toast('«저장»을 누르면 적용돼요.'); return;
    }
    if(d.repdel != null && d.repdel !== undefined && b.hasAttribute('data-repdel')){ A.CFG.rep = (A.CFG.rep || []).filter((r, i) => i !== +d.repdel); PANE = 'lang'; rerender(); return; }
    if(d.st === 'translators'){ const r = await pickPeople(A, '번역 담당', A.CFG.translators || []); if(r != null){ A.CFG.translators = r; PANE = 'lang'; rerender(); A.toast('«저장»을 누르면 적용돼요.'); } return; }
    if(d.st === 'savelang'){
      const lv = {}; el.querySelectorAll('[data-lven]').forEach(i => { lv[i.dataset.lven] = i.value.trim(); });
      const cls = {}; el.querySelectorAll('[data-clsen]').forEach(i => { cls[i.dataset.clsen] = i.value.trim(); });
      const patch = { rep: A.CFG.rep || [], levelEn: lv, classEn: cls, translators: A.CFG.translators || [], updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid };
      try{ await FS.setDoc(FS.doc(A.db, 'nhpConfig', 'main'), patch, { merge: true }); if(A.keep){ const kb = {}; ['rep', 'levelEn', 'classEn', 'translators'].forEach(k => { if(JSON.stringify(CFG0[k] === undefined ? null : CFG0[k]) !== JSON.stringify(patch[k] === undefined ? null : patch[k])) kb[k] = CFG0[k] === undefined ? null : CFG0[k]; }); A.keep('cfg', kb, '영문판 설정'); } Object.assign(A.CFG, patch); CFG0 = JSON.parse(JSON.stringify(A.CFG)); A.toast('저장했어요 ✓'); }
      catch(err){ A.toast('저장하지 못했어요 — ' + A.errText(err), 'err'); }
      return;
    }
  };
  el.onchange = async e => {
    const x = e.target;
    if(x.dataset.shr){ await changeHomeroom(x.dataset.shr, x.value); return; }
    if(x.dataset.type){
      const s = A.subOf(x.dataset.type); if(!s) return;
      if(isLocked(s)){ x.value = s.type; return; }
      const ok = await A.confirm('평가 방식 바꾸기', `«${esc(A.subLabel(s))}»을(를) <b>${esc(C.TYPES[x.value].ko)}</b>(으)로 바꿀까요?<br>이미 입력한 내용은 지우지 않고 남겨 둬요 (방식을 되돌리면 다시 보여요).`, '바꾸기');
      if(!ok){ x.value = s.type; return; }
      try{ await save(s.id, { type: x.value, setup: C.setupForType(s.setup, x.value) }); A.toast('바꿨어요 ✓'); }
      catch(err){ A.toast('바꾸지 못했어요 — ' + A.errText(err), 'err'); x.value = s.type; }
    }
  };
}
async function changeHomeroom(secId, uid){
  let oldUid = '';
  const secs = await updateSections(list => list.map(s => { if(s.id !== secId) return s; oldUid = s.hrUid || ''; return Object.assign({}, s, { hrUid: uid }); }));
  if(!secs) return;
  const special = A.SUBS.filter(s => s.secId === secId && s.kind !== 'subj' && !s.removed && s.state !== 'done' && (s.teacherUids || []).includes(oldUid));
  let moveSp = false;
  if(special.length && uid) moveSp = await A.confirm('담임이 맡은 칸도 바꿀까요?', `${esc(C.secLabel(A.secOf(secId)))}의 ${special.map(s => esc(A.subLabel(s))).join(', ')} 칸을 ${esc(A.staffName(oldUid) || '예전 담임')} → <b>${esc(A.staffName(uid))}</b> 선생님께 넘길까요?`, '넘기기');
  window.showLoading && showLoading('검토관을 다시 적는 중…');
  try{
    if(moveSp){
      for(const s of special){ const tu = C.uniq((s.teacherUids || []).filter(u => u !== oldUid).concat([uid])); await save(s.id, { teacherUids: tu, turn: C.turnOf(Object.assign({}, s, { teacherUids: tu })) }); }
    }
    const n = await applyReview(A.TERM);
    A.toast(`담임을 바꿨어요 ✓${n ? ` (검토 칸 ${n}개 고침)` : ''}`);
  }catch(e){ A.toast('일부를 고치지 못했어요 — ' + A.errText(e), 'err'); }
  window.hideLoading && hideLoading();
}
async function resyncStudents(){
  const t = A.TERM;
  A.CLASSES = null;
  const cls = (await A.loadClasses()).filter(c => Number(c.year) === Number(t.year) && c.org === C.ORG);
  const fresh = C.sectionsFromClasses(cls, A.STU, s => (window.StuStatus ? StuStatus.enrolled(s) : (s.status || 'active') !== 'quit'));
  const diffs = [];
  const secs = (t.sections || []).map(s => {
    const f = fresh.find(x => x.id === s.id);
    if(!f) return s;
    f.students = f.students.filter(x => !outOf(s).includes(x));      // v208 «뺀 학생»은 다시 맞춰도 빼 둠
    const add = f.students.filter(x => !(s.students || []).includes(x)), rm = (s.students || []).filter(x => !f.students.includes(x));
    if(add.length || rm.length) diffs.push({ s, add, rm });
    return Object.assign({}, s, { students: f.students.slice() });
  });
  const newSecs = fresh.filter(f => !(t.sections || []).some(s => s.id === f.id));
  if(!diffs.length && !newSecs.length) return A.toast('반편성과 같아요 — 바꿀 것이 없어요.');
  const ok = await A.confirm('반편성에서 학생 다시 맞추기', diffs.map(x => `<b>${esc(C.secLabel(x.s))}</b> ${x.add.length ? `· 새로 ${x.add.map(A.stuName).map(esc).join(', ')}` : ''} ${x.rm.length ? `· 빠짐 ${x.rm.map(A.stuName).map(esc).join(', ')}` : ''}`).join('<br>') +
    (newSecs.length ? `<br><br>반편성에 새 반이 있어요: ${newSecs.map(s => esc(C.secLabel(s))).join(', ')} — «＋ 반 더하기»로 넣을 수 있어요.` : '') +
    '<br><br><span style="color:var(--ink-2)">빠진 학생이 이미 쓴 입력은 지우지 않고 보관해요. «뺀 학생»(휴학 등)은 그대로 빼 둬요.</span>', '맞추기');
  if(!ok) return;
  void secs;
  const ok2 = await updateSections(list => list.map(s => { const f = fresh.find(x => x.id === s.id); return f ? Object.assign({}, s, { students: f.students.filter(x => !outOf(s).includes(x)) }) : s; }));
  if(ok2){ A.toast('학생을 다시 맞췄어요 ✓'); PANE = 'secs'; rerender(); }
}
async function addSection(){
  const t = A.TERM;
  A.CLASSES = null;
  const cls = (await A.loadClasses()).filter(c => Number(c.year) === Number(t.year) && c.org === C.ORG);
  const fresh = C.sectionsFromClasses(cls, A.STU, s => (window.StuStatus ? StuStatus.enrolled(s) : (s.status || 'active') !== 'quit')).filter(f => !(t.sections || []).some(s => s.id === f.id));
  if(!fresh.length) return A.toast('반편성에 더할 반이 없어요.');
  const m = A.modal('＋ 반 더하기', fresh.map(s => `<label class="ck" style="display:flex"><input type="checkbox" value="${esc(s.id)}">${esc(C.secLabel(s))} · ${s.students.length}명</label>`).join(''), '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>더하기</button>');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const ids = Array.from(m.box.querySelectorAll('input:checked')).map(i => i.value);
    if(!ids.length) return;
    const add = fresh.filter(f => ids.includes(f.id)).map(s => ({ id: s.id, classId: s.classId, name: s.name, grade: s.grade, gradeNo: s.gradeNo, hrUid: s.hrUid || '', students: s.students.slice() }));
    m.close();
    const secs = await updateSections(list => list.concat(add.filter(a => !list.some(x => x.id === a.id))).sort((a, b) => (a.gradeNo || 99) - (b.gradeNo || 99)));
    if(!secs) return;
    window.showLoading && showLoading('칸을 만드는 중…');
    try{ for(const s of add){ for(const k of ['att', 'parent', 'act', 'book', 'serve']) await newCell(s, k); if(A.SUBS.some(x => x.kind === 'hr' && !x.removed && !x.grp) || (t.hr && t.hr.on)) await newCell(s, 'hr'); } A.toast('반을 더했어요 — 과목은 «칸»에서 더하세요.'); }
    catch(e){ A.toast('칸을 만들지 못했어요 — ' + A.errText(e), 'err'); }
    window.hideLoading && hideLoading();
    PANE = 'cells'; SEC = add[0].id; rerender();
  };
}
/* 🚫 뺀 학생 (v208) — 반편성에는 있지만 이 학기 나학평을 쓰지 않는 학생 (휴학 · 전학 …)
   · 예전에는 빼면 이름이 사라져서 «왜 없는지» 알 수 없었음 → sec.out = { 학생: 이유 } 로 남겨 화면에 보여 줌
   · 반편성에 있는데 명단에 없는 학생(예전에 뺀 학생)도 «뺀 학생»으로 함께 보여 줌 */
const OUT_WHY = ['휴학', '전학 · 자퇴', '장기 결석', '그 밖'];
const onLeaveNow = id => { const st = A.STU[id]; try{ return !!(st && window.StuStatus && StuStatus.onLeave(st)); }catch(e){ return false; } };
export const outOf = sec => Object.keys((sec && sec.out) || {}).filter(id => !(sec.students || []).includes(id));
const outText = sec => outOf(sec).map(id => `${A.stuName(id)}(${sec.out[id] || '뺌'})`).join(', ');
async function rosterOf(sec){
  try{
    A.CLASSES = null;
    const cls = (await A.loadClasses()).filter(c => Number(c.year) === Number(A.TERM.year) && c.org === C.ORG);
    const f = C.sectionsFromClasses(cls, A.STU, st => (window.StuStatus ? StuStatus.enrolled(st) : (st.status || 'active') !== 'quit')).find(x => x.id === sec.id);
    return f ? f.students.slice() : [];
  }catch(e){ return []; }
}
let SEC_BUSY = false;
async function editSecStudents(secId){
  const sec = A.secOf(secId); if(!sec || SEC_BUSY) return;
  SEC_BUSY = true; let roster = []; try{ roster = await rosterOf(sec); }finally{ SEC_BUSY = false; }
  const cur = new Set(sec.students || []);
  const out = Object.assign({}, sec.out || {});
  Object.keys(out).forEach(id => { if(cur.has(id)) delete out[id]; });
  const auto = new Set();      // 반편성에는 있지만 명단에 없는 학생 (예전에 뺐거나 · 새로 온 학생) — 이유를 고르거나 넣기 전에는 아무것도 저장하지 않음
  roster.forEach(id => { if(!cur.has(id) && out[id] == null){ if(onLeaveNow(id)) out[id] = '휴학'; else { out[id] = ''; auto.add(id); } } });      // 지금 휴학 중이면 «휴학»으로 미리
  const m = A.modal(`${esc(C.secLabel(sec))} 학생`, `<div class="nh-desc">이 반 나학평을 쓰는 학생이에요. 이름을 누르면 <b>뺀 학생</b>으로 내려가요 — 이름은 사라지지 않고, 왜 뺐는지(휴학 등)와 함께 남아요.</div>
    <div class="fl"><label>나학평을 쓰는 학생 <span data-n1></span></label><div class="stu-chips" data-l></div></div>
    <div class="fl" style="margin-top:12px"><label>🚫 뺀 학생 — 이 학기 나학평을 쓰지 않아요 <span data-n2></span></label><div class="so-list" data-o></div></div>
    <div class="fl" style="margin-top:12px"><label>학생 더하기 (이름 찾기)</label><input class="nh-in" data-q placeholder="이름"></div><div class="stu-chips" data-r></div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>저장</button>', 'mid');
  const L = m.box.querySelector('[data-l]'), O = m.box.querySelector('[data-o]'), Rr = m.box.querySelector('[data-r]'), Qi = m.box.querySelector('[data-q]');
  const paint = () => {
    L.innerHTML = Array.from(cur).map(id => `<button class="on" data-sid="${esc(id)}" title="누르면 «뺀 학생»으로">${esc(A.stuLabel(id))}${onLeaveNow(id) ? ' <span class="so-lv">휴학 중</span>' : ''}</button>`).join('') || '<span class="nh-desc" style="margin:0">학생이 없어요.</span>';
    const ids = Object.keys(out);
    O.innerHTML = ids.length ? ids.map(id => `<div class="so-row"><b>${esc(A.stuLabel(id))}</b>${onLeaveNow(id) ? '<span class="so-lv">휴학 중</span>' : ''}
      ${auto.has(id) && !out[id] ? '<span class="so-lv" style="background:#E5EEF8;color:#1D4E89" title="반편성에는 있는데 이 명단에 없어요 — 뺄 학생이면 이유를 고르고, 아니면 «다시 넣기»">반편성에만 있음</span>' : ''}
      <select class="nh-sel" data-why="${esc(id)}" aria-label="뺀 이유"><option value=""${out[id] ? '' : ' selected'}>이유 고르기</option>${OUT_WHY.map(w => `<option${out[id] === w ? ' selected' : ''}>${w}</option>`).join('')}</select>
      <span class="nh-sp"></span><button class="nh-btn xs" data-back="${esc(id)}">다시 넣기</button></div>`).join('') : '<span class="nh-desc" style="margin:0">뺀 학생이 없어요.</span>';
    m.box.querySelector('[data-n1]').textContent = `· ${cur.size}명`; m.box.querySelector('[data-n2]').textContent = ids.length ? `· ${ids.length}명` : '';
  };
  const find = () => { const q = Qi.value.trim(); if(!q){ Rr.innerHTML = ''; return; }
    Rr.innerHTML = Object.values(A.STU).filter(st => st.org === C.ORG && (st.name || '').includes(q) && !cur.has(st.id)).slice(0, 20).map(st => `<button data-add="${esc(st.id)}">＋ ${esc(A.stuLabel(st.id))}</button>`).join(''); };
  paint();
  L.onclick = e => { const b = e.target.closest('[data-sid]'); if(!b) return; const id = b.dataset.sid; auto.delete(id); cur.delete(id); out[id] = onLeaveNow(id) ? '휴학' : ''; paint(); find(); };
  O.onclick = e => { const b = e.target.closest('[data-back]'); if(!b) return; delete out[b.dataset.back]; cur.add(b.dataset.back); paint(); find(); };
  O.onchange = e => { const x = e.target.closest('[data-why]'); if(x){ out[x.dataset.why] = x.value; paint(); } };
  Qi.oninput = find;
  Rr.onclick = e => { const b = e.target.closest('[data-add]'); if(!b) return; cur.add(b.dataset.add); delete out[b.dataset.add]; paint(); find(); };
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const students = Array.from(cur); const o = {}; Object.keys(out).forEach(id => { if(!cur.has(id) && (out[id] || !auto.has(id))) o[id] = out[id] || '뺌'; });
    const secs = await updateSections(list => list.map(x => x.id === secId ? Object.assign({}, x, { students, out: o }) : x));
    if(secs){ A.toast('학생을 저장했어요 ✓'); m.close(); PANE = 'secs'; rerender(); }
  };
}

/* v290 🏷 출력 꼬리표 («교과 · 시험») — 앞 · 뒤 고르기 (자동 · 고르기 · 빼기 · 직접 적기) */
function kdSel(side, v, keep){
  const L = side === 'a' ? C.KD_A : C.KD_B; const cur = C.kdClean(v); const own = cur && cur !== '-' && !L.includes(cur);
  const auto = side === 'a' ? '자동 (교과 · 조별)' : '자동 (평가 방식)';
  return `<select class="nh-in" data-kd="${side}">${keep ? '<option value="__keep" selected>그대로 두기</option>' : ''}<option value=""${!keep && !cur ? ' selected' : ''}>${auto}</option>${L.map(x => `<option value="${esc(x)}"${!keep && cur === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}<option value="-"${!keep && cur === '-' ? ' selected' : ''}>빼기 (안 보임)</option><option value="__own"${!keep && own ? ' selected' : ''}>직접 적기…</option></select>
    <input class="nh-in" data-kdown="${side}" maxlength="${C.KD_MAX}" placeholder="직접 적기 (${C.KD_MAX}자 안)" value="${own ? esc(cur) : ''}" style="${own ? '' : 'display:none;'}margin-top:4px">`;
}
const kdRead = (box, side) => { const s = box.querySelector(`[data-kd="${side}"]`); if(!s) return null; if(s.value === '__keep') return null; if(s.value === '__own') return C.kdClean((box.querySelector(`[data-kdown="${side}"]`) || {}).value); return s.value; };
function kdBind(box, sub, type, keep){
  const pv = box.querySelector('[data-kdpv]');
  const paint = () => { ['a', 'b'].forEach(sd => { const s = box.querySelector(`[data-kd="${sd}"]`), o = box.querySelector(`[data-kdown="${sd}"]`); if(s && o) o.style.display = s.value === '__own' ? '' : 'none'; });
    if(pv){ const a = kdRead(box, 'a'), b = kdRead(box, 'b'); const t = C.kdOf(Object.assign({}, sub || {}, a == null ? {} : { printKdA: a }, b == null ? {} : { printKdB: b }), type || 'E'); pv.innerHTML = keep ? '' : (((A.TERM && A.TERM.kdOff) ? '<b>지금은 «과목명 꼬리표: 모두 꺼짐» — 켜면 </b>' : '') + (t ? `출력에 이렇게 나와요: <b>${esc(t)}</b>` : '출력에 꼬리표가 나오지 않아요')); } };
  box.querySelectorAll('[data-kd],[data-kdown]').forEach(e => { e.oninput = paint; e.onchange = paint; });
  const setBoth = v => { ['a', 'b'].forEach(sd => { const e = box.querySelector(`[data-kd="${sd}"]`); if(e) e.value = v; }); paint(); };
  const ck = box.querySelector('[data-kdall]'); if(ck) ck.onchange = () => { ck.dataset.t = '1'; };
  const hb = box.querySelector('[data-kdhide]'), ab = box.querySelector('[data-kdauto]'); if(hb) hb.onclick = () => setBoth('-'); if(ab) ab.onclick = () => setBoth('');
  paint();
}
const kdHTML = (sub, keep) => `<div class="fl"><label>출력 꼬리표 (과목 이름 옆 작은 글 · 예: 교과 · 이수 / 특별활동 · 서술)</label>
    <div class="frow kd-row"><div class="fl" style="flex:1;min-width:150px"><small>앞</small>${kdSel('a', sub && sub.printKdA, keep)}</div><span class="kd-dot">·</span><div class="fl" style="flex:1;min-width:150px"><small>뒤</small>${kdSel('b', sub && sub.printKdB, keep)}</div></div>
    <div class="frow kd-tools">${keep ? '' : '<button type="button" class="nh-btn xs" data-kdhide>꼬리표 안 보이기</button><button type="button" class="nh-btn xs" data-kdauto>처음대로 (자동)</button>'}<span class="nh-desc" data-kdpv style="margin:0"></span></div>
    ${!keep && sub && kdSibs(sub).length ? `<label class="kd-sib"><input type="checkbox" data-kdall checked> 같은 과목 모든 반에 함께 적용 <small>(«${esc(sub.name)}» ${kdSibs(sub).length + 1}칸 · 승인되어 잠긴 칸은 그대로)</small></label>` : ''}</div>`;
/* 같은 학기 · 같은 이름의 다른 교과 칸 (조별 칸끼리 · 반 칸끼리) */
const kdSibs = sub => (A.SUBS || []).filter(x => x && !x.removed && x.kind === 'subj' && x.id !== sub.id && x.name === sub.name && !!x.grp === !!sub.grp);
async function editCellName(id){
  const s = A.subOf(id); if(!s) return;
  const m = A.modal(`${esc(A.subLabel(s))} — 이름 · 출력`, `<div class="frow">
      ${s.kind === 'subj' ? `<div class="fl"><label>과목 이름 (나학평 화면)</label><input class="nh-in" data-k="name" value="${esc(s.name || '')}"></div>` : `<div class="fl"><label>칸 이름</label><input class="nh-in" data-k="name" value="${esc(s.name || '')}"></div>`}
      <div class="fl"><label>출력 과목명 (비우면 위와 같음)</label><input class="nh-in" data-k="printName" value="${esc(s.printName || '')}"></div></div>
    ${s.kind === 'subj' ? kdHTML(s, false) : ''}
    <div class="fl"><label>출력 교사 이름 (비우면 맡은 선생님 · 외부 강사 이름 등)</label><input class="nh-in" data-k="printTeacher" value="${esc(s.printTeacher || '')}" placeholder="${esc(names(C.printTeachers(s)).join(', '))}"></div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>저장</button>');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  if(s.kind === 'subj') kdBind(m.box, s, s.type, false);
  m.box.querySelector('[data-ok]').onclick = async () => {
    const p = {}; m.box.querySelectorAll('[data-k]').forEach(i => { p[i.dataset.k] = i.value.trim(); });
    if(!p.name) return A.toast('이름을 넣어 주세요.', 'err');
    if(s.kind === 'subj'){ const a = kdRead(m.box, 'a'), b = kdRead(m.box, 'b'); if(a === '' && m.box.querySelector('[data-kd="a"]').value === '__own') return A.toast('꼬리표 앞에 넣을 글을 적어 주세요.', 'err'); if(b === '' && m.box.querySelector('[data-kd="b"]').value === '__own') return A.toast('꼬리표 뒤에 넣을 글을 적어 주세요.', 'err'); if((a || '') !== (s.printKdA || '')) p.printKdA = a || ''; if((b || '') !== (s.printKdB || '')) p.printKdB = b || ''; }      // 바뀐 쪽만 저장 — 타임머신에 헛 기록이 안 남게
    const rn = s.kind === 'subj' && p.name !== s.name; const rnOld = rn ? [C.rvKeyOf(s)] : [];
    // v290 꼬리표는 과목마다 하나 — 같은 이름 과목의 다른 반에도 (이름을 바꾸기 전 이름으로 찾음 · 승인되어 잠긴 칸은 그대로)
    const allCk = m.box.querySelector('[data-kdall]'); let sibs = [], skip = 0;
    if(s.kind === 'subj' && allCk && allCk.checked && ('printKdA' in p || 'printKdB' in p || allCk.dataset.t)){      // 꼬리표를 바꿨을 때만 (다른 것만 고치다가 다른 반 꼬리표를 덮지 않게) · 체크를 직접 만졌으면 맞추기
      const ka = kdRead(m.box, 'a') || '', kb = kdRead(m.box, 'b') || '';
      kdSibs(s).forEach(x => { if((x.printKdA || '') === ka && (x.printKdB || '') === kb) return; if(x.state === 'done') skip++; else sibs.push({ id: x.id, p: { printKdA: ka, printKdB: kb } }); }); }
    try{ await save(id, p); let bad = 0;
      for(const x of sibs){ try{ await save(x.id, x.p); }catch(e){ bad++; } }
      m.close(); A.toast(bad ? `저장했어요 — 다른 반 ${bad}칸은 꼬리표를 바꾸지 못했어요. 다시 해 주세요.` : sibs.length ? `저장했어요 ✓ 같은 과목 ${sibs.length + 1}칸에 꼬리표 적용${skip ? ` (잠긴 ${skip}칸은 그대로)` : ''}` : skip ? `저장했어요 ✓ (승인되어 잠긴 ${skip}칸의 꼬리표는 그대로)` : '저장했어요 ✓', bad ? 'err' : undefined);
      if(rn) await rvRenamed([id], p.name, rnOld); PANE = 'cells'; rerender(); }catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); }
  };
}
export async function editCellStudents(id, a){
  if(a) bind(a);
  const s = A.subOf(id); if(!s || isLocked(s)) return;
  const sec = A.secOf(s.secId); if(!sec) return;
  const all = sec.students || [];
  const cur = new Set((s.studentIds || []).length ? s.studentIds : all);
  const m = A.modal(`${esc(A.subLabel(s))} — 듣는 학생`, `<div class="nh-desc">반 일부만 듣는 과목이면 듣는 학생만 남기세요. 모두 고르면 «반 모두»로 저장돼요 (반에 새 학생이 오면 저절로 들어감).</div>
    <div class="frow" style="margin-bottom:8px"><button class="nh-btn xs" data-all>모두</button><button class="nh-btn xs" data-none>모두 빼기</button></div>
    <div class="stu-chips" data-l>${all.map(x => `<button class="${cur.has(x) ? 'on' : ''}" data-sid="${esc(x)}">${esc(A.stuLabel(x))}</button>`).join('')}</div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>저장</button>', 'mid');
  const L = m.box.querySelector('[data-l]');
  L.onclick = e => { const b = e.target.closest('[data-sid]'); if(!b) return; b.classList.toggle('on'); if(b.classList.contains('on')) cur.add(b.dataset.sid); else cur.delete(b.dataset.sid); };
  m.box.querySelector('[data-all]').onclick = () => { all.forEach(x => cur.add(x)); L.querySelectorAll('button').forEach(b => b.classList.add('on')); };
  m.box.querySelector('[data-none]').onclick = () => { cur.clear(); L.querySelectorAll('button').forEach(b => b.classList.remove('on')); };
  m.box.querySelector('[data-c]').onclick = () => m.close();
  return new Promise(res => {
    m.box.querySelector('[data-ok]').onclick = async () => {
      if(!cur.size) return A.toast('한 명 이상 골라 주세요.', 'err');
      const ids = all.every(x => cur.has(x)) ? [] : all.filter(x => cur.has(x));
      try{ await save(id, { studentIds: ids, cnt: { done: (s.cnt || {}).done || 0, total: ids.length || all.length } }); m.close(); A.toast('저장했어요 ✓'); res(true); if(PANE === 'cells') rerender(); }
      catch(e){ A.toast('저장하지 못했어요 — ' + A.errText(e), 'err'); }
    };
  });
}
async function editListItem(k, id){
  const arr = (A.LISTS[k] || []).slice();
  const it = arr.find(x => x.id === id) || null;
  const secs = A.TERM.sections || [];
  let body = '';
  if(k === 'activities'){
    const x = it || { t: '', d: '', c: '', secs: [], def: 'all' };
    body = `<div class="frow"><div class="fl"><label>활동 이름</label><input class="nh-in" data-k="t" value="${esc(x.t)}"></div><div class="fl" style="max-width:220px"><label>일시 (글 그대로 — 예: 2월 10일 ~ 12일)</label><input class="nh-in" data-k="d" value="${esc(x.d || '')}"></div></div>
      <div class="fl"><label>활동 사항</label><textarea class="nh-ta" data-k="c" rows="4">${esc(x.c || '')}</textarea></div>
      <div class="fl"><label>기본 참여</label><select class="nh-sel" data-k="def"><option value="all"${x.def !== 'none' ? ' selected' : ''}>모두 참여 (빠진 학생만 끄기)</option><option value="none"${x.def === 'none' ? ' selected' : ''}>고른 학생만 (예: 강연회 발표자)</option></select></div>
      <div class="fl"><label>대상 반 (아무것도 안 고르면 모든 반)</label><div class="pk">${secs.map(s => `<label class="ck" style="margin-right:12px"><input type="checkbox" data-sec="${esc(s.id)}"${(x.secs || []).includes(s.id) ? ' checked' : ''}>${esc(C.secLabel(s))}</label>`).join('')}</div></div>`;
  } else if(k === 'parentEdu'){
    const x = it || { t: '', d: '', target: 'P' };
    body = `<div class="frow"><div class="fl"><label>교육 및 과제 이름</label><input class="nh-in" data-k="t" value="${esc(x.t)}" placeholder="예: [가정교육]책"></div><div class="fl" style="max-width:240px"><label>날짜 및 기간 (글 그대로)</label><input class="nh-in" data-k="d" value="${esc(x.d || '')}" placeholder="예: 수료여부 · 9월~10월"></div></div>
      <div class="fl"><label>대상</label><select class="nh-sel" data-k="target"><option value="P"${x.target === 'P' ? ' selected' : ''}>부모 (아버지 · 어머니 따로 결과)</option><option value="F"${x.target === 'F' ? ' selected' : ''}>아버지만</option><option value="M"${x.target === 'M' ? ' selected' : ''}>어머니만</option></select></div>`;
  } else {
    const F = k === 'visions' ? [['ref', '구분용 제목 (출력 안 됨)'], ['period', '기간'], ['theme', '주제'], ['pre', '사전 활동'], ['act', '활동 사항'], ['post', '사후 활동'], ['ov', '비전트립 활동 개관']]
      : [['ref', '구분용 제목 (출력 안 됨)'], ['theme', '주제'], ['period', '기간'], ['act', '활동 사항']];
    const x = it || {};
    body = F.map(([f, l]) => (f === 'ref' || f === 'period' || f === 'theme') ? `<div class="fl"><label>${l}</label><input class="nh-in" data-k="${f}" value="${esc(x[f] || '')}"></div>` : `<div class="fl"><label>${l}</label><textarea class="nh-ta" data-k="${f}" rows="3">${esc(x[f] || '')}</textarea></div>`).join('');
  }
  const m = A.modal(it ? '고치기' : '더하기', body, '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>저장</button>', 'mid');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const x = Object.assign({}, it || { id: C.rid('l') });
    m.box.querySelectorAll('[data-k]').forEach(i => { x[i.dataset.k] = i.value.trim ? i.value.trim() : i.value; });
    if(k === 'activities'){ x.secs = Array.from(m.box.querySelectorAll('[data-sec]:checked')).map(i => i.dataset.sec); if(!x.t) return A.toast('활동 이름을 넣어 주세요.', 'err'); if(x.o == null) x.o = arr.length; }
    if(k === 'parentEdu' && !x.t) return A.toast('이름을 넣어 주세요.', 'err');
    const i = arr.findIndex(y => y.id === x.id); if(i >= 0) arr[i] = x; else arr.push(x);
    if(await saveLists({ [k]: arr })){ m.close(); PANE = 'lists'; rerender(); }
  };
}
async function pasteActivities(){
  const v = await A.prompt('특별활동 여러 줄 붙여넣기', '엑셀에서 «활동 이름 | 일시 | 활동 사항» 세 칸을 복사해 붙여넣으세요 (한 줄에 하나)', '', { multi: true, ph: '신년캠프\t2월 10일 ~ 12일\t* 장소: …' });
  if(!v) return;
  const arr = (A.LISTS.activities || []).slice();
  let n = 0;
  v.split(/\r?\n/).map(l => l.split('\t')).filter(c => c[0] && c[0].trim()).forEach(c => { arr.push({ id: C.rid('l'), t: c[0].trim(), d: (c[1] || '').trim(), c: (c[2] || '').trim().replace(/\\n/g, '\n'), secs: [], def: 'all', o: arr.length }); n++; });
  if(n && await saveLists({ activities: arr })){ A.toast(`${n}개 더했어요 ✓`); PANE = 'lists'; rerender(); }
}
async function fromTimetable(){
  const sec = A.secOf(SEC); if(!sec) return;
  let lessons = [];
  try{ const d = await FS.getDoc(FS.doc(A.db, 'timetableLessons', 'main')); lessons = d.exists() ? (d.data().lessons || []) : []; }catch(e){}
  const have = new Set(A.SUBS.filter(s => s.secId === sec.id && s.kind === 'subj').map(s => C.normKey(s.name)));
  const cand = C.subjectsForSection(sec, lessons).filter(x => !have.has(C.normKey(x.name)));
  if(!cand.length) return A.toast('시간표에 이 반의 새 과목이 없어요.');
  const m = A.modal(`📅 시간표에서 새 과목 — ${esc(C.secLabel(sec))}`, cand.map((x, i) => `<label class="ck" style="display:flex"><input type="checkbox" value="${i}" checked>${esc(x.name)} <span class="nh-desc" style="margin:0">${esc(names(x.teacherUids).join(', '))}</span></label>`).join(''), '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>더하기</button>');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const pick = Array.from(m.box.querySelectorAll('input:checked')).map(i => cand[+i.value]);
    m.close();
    try{
      for(const x of pick) await newCell(sec, 'subj', x.name, { teacherUids: x.teacherUids || [], lessonIds: x.lessonIds || [] });   // 맡은 선생님을 넣고 만들어야 검토 순서에서 본인이 빠짐
      A.toast(`${pick.length}과목을 더했어요 ✓`); PANE = 'cells'; rerender();
    }catch(e){ A.toast('더하지 못했어요 — ' + A.errText(e), 'err'); }
  };
}
/* 🔗 v144 같은 과목 모든 반 함께 쓰기 (나학평 담당) — 고른 반의 평가 틀로 맞추고 묶는다
   · 작성 중인 칸만 틀을 바꿈 (검토 중 칸은 묶기만 — 작성 중이 되면 그 칸에서 «↙ 함께 쓰는 틀로 이 칸 바꾸기» · 승인 칸은 그대로)
   · 이미 넣은 5단계 · 서술 · 점수는 같은 글의 항목끼리 이어 준다 */
/* 기준 칸(base)의 평가 틀로 여러 칸을 함께 쓰기로 묶는다 — «같은 과목 모든 반» · «한눈에» 표에서 같이 씀 */
async function shareCells(base, pick, opt){
  const baseId = base.id; const key = (opt && opt.join && C.shareOf(base, A.SUBS)) || ('sh_' + base.id);
  let n = 0, held = 0, locked = 0;
  mine();
  if(base.state !== 'done' && base.share !== key) await A.saveSub(base.id, { share: key });   // 승인된 칸이 기준이면 묶음 이름만 빌려 씀 (sh_<id> 로 자동 인식)
  for(const id of pick){
    if(id === baseId) continue;
    const s = A.subOf(id); if(!s) continue;
    if(s.state === 'done'){ locked++; continue; }   // 승인(잠김) 칸은 규칙상 묶음도 못 바꿈 — 다시 연 뒤에
    const patch = { share: key };
    if(s.state === 'draft'){
      const old = s.setup || {}, nu = C.keepTn(JSON.parse(JSON.stringify(base.setup || {})), old);      // 👤 v248 tn은 그 칸 것 그대로
      patch.setup = nu; if((s.type || 'E') !== (base.type || 'E')) patch.type = base.type || 'E';
      // 입력을 못 읽으면 여기서 멈춤 (빈 입력으로 잘못 알고 틀만 바꾸지 않게)
      const snap = await FS.getDoc(FS.doc(A.db, 'nhpEntries', s.id)); const rows = (snap.exists() && snap.data().rows) || {};
      // 예전 항목 id 의 값도 지우지 않고 남겨 둔다 (틀을 되돌리면 다시 보이게) — 같은 글 항목 · 서술 · 점수 칸은 새 id 로도 이어 줌
      const up = C.remapPatch(rows, old, nu);
      if(Object.keys(up).length) await FS.updateDoc(FS.doc(A.db, 'nhpEntries', s.id), Object.assign(up, { updatedAt: FS.serverTimestamp(), updatedBy: A.CU.uid }));
    } else held++;
    await save(s.id, patch); n++;
  }
  return { n, held, locked };
}
async function shareAll(){
  const subj = A.SUBS.filter(s => s.kind === 'subj' && !s.removed && !s.grp);
  const by = {}; subj.forEach(s => { const k = C.normKey(s.name); (by[k] = by[k] || { name: s.name, cells: [] }).cells.push(s); });
  const opts = Object.values(by).filter(o => o.cells.length > 1).sort((a, b) => b.cells.length - a.cells.length || a.name.localeCompare(b.name, 'ko'));
  if(!opts.length) return A.toast('두 반 이상에 있는 과목이 없어요.');
  const m = A.modal('🔗 같은 과목 모든 반 함께 쓰기', `<div class="nh-desc">한 과목을 여러 반이 <b>같은 평가 틀</b>로 쓰게 묶어요. 한 곳에서 고치면 묶인 반 모두 바뀌어요 (학생 입력 · 점수는 반마다).</div>
    <div class="frow"><div class="fl"><label>과목</label><select class="nh-sel" data-k="name">${opts.map(o => `<option value="${esc(C.normKey(o.name))}">${esc(o.name)} · ${o.cells.length}반</option>`).join('')}</select></div></div><div data-pv></div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>묶기</button>', 'mid');
  const pv = m.box.querySelector('[data-pv]');
  const draw = () => {
    const o = by[m.box.querySelector('[data-k="name"]').value];
    const best = o.cells.slice().sort((a, b) => ((b.setup || {}).items || []).length - ((a.setup || {}).items || []).length)[0];
    pv.innerHTML = `<div class="fl"><label>이 반의 평가 틀로 맞추기</label><select class="nh-sel" data-k="base">${o.cells.map(s => `<option value="${esc(s.id)}"${s === best ? ' selected' : ''}>${esc(C.secLabel(A.secOf(s.secId)))} · ${esc((C.TYPES[s.type] || C.TYPES.E).short)} · 항목 ${((s.setup || {}).items || []).length}개 · ${esc((s.teacherUids || []).map(A.staffName).join(', ') || '담당 없음')}</option>`).join('')}</select></div>
      <div class="tlist">${o.cells.map(s => `<label class="tl-row" style="cursor:pointer"><input type="checkbox" data-c2="${esc(s.id)}" checked><div><b>${esc(C.secLabel(A.secOf(s.secId)))}</b> ${A.stateChip(s)} <small style="color:var(--ink-3)">항목 ${((s.setup || {}).items || []).length}개${C.shareOf(s, A.SUBS) ? ' · 이미 함께 쓰는 중' : ''}</small></div><span></span></label>`).join('')}</div>
      <div class="nh-info">작성 중인 칸은 고른 반의 틀로 바뀌고(이미 넣은 5단계 · 글은 같은 글의 항목끼리 이어짐), 검토 중인 칸은 묶기만 해요 (작성 중이 되면 그 칸 평가 틀에서 «↙ 함께 쓰는 틀로 이 칸 바꾸기»). 승인된 칸은 그대로 두어요 (다시 연 뒤 묶을 수 있어요).</div>`;
  };
  m.box.querySelector('[data-k="name"]').onchange = draw; draw();
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const baseId = m.box.querySelector('[data-k="base"]').value;
    const pick = Array.from(m.box.querySelectorAll('[data-c2]:checked')).map(i => i.dataset.c2);
    const base = A.subOf(baseId); if(!base) return;
    if(pick.filter(id => id !== baseId).length < 1) return A.toast('함께 쓸 반을 하나 이상 골라 주세요.', 'err');
    m.close();
    window.showLoading && showLoading('묶는 중…');
    try{
      const { n, held, locked } = await shareCells(base, pick);
      A.toast(`«${base.name}» ${n + 1}반을 함께 쓰기로 묶었어요 🔗${held ? ` (검토 중 ${held}칸은 묶기만 — 작성 중이 되면 그 칸에서 «↙ 함께 쓰는 틀로 이 칸 바꾸기»)` : ''}${locked ? ` · 승인된 ${locked}칸은 그대로 (다시 연 뒤 묶을 수 있어요)` : ''}`);
    }catch(e){ A.toast('묶지 못했어요 — ' + A.errText(e), 'err'); }
    window.hideLoading && hideLoading();
    PANE = 'cells'; rerender();
  };
}
async function inheritNow(){
  const others = A.TERMS.filter(t => t.id !== A.TERM.id);
  if(!others.length) return A.toast('이어받을 지난 학기가 없어요.');
  const m = A.modal('↩ 지난 학기 평가 틀 이어받기', `<div class="fl"><label>어느 학기에서</label><select class="nh-sel" data-t>${others.map(t => `<option value="${esc(t.id)}">${esc(C.termLabel(t))}${t.src === 'import' ? ' · 옮겨 온 자료' : ''}</option>`).join('')}</select></div>
    <label class="ck"><input type="checkbox" data-all>모든 반 (끄면 지금 고른 반만)</label><br><label class="ck"><input type="checkbox" data-ov>«수업 내용 개관» 글도 가져오기</label>
    <div class="nh-warn" style="margin-top:10px">아직 <b>입력을 시작하지 않은 과목</b>(평가 항목이 비어 있는 과목)에만 넣어요. 이미 항목을 만든 과목은 그대로 둬요.</div>`,
    '<button class="nh-btn" data-c>취소</button><button class="nh-btn p" data-ok>이어받기</button>');
  m.box.querySelector('[data-c]').onclick = () => m.close();
  m.box.querySelector('[data-ok]').onclick = async () => {
    const src = m.box.querySelector('[data-t]').value, all = m.box.querySelector('[data-all]').checked, ov = m.box.querySelector('[data-ov]').checked;
    m.close();
    window.showLoading && showLoading('이어받는 중…');
    try{
      const prev = await prevSetups(src);
      let n = 0;
      for(const s of A.SUBS.filter(x => x.kind === 'subj' && !x.removed && (all || x.secId === SEC) && x.state === 'draft')){
        const st = s.setup || {};
        if((st.items || []).length || (st.score && (st.score.cols || []).length > 1)) continue;
        const sec = A.secOf(s.secId);
        const p = C.findPrev(prev, s.name, sec ? sec.gradeNo : 0);
        const inh = C.inheritSetup(p, { keepOverview: ov });
        if(!inh) continue;
        await save(s.id, { type: inh.type, setup: C.keepTn(C.setupForType(inh.setup, inh.type), s.setup), inheritedFrom: src, printName: s.printName || inh.printName || '', ...((s.printKdA || inh.printKdA) ? { printKdA: s.printKdA || inh.printKdA } : {}), ...((s.printKdB || inh.printKdB) ? { printKdB: s.printKdB || inh.printKdB } : {}) });
        n++;
      }
      A.toast(n ? `${n}과목에 평가 틀을 넣었어요 ✓` : '이어받을 과목이 없었어요 (이름이 같은 과목이 없거나 이미 항목이 있음)');
    }catch(e){ A.toast('이어받지 못했어요 — ' + A.errText(e), 'err'); }
    window.hideLoading && hideLoading();
    PANE = 'cells'; rerender();
  };
}
