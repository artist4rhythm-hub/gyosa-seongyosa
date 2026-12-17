/* 🤝 행사 선지급금 (v280) — 회비를 걷기 전에 학교에서 먼저 빌려 쓰고, 회비가 걷히면 갚는 돈
   · 지출이 아니다 → 지급 요청서(payRequests)와 섞이지 않게 따로 둔다: payAdvances/{id}
   · 흐름: 신청 → 결재(지출과 같은 결재선) → 회계 «빌려줌 완료» → 신청자 «갚았어요» → 회계 «입금 확인» → 남은 돈 0원이면 완료
   · 빌린 돈은 전액 갚는다 («지출로 바꾸기»는 없다 — 지출은 지급 요청서로 새로 신청)
   · 갚았다는 기록(repays)은 신청자가, 확인(oks) · 받지 못함(nos) · 갚은 합계(repaid)는 회계 담당자만 쓴다 (보안 규칙 v69)
   · 갚을 계좌: payConfig/advance 의 기관 칸 (회계 담당자가 등록) */

/* ───────── 셈 · 판단 (화면 없이도 도는 것) ───────── */
export const PA_ST = {
  approving: { ko: '결재 중', c: 'w' },
  approved:  { ko: '빌려줄 차례', c: 'w' },
  lent:      { ko: '빌려준 상태', c: 'g' },
  done:      { ko: '완료', c: 'x' },
  rejected:  { ko: '반려', c: 'r' },
  canceled:  { ko: '취소', c: 'x' },
};
export const PA_MAX = 1000000000;
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
export const paIdOk = id => /^[A-Za-z0-9]{1,40}$/.test(String(id || ''));
// 갚은 한 줄의 금액 — 0보다 큰 정수만 (이상한 값은 0으로 쳐서 셈에 넣지 않는다)
const repAmt = p => { const a = p && p.amount; return (typeof a === 'number' && Number.isInteger(a) && a > 0) ? a : 0; };
export const paAmt = v => { const n = Math.round(num(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''))); return n > 0 ? n : 0; };
export const paYmd = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const paIsYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(new Date(s + 'T00:00:00').getTime());
// 갚은 기록 한 줄의 상태 — ok: 회계가 확인 · no: 받지 못함 · wait: 확인 기다림
export function paRepState(r, p){ const id = p && p.id; if(!id) return 'wait'; if(r.oks && r.oks[id]) return 'ok'; if(r.nos && r.nos[id]) return 'no'; return 'wait'; }
// 갚은 기록은 칸 묶음(repays: { 번호: {amount, date, at, byUid} }) — 적은 순서대로 줄로 꺼낸다
export function paReps(r){
  const m = (r && r.repays) || {}, ms = t => !t ? 0 : typeof t.toMillis === 'function' ? t.toMillis() : (t.seconds ? t.seconds * 1000 : (typeof t === 'number' ? t : 0));
  return Object.keys(m).filter(paIdOk).map(id => ({ id, ...(m[id] || {}) })).sort((a, b) => ms(a.at) - ms(b.at) || String(a.id).localeCompare(String(b.id)));
}
export function paCalc(r){
  const amount = num(r && r.amount); let repaid = 0, wait = 0;
  paReps(r).forEach(p => { const s = paRepState(r, p), a = repAmt(p); if(s === 'ok') repaid += a; else if(s === 'wait') wait += a; });
  return { amount, repaid, wait, left: Math.max(0, amount - repaid), canReport: Math.max(0, amount - repaid - wait) };
}
export function paOverdue(r, today){ return !!r && r.status === 'lent' && paIsYmd(r.dueDate) && r.dueDate < today && paCalc(r).left > 0; }
export function paLabel(r, today){
  if(!r) return { ko: '', c: 'x' };
  if(r.status === 'lent'){ const c = paCalc(r); if(c.wait > 0) return { ko: '입금 확인 대기', c: 'w' }; if(paOverdue(r, today)) return { ko: '예정일 지남', c: 'r' }; }
  return PA_ST[r.status] || { ko: r.status || '', c: 'x' };
}
export const paTurn = r => (r && r.status === 'approving') ? (((r.chain || [])[r.chainIndex] || {}).uid || '') : '';
// 이 사람이 지금 할 일 — approve(결재) · lend(빌려줌) · confirm(입금 확인) · repay(갚기) · ''(없음)
export function paTodo(r, uid, isMgr){
  if(!r || r.deleted) return '';
  if(r.status === 'approving' && paTurn(r) === uid) return 'approve';
  if(isMgr && r.status === 'approved') return 'lend';
  if(isMgr && r.status === 'lent' && paCalc(r).wait > 0) return 'confirm';
  if(r.status === 'lent' && r.createdByUid === uid && paCalc(r).canReport > 0) return 'repay';
  return '';
}
export function paUids(r){ const s = new Set([r.createdByUid].concat((r.chain || []).map(c => c && c.uid))); s.delete(undefined); s.delete(''); s.delete(null); return [...s]; }
// 신청 내용 검사 — 문제가 없으면 ''
export function paCheckNew(v, today){
  if(!String(v.event || '').trim()) return '행사 이름을 적어 주세요.';
  if(!(v.amount > 0)) return '빌릴 금액을 적어 주세요.';
  if(v.amount > PA_MAX) return '금액이 너무 큽니다.';
  if(!String(v.use || '').trim()) return '쓰는 곳을 적어 주세요. (예: 숙소 예약금)';
  if(!v.dept) return '소속 부서를 골라 주세요.';
  if(!paIsYmd(v.dueDate)) return '갚을 예정일을 골라 주세요.';
  if(v.dueDate < today) return '갚을 예정일이 오늘보다 앞입니다.';
  if(!String(v.number || '').trim()) return '받을 계좌번호를 적어 주세요.';
  if(!/^[0-9][0-9\- ]{5,}$/.test(String(v.number).trim())) return '계좌번호는 숫자와 «-»만 적어 주세요.';
  if(!String(v.bank || '').trim()) return '받을 은행을 적어 주세요.';
  return '';
}
export function paCheckRepay(r, amount, date, today){
  const c = paCalc(r);
  if(!(amount > 0)) return '갚은 금액을 적어 주세요.';
  if(amount > c.canReport) return `남은 돈보다 많습니다. (지금 갚을 수 있는 돈 ${c.canReport.toLocaleString('ko-KR')}원)`;
  if(!paIsYmd(date)) return '입금한 날을 골라 주세요.';
  if(date > today) return '입금한 날이 오늘보다 뒤입니다.';
  return '';
}
export function paSummary(list, uid, isMgr, today){
  const L = (list || []).filter(r => !r.deleted);
  const o = { lentSum: 0, lend: 0, confirm: 0, overdue: 0, approve: 0, myLeft: 0, myIng: 0 };
  L.forEach(r => {
    const c = paCalc(r), t = paTodo(r, uid, isMgr);
    if(r.status === 'lent') o.lentSum += c.left;
    if(r.status === 'approved') o.lend++;
    if(r.status === 'lent' && c.wait > 0) o.confirm++;
    if(paOverdue(r, today)) o.overdue++;
    if(t === 'approve') o.approve++;
    if(r.createdByUid === uid){ if(r.status === 'lent') o.myLeft += c.left; if(r.status === 'approving' || r.status === 'approved') o.myIng++; }
  });
  return o;
}

/* ───────── 화면 ───────── */
const CSS = `
.pa-wrap{display:flex;flex-direction:column;gap:16px}
.pa-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pa-top h3{margin:0;font-size:16px;color:var(--gd)}.pa-top p{margin:0;font-size:12.5px;color:var(--tl);flex:1;min-width:200px}
.pa-sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.pa-box{border:1px solid var(--ivd);border-radius:10px;padding:10px 12px;min-height:64px;display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:0;background:var(--wh)}
.pa-box small{font-size:11.5px;color:var(--tl);font-weight:700}.pa-box b{font-size:16px;font-variant-numeric:tabular-nums;color:var(--tx)}
.pa-box.hot{border-color:var(--gold);background:var(--goldp)}.pa-box.hot b{color:var(--goldd)}
.pa-tw{overflow-x:auto}.pa-t{border-collapse:collapse;width:100%;min-width:860px;font-size:13px}
.pa-t th,.pa-t td{border-bottom:1px solid var(--ivd);padding:10px;text-align:left;vertical-align:middle;white-space:nowrap}
.pa-t th{font-size:12px;color:var(--tl);background:var(--iv);font-weight:700}
.pa-t td.r,.pa-t th.r{text-align:right;font-variant-numeric:tabular-nums}
.pa-t td.ev{white-space:normal;min-width:150px;font-weight:700;color:var(--tx)}
.pa-t tr.del td{opacity:.55}
.pa-chip{display:inline-flex;align-items:center;justify-content:center;height:24px;min-width:92px;padding:0 9px;border-radius:12px;font-size:11.5px;font-weight:700;white-space:nowrap;background:var(--gp);color:var(--gm)}
.pa-chip.w{background:var(--goldp);color:var(--goldd)}.pa-chip.x{background:var(--iv);color:var(--tl)}.pa-chip.r{background:#FDE8E8;color:#B42318}
html[data-theme="dark"] .pa-chip.r{background:#3A1A1A;color:#F3A6A0}
html[data-theme="dark"] .pa-btn.d{color:#F3A6A0}
.pa-btn{height:34px;min-width:104px;border-radius:8px;border:0;background:var(--gm);color:#fff;font:inherit;font-weight:700;font-size:12.5px;padding:0 12px;cursor:pointer;white-space:nowrap}
.pa-btn.l{background:var(--wh);color:var(--gm);border:1px solid var(--ivd)}.pa-btn.d{background:var(--wh);color:#B42318;border:1px solid var(--ivd)}
.pa-btn:disabled{opacity:.5;cursor:default}
.pa-empty{border:1px dashed var(--ivd);border-radius:10px;padding:26px 16px;text-align:center;color:var(--tl);font-size:13px}
.pa-ov{position:fixed;inset:0;z-index:120;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow-y:auto}
.pa-mod{background:var(--wh);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.25);width:100%;max-width:620px;padding:20px;display:flex;flex-direction:column;gap:14px;color:var(--tx)}
.pa-mh{display:flex;align-items:center;gap:10px}.pa-mh h3{margin:0;font-size:16px;color:var(--gd);flex:1;min-width:0}
.pa-x{width:34px;height:34px;border-radius:8px;border:1px solid var(--ivd);background:var(--wh);color:var(--ts);font-size:16px;cursor:pointer}
.pa-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pa-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.pa-full{grid-column:1/-1}
.pa-fd{display:flex;flex-direction:column;gap:5px;min-width:0}.pa-fd label{font-size:12px;font-weight:700;color:var(--gd)}
.pa-fd input,.pa-fd select{height:40px;border:1px solid var(--ivd);border-radius:8px;padding:0 11px;font:inherit;font-size:14px;background:var(--wh);color:var(--tx);width:100%;box-sizing:border-box;min-width:0}
.pa-note{border-radius:10px;padding:9px 12px;font-size:12.5px;font-weight:600;background:var(--gp);color:var(--gm)}
.pa-note.w{background:var(--goldp);color:var(--goldd)}
.pa-act{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.pa-acct{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;border:1px solid var(--ivd);border-radius:10px;padding:10px 12px;background:var(--iv)}
.pa-acct small{display:block;color:var(--tl);font-size:11.5px;font-weight:700}.pa-acct b{font-size:15px;font-variant-numeric:tabular-nums}
.pa-sec{font-size:12.5px;font-weight:800;color:var(--gd);border-bottom:1px solid var(--ivd);padding-bottom:6px}
.pa-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.pa-step{border:1px solid var(--ivd);border-radius:8px;min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;color:var(--tl);text-align:center;padding:4px}
.pa-step.on{background:var(--gm);border-color:var(--gm);color:#fff}.pa-step.done{background:var(--gp);border-color:var(--gp);color:var(--gm)}
.pa-rows{display:flex;flex-direction:column;gap:6px}
.pa-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;border:1px solid var(--ivd);border-radius:8px;padding:8px 10px;font-size:13px;min-height:46px}
.pa-row small{display:block;color:var(--tl);font-size:11.5px}
.pa-hist{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ts);max-height:150px;overflow-y:auto}
.pa-set{border:1px solid var(--ivd);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:10px}
@media (max-width:760px){.pa-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.pa-g3{grid-template-columns:repeat(3,minmax(0,1fr))}.pa-g2{grid-template-columns:1fr}.pa-steps{grid-template-columns:repeat(5,minmax(0,1fr))}.pa-mod{padding:16px}}
`;

export function initPayAdvance(X){
  const { db, fs, ORGS } = X, { doc, getDoc, setDoc, updateDoc, collection, getDocs, addDoc, deleteDoc, query, where, Timestamp, arrayUnion, runTransaction } = fs;
  const esc = X.esc, won = n => num(n).toLocaleString('ko-KR'), $ = id => document.getElementById(id);
  const today = () => paYmd(new Date());
  let LIST = [], ACCT = {}, ORG = '', TRASH = false, BUSY = false, LOADED = false, LOADERR = false;
  const me = () => X.me() || {}, uid = () => me().uid || '', isMgr = () => !!X.isMgr(), isSuper = () => me().role === 'super';
  if(!document.getElementById('pa-css')){ const st = document.createElement('style'); st.id = 'pa-css'; st.textContent = CSS; document.head.appendChild(st); }

  const hist = (type, text) => ({ at: Timestamp.now(), by: uid(), name: me().name || '', type, text: String(text || '').slice(0, 300) });
  const tsMs = t => !t ? 0 : typeof t.toMillis === 'function' ? t.toMillis() : (t.seconds ? t.seconds * 1000 : 0);
  const fmtDT = t => { const m = tsMs(t); if(!m) return ''; const d = new Date(m), p = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const acctLine = a => a && a.number ? `${a.bank || ''} ${a.number}`.trim() : '';
  const get = id => LIST.find(r => r.id === id);

  async function load(){
    try{
      const col = collection(db, 'payAdvances');
      const sn = isMgr() ? await getDocs(col) : await getDocs(query(col, where('uids', 'array-contains', uid())));
      const L = []; sn.forEach(d => { if(paIdOk(d.id)) L.push({ id: d.id, ...d.data() }); }); LIST = L; LOADERR = false;
    }catch(e){ LIST = []; LOADERR = true; }
    try{ const a = await getDoc(doc(db, 'payConfig', 'advance')); ACCT = a.exists() ? (a.data() || {}) : {}; }catch(e){ ACCT = {}; }
    LOADED = true; paintCount();
  }
  function counts(){ return paSummary(LIST, uid(), isMgr(), today()); }
  function todoCount(){ return LIST.filter(r => paTodo(r, uid(), isMgr())).length; }
  function paintCount(){
    const e = $('tbn-adv'); if(!e) return; const n = todoCount();
    e.hidden = !n; e.textContent = n ? `할 일 ${n}` : '';
  }
  const visible = () => {
    const orgs = X.orgs(); if(!ORG || !orgs.includes(ORG)) ORG = orgs[0] || '';
    return LIST.filter(r => r.org === ORG && (TRASH ? r.deleted : !r.deleted));
  };
  const rank = r => { const t = paTodo(r, uid(), isMgr()); if(t) return 0; if(r.status === 'approving' || r.status === 'approved') return 1; if(r.status === 'lent') return 2; return 3; };

  function render(){
    const box = $('tab-adv'); if(!box) return;
    const orgs = X.orgs(); if(!ORG || !orgs.includes(ORG)) ORG = orgs[0] || '';
    const L = visible().slice().sort((a, b) => rank(a) - rank(b) || String(a.dueDate || '').localeCompare(String(b.dueDate || '')) || tsMs(b.createdAt) - tsMs(a.createdAt));
    const S = paSummary(LIST.filter(r => r.org === ORG), uid(), isMgr(), today());
    const boxes = isMgr()
      ? [['지금 빌려준 돈', won(S.lentSum) + '원', 0], ['빌려줄 차례', S.lend + '건', S.lend], ['확인할 입금', S.confirm + '건', S.confirm], ['예정일 지남', S.overdue + '건', S.overdue]]
      : [['내가 갚을 돈', won(S.myLeft) + '원', 0], ['내 신청 진행 중', S.myIng + '건', 0], ['결재할 차례', S.approve + '건', S.approve], ['예정일 지남', S.overdue + '건', S.overdue]];
    const orgTabs = orgs.length > 1 ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${orgs.map(o => `<button class="subtbtn ${o === ORG ? 'on' : ''}" onclick="PayAdv.setOrg('${o}')" style="padding:8px 18px">${esc(ORGS[o] || o)}</button>`).join('')}</div>` : '';
    const a = ACCT[ORG] || {};
    const row = r => {
      const c = paCalc(r), lb = paLabel(r, today()), t = paTodo(r, uid(), isMgr());
      const btn = TRASH ? `<button class="pa-btn l" onclick="PayAdv.open('${r.id}')">자세히</button>`
        : t === 'approve' ? `<button class="pa-btn" onclick="PayAdv.open('${r.id}')">결재하기</button>`
        : t === 'lend' ? `<button class="pa-btn" onclick="PayAdv.open('${r.id}')">빌려줌 완료</button>`
        : t === 'confirm' ? `<button class="pa-btn" onclick="PayAdv.open('${r.id}')">입금 확인</button>`
        : t === 'repay' ? `<button class="pa-btn" onclick="PayAdv.open('${r.id}')">갚기</button>`
        : `<button class="pa-btn l" onclick="PayAdv.open('${r.id}')">자세히</button>`;
      return `<tr class="${r.deleted ? 'del' : ''}" data-pa="${r.id}"><td class="ev">${esc(r.event || '')}</td><td>${esc(r.applicantName || '')}</td><td class="r">${won(c.amount)}</td><td class="r">${won(c.repaid)}</td><td class="r">${won(r.status === 'lent' || r.status === 'done' ? c.left : c.amount)}</td><td>${esc(r.dueDate || '')}</td><td><span class="pa-chip ${lb.c}">${esc(lb.ko)}</span></td><td>${btn}</td></tr>`;
    };
    box.innerHTML = `<div class="pa-wrap">
      ${orgTabs}
      <div class="acard" style="margin-bottom:0"><div class="pa-wrap">
        <div class="pa-top"><h3>🤝 행사 선지급금</h3><p>회비를 걷기 전에 학교에서 먼저 빌려 쓰고, 회비가 걷히면 갚는 돈 · 지출 합계에 들어가지 않습니다</p>
          ${isMgr() ? `<button class="pa-btn l" id="pa-trash" onclick="PayAdv.setTrash(${TRASH ? 'false' : 'true'})">${TRASH ? '목록으로' : '지운 것'}</button>` : ''}
          <button class="pa-btn" id="pa-new" onclick="PayAdv.openNew()">＋ 선지급금 신청</button></div>
        <div class="pa-sum">${boxes.map(b => `<div class="pa-box ${b[2] ? 'hot' : ''}"><small>${b[0]}</small><b>${b[1]}</b></div>`).join('')}</div>
        ${L.length ? `<div class="pa-tw"><table class="pa-t"><tr><th>행사</th><th>신청</th><th class="r">빌린 돈</th><th class="r">갚은 돈</th><th class="r">남은 돈</th><th>갚을 예정일</th><th>상태</th><th>할 일</th></tr>${L.map(row).join('')}</table></div>`
          : `<div class="pa-empty">${LOADERR ? '선지급금 목록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요. (보안 규칙 v69 게시 전이면 게시 뒤에 열립니다)' : TRASH ? '지운 선지급금이 없습니다.' : '선지급금이 없습니다. 행사 예약금처럼 회비를 걷기 전에 먼저 낼 돈이 있으면 «＋ 선지급금 신청»을 눌러 주세요.'}</div>`}
      </div></div>
      ${isMgr() ? `<div class="acard" style="margin-bottom:0"><div class="pa-set">
        <div class="pa-sec">갚을 계좌 — ${esc(ORGS[ORG] || ORG)} (선생님이 빌린 돈을 돌려보내는 곳)</div>
        <div class="pa-g3"><div class="pa-fd"><label>은행</label><input id="pa-a-bank" maxlength="30" value="${esc(a.bank || '')}" placeholder="예: 가나은행"></div>
          <div class="pa-fd"><label>예금주</label><input id="pa-a-holder" maxlength="40" value="${esc(a.holder || '')}"></div>
          <div class="pa-fd"><label>계좌번호</label><input id="pa-a-number" maxlength="40" inputmode="numeric" value="${esc(a.number || '')}" placeholder="숫자와 -"></div></div>
        <div class="pa-act"><span style="flex:1;font-size:11.5px;color:var(--tl);align-self:center">${a.updatedAt ? `마지막 변경 ${esc(fmtDT(a.updatedAt))} ${esc(a.byName || '')}` : '아직 등록 전 — 등록하면 «갚기» 창에 저절로 보입니다'}</span><button class="pa-btn" onclick="PayAdv.saveAcct()">계좌 저장</button></div>
      </div></div>` : ''}
    </div>`;
    paintCount();
  }

  /* ── 창 ── */
  function closeMod(){ const o = $('pa-ov'); if(o) o.remove(); }
  function openMod(title, body){
    closeMod();
    const o = document.createElement('div'); o.className = 'pa-ov'; o.id = 'pa-ov';
    o.innerHTML = `<div class="pa-mod" role="dialog" aria-modal="true"><div class="pa-mh"><h3>${title}</h3><button class="pa-x" aria-label="닫기" onclick="PayAdv.close()">✕</button></div>${body}</div>`;
    // 바깥을 눌러 닫기 — 적는 칸이 있는 창(신청 · 갚기)은 닫지 않는다 (적던 것이 사라지지 않게)
    o.addEventListener('mousedown', e => { o._down = (e.target === o); });
    o.addEventListener('mouseup', e => { if(e.target === o && o._down && !o.querySelector('#pa-event, #pa-r-amt')) closeMod(); o._down = false; });
    o.addEventListener('keydown', e => { if(e.key === 'Escape' && !o.querySelector('#pa-event')) closeMod(); });
    document.body.appendChild(o);
    try{ const x = o.querySelector('.pa-x'); if(x) x.focus(); }catch(e){}
  }
  function fail(e, what){ X.toast(`${what} 실패: ` + (e && e.code === 'permission-denied' ? '권한이 없습니다 (보안 규칙 v69 게시 전일 수 있어요)' : ((e && e.message) || '')), 'err'); }
  async function run(fn){ if(BUSY) return; BUSY = true; try{ await fn(); } finally { BUSY = false; } }
  // 고치기 직전에 서버의 지금 값을 다시 읽는다 (그새 다른 분이 처리했을 수 있음)
  async function fresh(id){
    if(!paIdOk(id)) return null;
    const s = await getDoc(doc(db, 'payAdvances', id)); if(!s.exists()) return null;
    const r = { id, ...s.data() }; const i = LIST.findIndex(x => x.id === id); if(i >= 0) LIST[i] = r; else LIST.push(r); return r;
  }
  /* 한 건을 «읽고 → 지금도 되는지 다시 보고 → 고치기»를 한 번에 (그새 다른 분이 처리한 것을 덮어쓰지 않게)
     fn(지금 값) 이 { upd, log } 를 주면 고치고, null 을 주면 아무것도 하지 않는다 */
  async function txn(id, fn){
    if(!paIdOk(id)) return null; let out = null;
    await runTransaction(db, async tx => {
      out = null; const ref = doc(db, 'payAdvances', id), s = await tx.get(ref); if(!s.exists()) return;
      const r = { id, ...s.data() }, o = fn(r); if(!o) return;
      const upd = { ...o.upd, updatedAt: Timestamp.now() }; if(o.log) upd.history = arrayUnion(o.log);
      tx.update(ref, upd); out = { r, o };
    });
    if(out){ const u = { ...out.o.upd, updatedAt: Timestamp.now() }; if(out.o.log) u.history = (out.r.history || []).concat([out.o.log]); const m = { ...out.r, ...u }; const i = LIST.findIndex(x => x.id === id); if(i >= 0) LIST[i] = m; else LIST.push(m); out.now = m; }
    return out;
  }

  function openNew(){
    const orgs = X.orgs(); if(!ORG || !orgs.includes(ORG)) ORG = orgs[0] || '';
    const b = X.bank() || {}, depts = X.depts(ORG) || [];
    openMod('🤝 선지급금 신청', `
      <div class="pa-g2">
        ${orgs.length > 1 ? `<div class="pa-fd pa-full"><label>기관</label><select id="pa-org" onchange="PayAdv.newOrg(this.value)">${orgs.map(o => `<option value="${o}" ${o === ORG ? 'selected' : ''}>${esc(ORGS[o] || o)}</option>`).join('')}</select></div>` : ''}
        <div class="pa-fd pa-full"><label>행사 이름</label><input id="pa-event" maxlength="60" placeholder="예: 여름 비전트립"></div>
        <div class="pa-fd"><label>빌릴 금액 (원)</label><input id="pa-amount" inputmode="numeric" maxlength="15" placeholder="0" oninput="PayAdv.fmtAmt(this)"></div>
        <div class="pa-fd"><label>갚을 예정일</label><input id="pa-due" type="date" min="${today()}"></div>
        <div class="pa-fd"><label>쓰는 곳</label><input id="pa-use" maxlength="80" placeholder="예: 숙소 예약금"></div>
        <div class="pa-fd"><label>소속 부서</label><select id="pa-dept"><option value="">— 선택 —</option>${depts.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select></div>
        <div class="pa-fd"><label>받을 은행</label><input id="pa-bank" maxlength="30" value="${esc(b.bank || '')}"></div>
        <div class="pa-fd"><label>예금주</label><input id="pa-holder" maxlength="40" value="${esc(b.holder || '')}"></div>
        <div class="pa-fd pa-full"><label>받을 계좌번호</label><input id="pa-number" maxlength="40" inputmode="numeric" value="${esc(b.account || '')}" placeholder="숫자와 -"></div>
        <div class="pa-note pa-full">지출이 아니라 빌리는 돈입니다. 전액 갚아야 하며, 영수증은 나중에 활동 경비 지출에 올립니다.</div>
      </div>
      <div class="pa-act"><button class="pa-btn l" onclick="PayAdv.close()">닫기</button><button class="pa-btn" id="pa-submit" onclick="PayAdv.submit()">결재 올리기</button></div>`);
  }
  function newOrg(o){ if(!X.orgs().includes(o)) return; ORG = o; const keep = ['event', 'amount', 'due', 'use', 'bank', 'holder', 'number'].map(k => [k, ($('pa-' + k) || {}).value || '']); openNew(); keep.forEach(([k, v]) => { const e = $('pa-' + k); if(e) e.value = v; }); }
  function fmtAmt(el){ const n = paAmt(el.value); el.value = n ? n.toLocaleString('ko-KR') : ''; }

  const submit = () => run(async () => {
    const v = { org: ORG, event: ($('pa-event').value || '').trim().slice(0, 60), amount: paAmt($('pa-amount').value), dueDate: $('pa-due').value || '', use: ($('pa-use').value || '').trim().slice(0, 80),
      dept: $('pa-dept').value || '', bank: ($('pa-bank').value || '').trim().slice(0, 30), holder: ($('pa-holder').value || '').trim().slice(0, 40), number: ($('pa-number').value || '').trim().slice(0, 40) };
    const bad = paCheckNew(v, today()); if(bad){ X.toast(bad, 'err'); return; }
    if(!X.orgs().includes(v.org)){ X.toast('기관을 골라 주세요.', 'err'); return; }
    // 결재선은 교직원 명단으로 만든다 — 명단이 아직 덜 왔거나 비어 있으면 결재 없이 올라가 버리므로 멈춘다 (지급 요청서와 같은 안전장치)
    try{ if(X.staffReady) await X.staffReady(); }catch(e){}
    if(!X.staffCount || !X.staffCount()){ X.toast('교직원 명단을 불러오지 못해 결재선을 만들 수 없습니다. 잠시 뒤 다시 눌러 주세요.', 'err'); return; }
    const ch = X.chain(v.amount, uid(), v.dept, v.org) || { chain: [] }, missing = (ch.missing || []).map(x => String(x).slice(0, 20)).slice(0, 6);
    const chain = (ch.chain || []).map(c => ({ role: c.role || '', position: c.position || '', uid: c.uid, name: c.name || '', status: 'pending', at: null }));
    if(missing.length && !confirm(`결재선에서 담당자를 찾지 못한 직책이 있습니다: ${missing.join(', ')}\n\n${chain.length ? '이 직책은 건너뛰고 올립니다.' : '결재 없이 바로 회계 담당자에게 올라갑니다.'} 그대로 올릴까요?`)) return;
    const rec = { ...v, createdByUid: uid(), applicantName: me().name || '', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
      status: chain.length ? 'approving' : 'approved', chain, chainIndex: 0, chainMissing: missing, repays: {}, oks: {}, nos: {}, repaid: 0, deleted: false,
      history: [hist('created', `${v.event} · ${won(v.amount)}원 신청` + (missing.length ? ` (결재선에서 빠진 직책: ${missing.join(', ')})` : ''))] };
    rec.uids = paUids(rec); rec.turnUid = paTurn(rec);
    let ref;
    try{ ref = await addDoc(collection(db, 'payAdvances'), rec); }catch(e){ fail(e, '신청'); return; }
    LIST.push({ id: ref.id, ...rec });
    const body = `${ORGS[v.org] || v.org} · ${v.dept}\n행사: ${v.event}\n쓰는 곳: ${v.use}\n금액: ₩${won(v.amount)} · 갚을 예정일 ${v.dueDate}`;
    if(chain.length) await X.sendMsg([chain[0].uid], `[선지급금 결재 요청] ${rec.applicantName} · ₩${won(v.amount)}`, body + '\n\n경비 지급 요청서 › «🤝 선지급금»에서 승인/반려해 주세요.');
    else await X.sendMsg(X.mgrUids(), `[선지급금 지급 상신] ${rec.applicantName} · ₩${won(v.amount)}`, body + '\n\n결재선이 없어 바로 올라왔습니다. «🤝 선지급금»에서 입금 뒤 «빌려줌 완료»를 눌러 주세요.');
    closeMod(); X.toast(chain.length ? `선지급금을 신청했습니다 — ${chain[0].name}님 결재 차례입니다.` : '선지급금을 신청했습니다 — 회계 담당자에게 올라갔습니다.', 'ok'); render();
  });

  function open(id){
    const r = get(id); if(!r) return;
    const c = paCalc(r), lb = paLabel(r, today()), t = paTodo(r, uid(), isMgr()), mine = r.createdByUid === uid(), a = ACCT[r.org] || {};
    const stepIdx = r.status === 'approving' ? 1 : r.status === 'approved' ? 2 : r.status === 'lent' ? (c.wait > 0 ? 4 : 3) : r.status === 'done' ? 5 : 0;
    const steps = ['신청', '결재', '빌려줌', '갚음', '입금 확인'].map((s, i) => `<div class="pa-step ${r.status === 'done' || i < stepIdx ? 'done' : i === stepIdx ? 'on' : ''}">${s}</div>`).join('');
    const chain = (r.chain || []).length ? (r.chain || []).map((x, i) => `<div class="pa-row"><div><b>${esc(x.name || '')}</b><small>${esc(x.position || x.role || '')}${x.comment ? ' · ' + esc(x.comment) : ''}</small></div><span></span><span class="pa-chip ${x.status === 'approved' ? '' : x.status === 'rejected' ? 'r' : (r.status === 'approving' && i === r.chainIndex ? 'w' : 'x')}">${x.status === 'approved' ? '승인 ' + esc(fmtDT(x.at)) : x.status === 'rejected' ? '반려' : (r.status === 'approving' && i === r.chainIndex ? '결재 차례' : '기다림')}</span></div>`).join('') : `<div class="pa-note">결재선이 없어 바로 회계 담당자에게 올라갔습니다.</div>`;
    const reps = paReps(r).map(p => { const s = paRepState(r, p), ok = (r.oks || {})[p.id], no = (r.nos || {})[p.id];
      return `<div class="pa-row" data-rep="${esc(p.id)}"><div><b>${won(p.amount)}원</b> · 입금 ${esc(p.date || '')}<small>${esc(fmtDT(p.at))} 기록${ok ? ` · ${esc(ok.name || '')} 확인 ${esc(fmtDT(ok.at))}` : ''}${no ? ` · 받지 못함: ${esc(no.reason || '')}` : ''}</small></div>
        ${isMgr() && r.status === 'lent' && s === 'wait' && !r.deleted ? `<button class="pa-btn" onclick="PayAdv.confirm('${r.id}','${esc(p.id)}')">입금 확인</button><button class="pa-btn d" style="min-width:84px" onclick="PayAdv.deny('${r.id}','${esc(p.id)}')">받지 못함</button>`
          : isMgr() && s === 'ok' && !r.deleted ? `<span class="pa-chip">확인</span><button class="pa-btn l" style="min-width:84px" onclick="PayAdv.unconfirm('${r.id}','${esc(p.id)}')">확인 취소</button>`
          : `<span></span><span class="pa-chip ${s === 'ok' ? '' : s === 'no' ? 'r' : 'w'}">${s === 'ok' ? '확인' : s === 'no' ? '받지 못함' : '확인 기다림'}</span>`}</div>`; }).join('');
    const acts = [];
    if(!r.deleted){
      if(t === 'approve') acts.push(`<button class="pa-btn d" onclick="PayAdv.reject('${r.id}')">반려</button>`, `<button class="pa-btn" onclick="PayAdv.approve('${r.id}')">승인</button>`);
      if(t === 'lend') acts.push(`<button class="pa-btn" onclick="PayAdv.lend('${r.id}')">빌려줌 완료</button>`);
      if(isMgr() && r.status === 'lent' && !paReps(r).length) acts.push(`<button class="pa-btn l" onclick="PayAdv.unlend('${r.id}')">빌려줌 되돌리기</button>`);
      if(mine && (r.status === 'approving' || r.status === 'approved')) acts.push(`<button class="pa-btn d" onclick="PayAdv.cancel('${r.id}')">신청 취소</button>`);
      if((isMgr() && r.status !== 'lent') || (mine && (r.status === 'canceled' || r.status === 'rejected'))) acts.push(`<button class="pa-btn d" onclick="PayAdv.del('${r.id}')">지우기</button>`);
    } else {
      if(isMgr()) acts.push(`<button class="pa-btn" onclick="PayAdv.restore('${r.id}')">되살리기</button>`);
      if(isSuper()) acts.push(`<button class="pa-btn d" onclick="PayAdv.purge('${r.id}')">완전히 지우기</button>`);
    }
    const repayBox = (t === 'repay') ? `<div class="pa-sec">갚기</div>
      ${a.number ? `<div class="pa-acct"><div><small>갚을 계좌 (${esc(ORGS[r.org] || r.org)})</small><b id="pa-racct">${esc(acctLine(a))}</b>${a.holder ? ' · ' + esc(a.holder) : ''}</div><button class="pa-btn l" style="min-width:64px" onclick="PayAdv.copy('${esc(String(a.number).replace(/[^0-9]/g, ''))}')">복사</button></div>`
        : `<div class="pa-note w">갚을 계좌가 아직 등록되지 않았습니다. 회계 담당자에게 계좌를 물어 입금해 주세요.</div>`}
      <div class="pa-g2"><div class="pa-fd"><label>이번에 갚은 금액 (원)</label><input id="pa-r-amt" inputmode="numeric" maxlength="15" value="${won(c.canReport)}" oninput="PayAdv.fmtAmt(this)"></div>
        <div class="pa-fd"><label>입금한 날</label><input id="pa-r-date" type="date" max="${today()}" value="${today()}"></div></div>
      <div class="pa-act"><button class="pa-btn" id="pa-r-go" onclick="PayAdv.repay('${r.id}')">갚았어요</button></div>
      <div class="pa-note">먼저 입금한 뒤 눌러 주세요. 나눠 갚을 수 있고, 회계 담당자가 «입금 확인»을 눌러야 갚은 돈으로 잡힙니다.</div>` : '';
    const H = (r.history || []).slice().reverse().map(h => `<div>${esc(fmtDT(h.at))} · ${esc(h.name || '')} · ${esc(h.text || '')}</div>`).join('');
    openMod(`${esc(r.event || '')} <span class="pa-chip ${lb.c}" style="margin-left:6px">${esc(lb.ko)}</span>`, `
      <div class="pa-steps">${steps}</div>
      <div class="pa-g3"><div class="pa-box"><small>빌린 돈</small><b>${won(c.amount)}</b></div><div class="pa-box"><small>갚은 돈</small><b>${won(c.repaid)}</b></div><div class="pa-box ${c.left > 0 && r.status === 'lent' ? 'hot' : ''}"><small>남은 돈</small><b>${won(r.status === 'lent' || r.status === 'done' ? c.left : c.amount)}</b></div></div>
      <div class="pa-g2"><div class="pa-box"><small>신청 · 부서</small><b style="font-size:13.5px">${esc(r.applicantName || '')} · ${esc(r.dept || '')}</b></div><div class="pa-box"><small>갚을 예정일</small><b style="font-size:13.5px">${esc(r.dueDate || '')}${paOverdue(r, today()) ? ' · 지남' : ''}</b></div>
        <div class="pa-box pa-full"><small>쓰는 곳</small><b style="font-size:13.5px">${esc(r.use || '')}</b></div></div>
      ${(isMgr() || mine) ? `<div class="pa-acct"><div><small>받을 계좌 (신청한 선생님)</small><b>${esc(`${r.bank || ''} ${r.number || ''}`.trim())}</b>${r.holder ? ' · ' + esc(r.holder) : ''}</div>${isMgr() ? `<button class="pa-btn l" style="min-width:64px" onclick="PayAdv.copy('${esc(String(r.number || '').replace(/[^0-9]/g, ''))}')">복사</button>` : '<span></span>'}</div>` : ''}
      ${r.status === 'rejected' && r.rejectReason ? `<div class="pa-note w">반려 사유: ${esc(r.rejectReason)}</div>` : ''}
      ${r.lentAt ? `<div class="pa-note">빌려준 날 ${esc(fmtDT(r.lentAt))} · ${esc(r.lentByName || '')}</div>` : ''}
      <div class="pa-sec">결재</div><div class="pa-rows">${chain}</div>
      ${reps ? `<div class="pa-sec">갚은 기록</div><div class="pa-rows">${reps}</div>` : ''}
      ${repayBox}
      ${acts.length ? `<div class="pa-act">${acts.join('')}</div>` : ''}
      ${H ? `<div class="pa-sec">이력</div><div class="pa-hist">${H}</div>` : ''}`);
  }
  const reopen = id => { render(); if(get(id)) open(id); else closeMod(); };
  const stale = id => { X.toast('그새 상태가 바뀌었습니다 — 다시 확인해 주세요.', 'err'); reopen(id); };

  const approve = id => run(async () => {
    let r; try{ r = await fresh(id); }catch(e){ fail(e, '승인'); return; }
    if(!r || paTodo(r, uid(), isMgr()) !== 'approve'){ stale(id); return; }
    const comment = prompt(`${r.event} · ₩${won(r.amount)} 선지급금을 승인합니다.\n\n남기실 말이 있으면 적어 주세요. (없으면 비워 두고 확인)`, ''); if(comment === null) return;
    let t; try{ t = await txn(id, c => {
      if(c.deleted || paTodo(c, uid(), false) !== 'approve') return null;
      const idx = c.chainIndex, chain = c.chain.map(x => ({ ...x })); chain[idx] = { ...chain[idx], status: 'approved', at: Timestamp.now(), comment: String(comment || '').trim().slice(0, 200) };
      const last = idx >= chain.length - 1, upd = { chain, chainIndex: last ? idx : idx + 1, status: last ? 'approved' : 'approving' }; upd.turnUid = paTurn({ ...c, ...upd });
      return { upd, last, next: chain[idx + 1], log: hist('approved', `${chain[idx].name} 승인` + (chain[idx].comment ? ` — ${chain[idx].comment}` : '')) };
    }); }catch(e){ fail(e, '승인'); return; }
    if(!t){ stale(id); return; }
    const body = `${ORGS[r.org] || r.org} · ${r.dept || ''}\n행사: ${r.event}\n쓰는 곳: ${r.use}\n금액: ₩${won(r.amount)} · 갚을 예정일 ${r.dueDate}`;
    if(t.o.last){ await X.sendMsg(X.mgrUids(), `[선지급금 지급 상신] ${r.applicantName} · ₩${won(r.amount)}`, body + '\n\n결재가 끝났습니다. 입금 뒤 «빌려줌 완료»를 눌러 주세요.'); await X.sendMsg([r.createdByUid], '[결재 완료] 선지급금이 회계 담당자에게 올라갔습니다', body); }
    else { await X.sendMsg([t.o.next.uid], `[선지급금 결재 요청] ${r.applicantName} · ₩${won(r.amount)}`, body + '\n\n경비 지급 요청서 › «🤝 선지급금»에서 승인/반려해 주세요.'); }
    X.toast(t.o.last ? '승인했습니다 — 회계 담당자에게 올라갔습니다.' : '승인했습니다. 다음 결재자에게 넘어갔습니다.', 'ok'); reopen(id);
  });
  const reject = id => run(async () => {
    let r; try{ r = await fresh(id); }catch(e){ fail(e, '반려'); return; }
    if(!r || paTodo(r, uid(), isMgr()) !== 'approve'){ stale(id); return; }
    const reason = prompt('반려 사유를 적어 주세요.', ''); if(reason === null) return; const why = String(reason).trim().slice(0, 200); if(!why){ X.toast('반려 사유를 적어 주세요.', 'err'); return; }
    let t; try{ t = await txn(id, c => {
      if(c.deleted || paTodo(c, uid(), false) !== 'approve') return null;
      const idx = c.chainIndex, chain = c.chain.map(x => ({ ...x })); chain[idx] = { ...chain[idx], status: 'rejected', at: Timestamp.now(), comment: why };
      return { upd: { chain, status: 'rejected', turnUid: '', rejectReason: why }, log: hist('rejected', `${chain[idx].name} 반려 — ${why}`) };
    }); }catch(e){ fail(e, '반려'); return; }
    if(!t){ stale(id); return; }
    await X.sendMsg([r.createdByUid], '[반려] 선지급금 신청이 반려되었습니다', `행사: ${r.event}\n금액: ₩${won(r.amount)}\n사유: ${why}`);
    X.toast('반려했습니다.', 'ok'); reopen(id);
  });
  const lend = id => run(async () => {
    if(!isMgr()){ X.toast('회계 담당자만 할 수 있습니다.', 'err'); return; }
    let r; try{ r = await fresh(id); }catch(e){ fail(e, '처리'); return; }
    if(!r || r.deleted || r.status !== 'approved'){ stale(id); return; }
    const noChain = !(r.chain || []).length, miss = (r.chainMissing || []).join(', ');
    if(!confirm(`${r.applicantName} 선생님 계좌로 ₩${won(r.amount)}을 입금하셨나요?\n\n${r.bank || ''} ${r.number || ''} (예금주 ${r.holder || '—'})\n` + (noChain ? `\n※ 결재를 거치지 않은 신청입니다${miss ? ` (담당자를 찾지 못한 직책: ${miss})` : ' (금액 기준으로 결재 없음)'}.\n` : (miss ? `\n※ 결재선에서 빠진 직책: ${miss}\n` : '')) + '\n«확인»을 누르면 빌려준 상태가 됩니다.')) return;
    let t; try{ t = await txn(id, c => (c.deleted || c.status !== 'approved') ? null : { upd: { status: 'lent', lentAt: Timestamp.now(), lentBy: uid(), lentByName: me().name || '' }, log: hist('lent', `₩${won(c.amount)} 빌려줌`) }); }catch(e){ fail(e, '처리'); return; }
    if(!t){ stale(id); return; }
    const a = ACCT[r.org] || {};
    await X.sendMsg([r.createdByUid], `[선지급금 입금] ₩${won(r.amount)} — ${r.event}`, `신청하신 계좌로 입금했습니다.\n갚을 예정일: ${r.dueDate}` + (a.number ? `\n갚을 계좌: ${acctLine(a)} (${a.holder || ''})` : '') + '\n\n회비가 걷히면 입금한 뒤 «🤝 선지급금 › 갚기»에서 «갚았어요»를 눌러 주세요.');
    X.toast('빌려줌 완료로 기록했습니다.', 'ok'); reopen(id);
  });
  const unlend = id => run(async () => {
    if(!isMgr()) return; let r; try{ r = await fresh(id); }catch(e){ fail(e, '되돌리기'); return; }
    if(!r || r.deleted || r.status !== 'lent' || paReps(r).length){ stale(id); return; }
    if(!confirm('«빌려줌 완료»를 되돌립니다. 아직 입금하지 않았을 때만 눌러 주세요.')) return;
    let t; try{ t = await txn(id, c => (c.deleted || c.status !== 'lent' || paReps(c).length) ? null : { upd: { status: 'approved', lentAt: null, lentBy: '', lentByName: '' }, log: hist('unlent', '빌려줌 되돌림') }); }catch(e){ fail(e, '되돌리기'); return; }
    if(!t){ stale(id); return; }
    await X.sendMsg([r.createdByUid], `[선지급금] 빌려줌 완료가 되돌려졌습니다 — ${r.event}`, '회계 담당자가 «빌려줌 완료»를 되돌렸습니다. 아직 입금되지 않은 상태입니다.');
    X.toast('되돌렸습니다.', 'ok'); reopen(id);
  });
  const repay = id => run(async () => {
    let r; try{ r = await fresh(id); }catch(e){ fail(e, '기록'); return; }
    if(!r || r.deleted || r.status !== 'lent' || r.createdByUid !== uid()){ stale(id); return; }
    const amount = paAmt(($('pa-r-amt') || {}).value), date = ($('pa-r-date') || {}).value || '';
    const bad = paCheckRepay(r, amount, date, today()); if(bad){ X.toast(bad, 'err'); return; }
    const pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    let t; try{ t = await txn(id, c => (c.deleted || c.status !== 'lent' || c.createdByUid !== uid() || paCheckRepay(c, amount, date, today())) ? null
      : { upd: { repays: { ...(c.repays || {}), [pid]: { amount, date, at: Timestamp.now(), byUid: uid() } } }, log: hist('repay', `₩${won(amount)} 갚음 (입금 ${date})`) }); }catch(e){ fail(e, '기록'); return; }
    if(!t){ stale(id); return; }
    await X.sendMsg(X.mgrUids(), `[선지급금 상환] ${r.applicantName} · ₩${won(amount)}`, `행사: ${r.event}\n입금한 날: ${date}\n금액: ₩${won(amount)}\n\n통장을 확인하고 «🤝 선지급금»에서 «입금 확인»을 눌러 주세요.`);
    X.toast('갚았다고 기록했습니다 — 회계 담당자가 확인하면 반영됩니다.', 'ok'); reopen(id);
  });
  const repOf = (r, pid) => paReps(r).find(x => x.id === pid);
  const confirmRep = (id, pid) => run(async () => {
    if(!isMgr()){ X.toast('회계 담당자만 할 수 있습니다.', 'err'); return; }
    let t; try{ t = await txn(id, c => {
      const p = repOf(c, pid); if(c.deleted || c.status !== 'lent' || !p || paRepState(c, p) !== 'wait') return null;
      if(!(Number.isInteger(p.amount) && p.amount > 0)) return null;
      const oks = { ...(c.oks || {}), [pid]: { at: Timestamp.now(), by: uid(), name: me().name || '' } }, k = paCalc({ ...c, oks });
      if(k.repaid > k.amount) return null;
      const done = k.left === 0, upd = { oks, repaid: k.repaid }; if(done){ upd.status = 'done'; upd.doneAt = Timestamp.now(); }
      return { upd, p, k, done, log: hist('confirm', `₩${won(p.amount)} 입금 확인` + (done ? ' — 모두 갚음' : ` (남은 돈 ₩${won(k.left)})`)) };
    }); }catch(e){ fail(e, '확인'); return; }
    if(!t){ stale(id); return; }
    const r = t.r, o = t.o;
    await X.sendMsg([r.createdByUid], o.done ? `[선지급금 완료] ${r.event} — 모두 갚았습니다` : `[입금 확인] ₩${won(o.p.amount)} — ${r.event}`, o.done ? `빌린 돈 ₩${won(r.amount)}을 모두 갚았습니다.` : `확인한 금액: ₩${won(o.p.amount)}\n남은 돈: ₩${won(o.k.left)}`);
    X.toast(o.done ? '입금 확인 — 모두 갚아 완료되었습니다.' : `입금 확인했습니다. 남은 돈 ₩${won(o.k.left)}`, 'ok'); reopen(id);
  });
  const unconfirm = (id, pid) => run(async () => {
    if(!isMgr()) return;
    if(!confirm('이 «입금 확인»을 취소합니다. 잘못 누른 경우에만 쓰세요.')) return;
    let t; try{ t = await txn(id, c => {
      if(c.deleted || !(c.oks || {})[pid] || (c.status !== 'lent' && c.status !== 'done')) return null;
      const oks = { ...(c.oks || {}) }; delete oks[pid]; const k = paCalc({ ...c, oks });
      return { upd: { oks, repaid: k.repaid, status: 'lent', doneAt: null }, k, log: hist('unconfirm', '입금 확인 취소') };
    }); }catch(e){ fail(e, '취소'); return; }
    if(!t){ stale(id); return; }
    await X.sendMsg([t.r.createdByUid], `[선지급금] 입금 확인이 취소되었습니다 — ${t.r.event}`, `회계 담당자가 입금 확인 한 건을 취소했습니다.\n남은 돈: ₩${won(t.o.k.left)}`);
    X.toast('입금 확인을 취소했습니다.', 'ok'); reopen(id);
  });
  const deny = (id, pid) => run(async () => {
    if(!isMgr()) return;
    const reason = prompt('통장에 들어오지 않았나요? 신청한 선생님께 보낼 말을 적어 주세요.', '입금이 확인되지 않습니다.'); if(reason === null) return; const why = String(reason || '').trim().slice(0, 200);
    let t; try{ t = await txn(id, c => {
      const p = repOf(c, pid); if(c.deleted || c.status !== 'lent' || !p || paRepState(c, p) !== 'wait') return null;
      return { upd: { nos: { ...(c.nos || {}), [pid]: { at: Timestamp.now(), by: uid(), name: me().name || '', reason: why } } }, p, log: hist('deny', `₩${won(p.amount)} 받지 못함 — ${why}`) };
    }); }catch(e){ fail(e, '처리'); return; }
    if(!t){ stale(id); return; }
    await X.sendMsg([t.r.createdByUid], `[입금 미확인] ₩${won(t.o.p.amount)} — ${t.r.event}`, `회계 담당자가 입금을 확인하지 못했습니다.\n${why}\n\n입금한 뒤 «갚기»에서 다시 기록해 주세요.`);
    X.toast('받지 못함으로 기록했습니다.', 'ok'); reopen(id);
  });
  const cancel = id => run(async () => {
    if(!confirm('이 선지급금 신청을 취소할까요?')) return;
    let t; try{ t = await txn(id, c => (c.deleted || c.createdByUid !== uid() || (c.status !== 'approving' && c.status !== 'approved')) ? null : { upd: { status: 'canceled', turnUid: '' }, log: hist('canceled', '신청 취소') }); }catch(e){ fail(e, '취소'); return; }
    if(!t){ stale(id); return; }
    X.toast('신청을 취소했습니다.', 'ok'); reopen(id);
  });
  const del = id => run(async () => {
    const r0 = get(id); if(!r0) return;
    if(r0.status === 'lent'){ X.toast('빌려준 상태에서는 지울 수 없습니다 — 모두 갚은 뒤에 지울 수 있어요.', 'err'); return; }
    const mineEnd = c => c.createdByUid === uid() && (c.status === 'canceled' || c.status === 'rejected');
    if(!(isMgr() || mineEnd(r0))){ X.toast('결재 중이거나 진행 중인 것은 지울 수 없습니다 — 먼저 «신청 취소»를 해 주세요.', 'err'); return; }
    if(!confirm('이 선지급금을 지울까요? («지운 것»에서 회계 담당자가 되살릴 수 있습니다)')) return;
    let t; try{ t = await txn(id, c => (c.deleted || c.status === 'lent' || !(isMgr() || mineEnd(c))) ? null : { upd: { deleted: true, deletedAt: Timestamp.now(), deletedBy: uid() }, log: hist('deleted', '지움') }); }catch(e){ fail(e, '지우기'); return; }
    if(!t){ stale(id); return; }
    if(t.r.createdByUid !== uid()) await X.sendMsg([t.r.createdByUid], `[선지급금] 회계 담당자가 지웠습니다 — ${t.r.event}`, `금액: ₩${won(t.r.amount)}\n궁금한 점은 회계 담당자에게 물어 주세요.`);
    X.toast('지웠습니다.', 'ok'); closeMod(); render();
  });
  const restore = id => run(async () => {
    if(!isMgr()) return;
    let t; try{ t = await txn(id, c => !c.deleted ? null : { upd: { deleted: false, deletedAt: null, deletedBy: '' }, log: hist('restored', '되살림') }); }catch(e){ fail(e, '되살리기'); return; }
    if(!t){ stale(id); return; }
    X.toast('되살렸습니다.', 'ok'); closeMod(); render();
  });
  const purge = id => run(async () => {
    const r = get(id); if(!isSuper() || !r || !r.deleted) return;
    if(!confirm('완전히 지웁니다. 되돌릴 수 없습니다.')) return;
    try{ await deleteDoc(doc(db, 'payAdvances', id)); }catch(e){ fail(e, '지우기'); return; }
    LIST = LIST.filter(x => x.id !== id); X.toast('완전히 지웠습니다.', 'ok'); closeMod(); render();
  });
  const saveAcct = () => run(async () => {
    if(!isMgr()){ X.toast('회계 담당자만 고칠 수 있습니다.', 'err'); return; }
    const org = ORG, v = { bank: ($('pa-a-bank').value || '').trim().slice(0, 30), holder: ($('pa-a-holder').value || '').trim().slice(0, 40), number: ($('pa-a-number').value || '').trim().slice(0, 40) };
    if(!v.number){ X.toast('계좌번호를 적어 주세요.', 'err'); return; }
    if(!/^[0-9][0-9\- ]{5,}$/.test(v.number)){ X.toast('계좌번호는 숫자와 «-»만 적어 주세요.', 'err'); return; }
    const old = ACCT[org] || {};
    if(old.number && !confirm(`${ORGS[org] || org} 갚을 계좌를 바꿉니다.\n\n지금: ${acctLine(old)} (예금주 ${old.holder || '—'})\n새로: ${acctLine(v)} (예금주 ${v.holder || '—'})\n\n선생님 «갚기» 창에 이 계좌가 나옵니다. 계좌번호를 다시 확인해 주세요.`)) return;
    const rec = { ...v, updatedAt: Timestamp.now(), byName: me().name || '', byUid: uid() };
    try{ await setDoc(doc(db, 'payConfig', 'advance'), { [org]: rec }, { merge: true }); }catch(e){ fail(e, '저장'); return; }
    ACCT[org] = rec; X.toast('갚을 계좌를 저장했습니다.', 'ok'); render();
  });
  // 예정일이 지난 건 — 회계 담당자가 이 화면을 열 때 신청자에게 쪽지 (7일에 한 번)
  async function nudge(){
    if(!isMgr()) return; const t = today(), wk = 7 * 86400000;
    for(const r of LIST){
      if(r.deleted || !paOverdue(r, t)) continue;
      if(tsMs(r.dueNoticeAt) && Date.now() - tsMs(r.dueNoticeAt) < wk) continue;
      try{
        await updateDoc(doc(db, 'payAdvances', r.id), { dueNoticeAt: Timestamp.now() }); r.dueNoticeAt = Timestamp.now();
        await X.sendMsg([r.createdByUid], `[선지급금] 갚을 예정일이 지났습니다 — ${r.event}`, `갚을 예정일: ${r.dueDate}\n남은 돈: ₩${won(paCalc(r).left)}\n\n입금한 뒤 «🤝 선지급금 › 갚기»에서 «갚았어요»를 눌러 주세요.`);
      }catch(e){ /* 다음에 다시 */ }
    }
  }
  async function copy(t){ try{ await navigator.clipboard.writeText(String(t || '')); X.toast('계좌번호를 복사했습니다.', 'ok'); }catch(e){ X.toast('복사하지 못했습니다 — 직접 적어 주세요.', 'err'); } }
  async function show(){ if(!LOADED) await load(); render(); nudge(); }

  const api = { load, render, show, open, openNew, newOrg, fmtAmt, submit, approve, reject, lend, unlend, repay, confirm: confirmRep, unconfirm, deny, cancel, del, restore, purge, saveAcct, copy,
    close: closeMod, setOrg: o => { ORG = o; render(); }, setTrash: v => { TRASH = !!v; render(); }, todoCount, list: () => LIST };
  window.PayAdv = api;
  return api;
}
