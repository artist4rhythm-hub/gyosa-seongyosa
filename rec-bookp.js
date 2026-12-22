/* ═══════════════════════════════════════════════════════════
   🖨 rec-bookp.js — 생활기록부(고등부) 4단계: 출력 (A4) (v288)
   · 누가: 그 학년도의 최종 담당 · 수퍼관리자만 «출력» 탭이 열린다 (현우님 12/20: 아무나 출력하지 못하게 · 최종 승인자만)
   · 무엇을: 학생 한 명 — 고른 학년도와 앞뒤 두 해에 있는 그 학생의 생활기록부를 한 부로 (학년마다 한 줄)
       ─ 마감된 학년도 = 마감 때 굳혀 둔 한 벌(snaps/{판})을 그대로  ·  마감 전 = 지금 글 + «마감 전 — 검토용» 물결 글자
       ─ 다른 학년도는 내가 볼 수 있는 것만 (그 해의 최종 담당 · 검토 선생님이 아니면 빠짐 — 빠진 해는 알려 줌)
   · 주민등록번호 자리: 기본은 «090315-3******»(생년월일 + 뒤 첫자리 + 별표) — 저장된 번호가 없어도 학생관리의 생년월일 · 성별로 만든다
       «생년월일만» · «전체»(rec-books.js에 저장된 번호 · 고를 때와 출력할 때마다 기록)로 바꿀 수 있음
   · 출력할 때마다 «바꾼 기록»에 누가 · 언제 · 누구 것을 뽑았는지 한 줄
   · v289: 사진(첫 쪽 오른쪽 위) · 교과 성적 표(«성적 증명»에 굳혀 둔 과목 · 점수 — 단위수 · 원점수 · 성취도) · 발급(발급번호 · 발급 대장 · «위 사실을 증명합니다»)
       ─ 발급은 고른 학년도가 모두 마감본일 때만 · 발급 대장에는 주민등록번호를 늘 가린 모양으로 남긴다 (종이에만 전체)
   · 계산(maskRrn · dateKo · hakLines · buildDoc · paperHTML)은 화면과 상관없이 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
import * as W from './rec-bookw.js?v=289';
import * as K from './rec-bookc.js?v=289';
import * as S from './rec-books.js?v=289';
import * as PP from './rec-paper.js?v=282';      // 성적 한 줄 셈 (성적 증명과 같은 셈)
import * as RK from './rec-calc.js?v=274';      // 🔐 주민등록번호 보관 (전체 출력은 저장된 번호가 있을 때만)
export const SCHOOL_KO = '다니엘아마츠학교';
export const SPAN = 2;      // 고른 학년도의 앞뒤 몇 해까지 함께 찾는가 (고등부는 세 해)
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const genKo = g => (g === '남' || g === 'M' || g === 'm') ? '남' : (g === '여' || g === 'F' || g === 'f') ? '여' : '';

/* 주민등록번호 자리 — 생년월일 6자리 + 뒤 첫자리 + 별표 6개 (번호를 저장하지 않고 생년월일 · 성별로 만든다)
   뒤 첫자리: 1900년대 남 1 · 여 2 / 2000년대 남 3 · 여 4 — 성별을 모르면 그 자리도 별표 */
export function maskRrn(birth, gender){
  if(!isDate(birth)) return '';
  const y = Number(birth.slice(0, 4)); const front = birth.slice(2, 4) + birth.slice(5, 7) + birth.slice(8, 10);
  const k = genKo(gender); const g = k === '남' ? (y >= 2000 ? '3' : '1') : k === '여' ? (y >= 2000 ? '4' : '2') : '*';
  return `${front}-${g}******`;
}
export const dateKo = d => isDate(d) ? `${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일` : '';
/* 학적 사항 — 학생관리의 과정별 학적 기록(stages: e 초등 · m 중등 · h 고등)에서 줄을 만든다 */
export function hakLines(stu, school){
  const S = [['e', '초등과정', '수료'], ['m', '중등과정', '졸업'], ['h', '고등과정', '졸업']]; const st = (stu && stu.stages && typeof stu.stages === 'object') ? stu.stages : {}; const out = []; const sc = school || SCHOOL_KO;
  S.forEach(([k, name, outKo]) => { const v = st[k]; if(!v || typeof v !== 'object') return;
    if(v.in === 'admit' || v.in === 'transfer') out.push(`${dateKo(v.inDate) || '(날짜 없음)'} ${sc} ${name} ${v.in === 'transfer' ? '편입' : '입학'}`);
    if(v.out === 'done' || v.out === 'grad') out.push(`${dateKo(v.outDate) || '(날짜 없음)'} ${sc} ${name} ${outKo}`); });
  if(!out.length && isDate(stu && stu.admitDate)) out.push(`${dateKo(stu.admitDate)} ${sc} 입학`);
  return out;
}
/* 교과 성적 표 — «성적 증명»에 굳혀 둔 학기별 과목 줄(recTranscripts)에서 · 고른 학년도의 학기만 · 성적 증명과 같은 셈
   terms: 나학평 학기 [{ id, year, term }] → [{ year, term, rows: [{ ko, credit, score, grade }] }] */
export function gradeRows(tdoc, rules, terms, years, info){
  const T = (tdoc && tdoc.terms && typeof tdoc.terms === 'object') ? tdoc.terms : {}; const Y = (years || []).map(Number); const R = Object.assign(RK.DEFAULT_RULES(), rules || {}); const out = []; let skipped = 0;
  (terms || []).filter(t => t && T[t.id] && Y.includes(Number(t.year))).sort((a, b) => (Number(a.year) - Number(b.year)) || ((Number(a.term) || 0) - (Number(b.term) || 0))).forEach(t => {
    // 성적 증명에서 «확정»한 학기만 · 채울 곳(단위수 · 점수 · 승인 전)이 남은 학기는 넣지 않는다 — 덜 된 성적이 발급본에 들어가지 않게 (영문 이름은 여기서 쓰지 않으므로 보지 않음)
    let c = null; try{ c = PP.termCalc((T[t.id] || {}).rows || [], R); }catch(e){ c = null; }
    if(!c || !(T[t.id] || {}).fixed || c.bad.some(b => b.why !== 'en')){ skipped++; return; }
    const rows = c.lines.map(l => ({ ko: str(l.ko, 60), credit: l.credit == null ? '' : String(RK.round(l.credit, 1)), score: l.pass ? 'P' : (l.score == null ? '' : RK.fix(l.score, 1)), grade: str(l.grade, 6) }));
    if(rows.length) out.push({ year: Number(t.year), term: Number(t.term) || 0, rows }); });
  if(info) info.skipped = skipped;
  return out;
}
/* 한 부의 내용 — years: [{ year, gradeNo, secName, hrName, src:'snap'|'live', ver, secs:[{ id, k, name, sub, text, na }] }] (학년도 순서 무관)
   항목 순서 · 이름은 가장 늦은 학년도의 것을 따른다. 창의적 체험활동 네 가지는 한 표로 묶는다. */
export function buildDoc(stu, years, opts){
  const o = Object.assign({ rrn: 'mask', rrnFull: '', school: SCHOOL_KO, printedBy: '', printedAt: 0, grades: null, photo: '', no: '', date: '' }, opts || {});
  const full = o.rrn === 'full' ? S.rrnFmt(o.rrnFull) : '';      // 전체는 저장된 번호가 있을 때만 — 없으면 가린 모양으로
  const Y = (years || []).filter(y => y && Array.isArray(y.secs)).slice().sort((a, b) => a.year - b.year);
  const last = Y[Y.length - 1] || { secs: [] }; const order = []; const nameOf = {};
  const add = y => y.secs.forEach(s => { if(!order.includes(s.k)) order.push(s.k); if(!(s.k in nameOf)) nameOf[s.k] = s.name || s.k; });
  add(last); Y.slice(0, -1).reverse().forEach(add);      // 늦은 해의 순서가 먼저 · 앞 해에만 있는 항목은 뒤에
  const cell = s => ({ sub: str(s.sub, 80), text: s.na ? '' : String(s.text || '').trim(), na: !!s.na });
  const rowsOf = k => Y.map(y => ({ year: y.year, grade: Number(y.gradeNo) || 0, items: y.secs.filter(s => s.k === k).map(cell) })).filter(r => r.items.length);
  const parts = []; let cre = null;
  order.forEach(k => {
    if(k === 'id') return;      // 인적 · 학적 사항은 머리에 따로
    if(k.indexOf('cre_') === 0){ if(!cre){ cre = { k: 'cre', name: '창의적 체험활동상황', kind: 'cre', areas: [] }; parts.push(cre); }
      cre.areas.push({ k, name: String(nameOf[k]).replace(/^창의적 체험활동\s*[—-]\s*/, ''), rows: rowsOf(k) }); return; }
    parts.push({ k, name: nameOf[k], kind: k === 'seteuk' ? 'seteuk' : 'text', rows: rowsOf(k) });
  });
  // 교과 성적 표 — 세부능력 및 특기사항 바로 앞에 (없으면 맨 뒤)
  const GR = (o.grades || []).filter(g => g && Y.some(y => y.year === g.year) && (g.rows || []).length);
  if(GR.length){ const gp = { k: 'grade', name: '교과학습발달상황 — 과목 · 성적', kind: 'grade', terms: GR.map(g => ({ year: g.year, grade: Number((Y.find(y => y.year === g.year) || {}).gradeNo) || 0, term: g.term, rows: g.rows })) };
    const i = parts.findIndex(p => p.kind === 'seteuk'); if(i < 0) parts.push(gp); else parts.splice(i, 0, gp); }
  const b = stu || {};
  return { no: str(o.no, 12), date: isDate(o.date) ? o.date : '', photo: PHOTO_RE.test(String(o.photo || '')) ? o.photo : '', school: o.school, title: '학교생활세부사항기록부',
    stu: { name: str(b.name, 60), gender: genKo(b.gender), birth: isDate(b.birth) ? b.birth : '',
      rrn: o.rrn === 'birth' ? dateKo(b.birth) : (full || maskRrn(b.birth, b.gender)), rrnFull: !!full, rrnLabel: o.rrn === 'birth' ? '생년월일' : '주민등록번호', addr: str(b.address || b.addr, 200), hak: hakLines(b, o.school) },
    cls: Y.map(y => ({ year: y.year, grade: Number(y.gradeNo) || 0, secName: str(y.secName, 60), hrName: str(y.hrName, 40), src: y.src, ver: Number(y.ver) || 0 })),
    idNote: rowsOf('id'), parts, draft: Y.some(y => y.src !== 'snap'), printedBy: str(o.printedBy, 40), printedAt: Number(o.printedAt) || 0 };
}
const para = t => escH(t).replace(/\n/g, '<br>');
const N = v => { const n = Number(v); return isFinite(n) ? n : 0; };      // 종이에 넣는 숫자는 늘 숫자로 (발급 대장에서 꺼낸 것도 그대로 믿지 않음)
const gradeKo = r => N(r.grade) ? `${N(r.grade)}학년` : `${N(r.year) || ''}`;
const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/;
const itemText = it => it.na ? '해당 없음' : (it.text ? para(it.text) : '');
/* A4 종이 — 표의 머리 · 꼬리 줄이 쪽마다 위아래 여백이 된다 (인쇄 여백 0에서 글이 종이 끝에 붙지 않게) */
export function paperHTML(doc){
  const s = doc.stu || {}; const ph = PHOTO_RE.test(String(doc.photo || '')) ? doc.photo : ''; let n = 0; const H = t => `<h2 class="rq-h">${++n}. ${escH(t)}</h2>`;
  const tbl = (head, rows, cls) => `<table class="rq-t ${cls || ''}"><thead><tr>${head.map(h => `<th${h[1] ? ` style="width:${h[1]}"` : ''}>${escH(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="rq-none">해당 사항 없음</td></tr>`}</tbody></table>`;
  let h = `<div class="rq-top${ph ? ' ph' : ''}">${doc.no ? `<div class="rq-no">제 ${escH(doc.no)} 호</div>` : ''}<div class="rq-title"><small>${escH(doc.school)}</small><h1>${escH(doc.title)}</h1></div>${ph ? `<img class="rq-photo" src="${escH(ph)}" alt="">` : ''}</div>`;
  h += tbl([['학년도', '18%'], ['학년', '14%'], ['반', '34%'], ['담임 성명', '34%']], doc.cls.map(c => `<tr><td class="c">${N(c.year) || ''}</td><td class="c">${N(c.grade) || ''}</td><td class="c">${escH(c.secName)}</td><td class="c">${escH(c.hrName)}</td></tr>`), 'rq-cls');
  h += H('인적 · 학적사항');
  h += `<table class="rq-t rq-id"><tbody><tr><th style="width:16%">성명</th><td style="width:34%">${escH(s.name)}</td><th style="width:16%">성별</th><td style="width:34%">${escH(s.gender)}</td></tr>
    <tr><th>${escH(s.rrnLabel)}</th><td class="rq-num">${escH(s.rrn)}</td><th>주소</th><td>${escH(s.addr)}</td></tr>
    <tr><th>학적사항</th><td colspan="3">${s.hak.map(escH).join('<br>')}</td></tr>
    ${doc.idNote.some(r => r.items.some(it => it.text)) ? `<tr><th>특기사항</th><td colspan="3">${doc.idNote.filter(r => r.items.some(it => it.text)).map(r => `<b>${gradeKo(r)}</b> ${r.items.map(itemText).join('<br>')}`).join('<br>')}</td></tr>` : ''}</tbody></table>`;
  doc.parts.forEach(p => {
    h += H(p.name);
    if(p.kind === 'cre'){ const rows = []; const gs = [...new Set(p.areas.flatMap(a => a.rows.map(r => r.year)))].sort((a, b) => a - b);
      gs.forEach(y => { const A = p.areas.map(a => ({ a, r: a.rows.find(r => r.year === y) })).filter(x => x.r); A.forEach((x, i) => rows.push(`<tr>${i ? '' : `<td class="c" rowspan="${A.length}">${gradeKo(x.r)}</td>`}<td class="c">${escH(x.a.name)}</td><td>${x.r.items.map(itemText).join('<br>')}</td></tr>`)); });
      h += tbl([['학년', '11%'], ['영역', '17%'], ['특기사항', '']], rows); return; }
    if(p.kind === 'grade'){ const rows = []; p.terms.forEach(t => t.rows.forEach((r, i) => rows.push(`<tr>${i ? '' : `<td class="c" rowspan="${t.rows.length}">${N(t.grade) ? N(t.grade) + '학년' : (N(t.year) || '')}${N(t.term) ? `<br>${N(t.term)}학기` : ''}</td>`}<td>${escH(r.ko)}</td><td class="c">${escH(r.credit)}</td><td class="c">${escH(r.score)}</td><td class="c">${escH(r.grade)}</td></tr>`)));
      h += tbl([['학년 · 학기', '15%'], ['과목', ''], ['단위수', '12%'], ['원점수', '13%'], ['성취도', '13%']], rows, 'rq-gr'); return; }
    if(p.kind === 'seteuk'){ h += tbl([['학년', '11%'], ['세부능력 및 특기사항', '']], p.rows.map(r => `<tr><td class="c">${gradeKo(r)}</td><td>${r.items.map(it => `<p class="rq-p"><b>${escH(it.sub)}</b>: ${itemText(it)}</p>`).join('')}</td></tr>`)); return; }
    h += tbl([['학년', '11%'], ['내용', '']], p.rows.map(r => `<tr><td class="c">${gradeKo(r)}</td><td>${r.items.map(itemText).join('<br>')}</td></tr>`));
  });
  const d = doc.printedAt ? new Date(doc.printedAt) : null;
  if(doc.no){ const dk = dateKo(doc.date); h += `<div class="rq-cert"><p>위 사실을 증명합니다.</p>${dk ? `<p class="rq-cd">${escH(dk)}</p>` : ''}<p class="rq-cs">${escH(doc.school)}장 <span class="rq-seal">(직인)</span></p></div>`; }
  h += `<div class="rq-foot">${doc.no ? `발급번호 ${escH(doc.no)} · ` : ''}${doc.cls.map(c => `${N(c.year)}학년도 ${c.src === 'snap' ? `마감본 ${N(c.ver)}판` : '마감 전'}`).join(' · ')}${d ? ` · ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 출력` : ''}${doc.printedBy ? ` (${escH(doc.printedBy)})` : ''}</div>`;
  return `<div class="rq-paper${doc.draft ? ' draft' : ''}"><table class="rq-frame"><thead><tr><td><div class="rq-m">${doc.draft ? '<span class="rq-dr">마감 전 — 검토용</span>' : ''}</div></td></tr></thead><tbody><tr><td>${h}</td></tr></tbody><tfoot><tr><td><div class="rq-m"></div></td></tr></tfoot></table>${doc.draft ? '<div class="rq-wm" aria-hidden="true">마감 전 — 검토용</div>' : ''}</div>`;
}

/* 꾸밈 이름은 rq-* — 성적 증명 종이(rec-paper.js)의 rp-* 와 겹치면 한 화면에서 서로의 종이를 망가뜨린다 */
/* ═══ 화면 ═══ */
let X = null, G = null, BUSY = false;
let TDOC = null, RULES = null, GRWHY = '', INC = { photo: true, grade: true }, LAST = null;      // LAST = 방금 발급한 것 (인쇄 창을 놓쳤을 때 다시 인쇄)      // 사진(가장 늦은 해의 것) · 굳혀 둔 성적 · 넣을지
let GRADE = 0, SID = '', YEARS = null, SKIP = [], OFF = new Set(), RRN = 'mask', LOADTOK = 0, FULL = null, HAS = 'none', PEND = false;      // HAS = 저장된 번호가 있는지 · FULL = «전체»를 고른 동안만 기억하는 번호 · PEND = 기록을 남기는 중
export function init(x, g){ X = x; G = g; }
export const busy = () => BUSY;
const clearBox = () => { try{ const b = document.getElementById('rc-print'); if(b && b.querySelector('.rq-paper')) b.innerHTML = ''; }catch(e){} };      // 인쇄 자리에 종이(번호)가 남아 있지 않게
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const forget = () => { FULL = null; RRN = RRN === 'full' ? 'mask' : RRN; PEND = false; clearBox(); };
export function reset(){ SID = ''; YEARS = null; SKIP = []; OFF = new Set(); LOADTOK++; GRADE = 0; HAS = 'none'; forget(); RRN = 'mask'; }
/* 출력 탭을 떠날 때 — 전체 번호를 잊고 «가려서»로 (돌아와서 기록 없이 다시 보이지 않게) */
export function leave(){ forget(); }
export async function refreshFull(){ if(!SID) return; const sid = SID; forget(); const v = await S.has(sid); if(sid !== SID) return; HAS = v.state; G.redraw(); }
try{ window.addEventListener('afterprint', clearBox); }catch(e){}
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
const staffName = u => { const s = X.STAFF().get(u); return s ? s.name : ''; };
const stuOf = sid => (X.STUS() || []).find(s => s.id === sid) || null;

/* 그 학생의 여러 학년도 — 고른 학년도는 이미 읽은 것, 다른 해는 설정 → 학생 문서 → 한 벌(마감) 또는 지금 칸 */
async function loadStudent(sid){
  const { fs, db } = X; const y0 = G.year(); const tok = ++LOADTOK; const st = W.ensure(); if(!st.ready) return;
  SID = sid; YEARS = null; SKIP = []; OFF = new Set(); HAS = 'none'; TDOC = null; GRWHY = ''; INC = { photo: true, grade: true }; LAST = null; forget(); G.redraw(); const out = [], skip = [];
  for(let y = y0 - SPAN; y <= y0 + SPAN; y++){
    try{
      let conf = null, book = null;
      if(y === y0){ conf = G.conf(); book = st.books.get(sid) || null; }
      else { const c = await fs.getDoc(fs.doc(db, 'recBookConfig', String(y))); if(!c.exists()) continue; conf = G.norm(c.data(), y);
        const b = await fs.getDoc(fs.doc(db, 'recBookConfig', String(y), 'books', sid)); if(!b.exists()) continue; book = Object.assign({ id: sid }, b.data()); }
      if(!book || !conf) continue; const bref = fs.doc(db, 'recBookConfig', String(y), 'books', sid); let secs = null, src = 'live';
      if(book.closed && Number(book.ver) > 0){ const sn = await fs.getDoc(fs.doc(fs.collection(bref, 'snaps'), String(Number(book.ver)))); if(sn.exists() && Array.isArray(sn.data().secs)){ secs = sn.data().secs; src = 'snap'; } }
      if(!secs){ const S = []; (await fs.getDocs(fs.collection(bref, 'secs'))).forEach(d => S.push(Object.assign({}, d.data(), { id: d.id }))); secs = K.snapOf(S, conf).secs; }
      let photo = ''; if(!(conf.trash || {}).photo){ try{ const ph = await fs.getDoc(fs.doc(fs.collection(bref, 'photo'), 'main')); if(ph.exists() && ph.data().data) photo = String(ph.data().data); }catch(e){} }      // 사진은 학년도마다 — 종이에는 고른 학년도 가운데 가장 늦은 해의 것
      out.push({ noGrade: !!(conf.trash || {}).grade, photo, closedAt: !!book.closed, year: y, gradeNo: book.gradeNo, secName: book.secName || '', hrName: staffName(((conf.roles || {}).homeroom || {})[book.secId] || ''), src, ver: Number(book.ver) || 0, secs });
    }catch(e){ if(denied(e)) skip.push(y); else if(y === y0){ X.toast('불러오지 못했어요 — ' + ((e && e.message) || e), 'err'); } else skip.push(y); }
    if(tok !== LOADTOK || y0 !== G.year()) return;
  }
  // 교과 성적 — «성적 증명»에 굳혀 둔 것 (볼 수 없으면 빼고 알려 줌) · 환산 기준은 학생을 고를 때마다 새로 읽음
  let tdoc = null, gwhy = '';
  try{ const rc = await fs.getDoc(fs.doc(db, 'recConfig', 'rules')); RULES = rc.exists() ? (rc.data().rules || {}) : {}; const td = await fs.getDoc(fs.doc(db, 'recTranscripts', sid)); if(td.exists()) tdoc = td.data(); else gwhy = '굳혀 둔 성적 없음'; }catch(e){ gwhy = denied(e) ? '내가 볼 수 없어요 (올해 · 지난해 최종 담당만)' : '불러오지 못했어요'; }
  if(tok !== LOADTOK || y0 !== G.year()) return; TDOC = tdoc; GRWHY = gwhy;
  const sec = await S.has(sid); if(tok !== LOADTOK || y0 !== G.year()) return;      // 있는지만 본다 — 암호는 «전체»를 고르고 기록을 남긴 뒤에만 푼다
  HAS = sec.state; YEARS = out; SKIP = skip; G.redraw();
}
const picked = () => (YEARS || []).filter(y => !OFF.has(y.year));
const gradesNow = P => { const last = P.slice().sort((a, b) => b.year - a.year)[0]; if(!TDOC || !INC.grade || (last && last.noGrade)) return []; return gradeRows(TDOC, RULES, X.TERMS(), P.map(y => y.year)); };
const photoOf = P => ((P || []).slice().sort((a, b) => b.year - a.year).find(y => y.photo) || {}).photo || '';
const extra = P => ({ grades: gradesNow(P), photo: INC.photo ? photoOf(P) : '' });
const docNow = (at) => { const P = picked(); return buildDoc(stuOf(SID) || { name: ((W.ensure().books || new Map()).get(SID) || {}).name || '' }, P, Object.assign({ rrn: RRN, rrnFull: FULL || '', printedBy: at ? X.CU().name : '', printedAt: at || 0 }, extra(P))); };

export function html(hs){
  const { esc } = X; const { ic, dw } = G; const st = W.ensure();
  if(!st.ready) return `<div class="rb-card"><div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div>`;
  if(st.denied) return `<div class="rb-card"><div class="rb-empty">${ic('lock')}<b>학생 자료를 읽을 수 없어요</b>보안 규칙을 확인해 주세요</div></div>`;
  const stu = new Map((X.STUS() || []).map(s => [s.id, s]));
  const byG = K.GRADES.map(g => ({ g, ids: K.gradeIds(hs, st.books, g).filter(id => st.books.has(id)) })); const have = byG.filter(x => x.ids.length);
  if(!GRADE || !byG.find(x => x.g === GRADE && x.ids.length)) GRADE = have.length ? have[0].g : 0;
  if(SID && !st.books.has(SID)){ SID = ''; YEARS = null; HAS = 'none'; forget(); }
  let h = `<div class="rb-card"><div class="rb-h">${ic('person_search')} 학생 고르기 <small>가져온 학생만 나와요</small><span class="sp"></span>${byG.map(x => `<button class="btn sm ${GRADE === x.g ? 'g' : ''}" data-rpgrade="${x.g}" ${x.ids.length && !BUSY ? '' : 'disabled'}>${x.g}학년 ${x.ids.length}</button>`).join('')}</div>
    ${GRADE ? `<div class="rq-stus">${byG.find(x => x.g === GRADE).ids.map(id => { const b = st.books.get(id);
      return `<button class="rq-stu ${SID === id ? 'on' : ''}" data-rpstu="${esc(id)}" ${BUSY ? 'disabled' : ''}><b>${esc((stu.get(id) || {}).name || b.name || '')}</b><span class="rb-ch ${b.closed ? 'gr' : 'gy'} auto">${b.closed ? `마감됨${b.ver ? ` · ${Number(b.ver)}판` : ''}` : '마감 전'}</span></button>`; }).join('')}</div>` : `<div class="rb-empty">${ic('inbox')}아직 가져온 학생이 없어요 — «학생 · 작성»에서 먼저 가져와 주세요</div>`}</div>`;
  if(!SID) return h + dw('pinfo', 'info', '설명', '4가지', infoHTML());
  if(YEARS == null) return h + `<div class="rb-card"><div class="rb-empty">${ic('hourglass_top')}이 학생의 학년도를 모으는 중…</div></div>`;
  const P = picked(); const s0 = stuOf(SID) || {}; const miss = [!s0.birth ? '생년월일' : '', !genKo(s0.gender) ? '성별' : '', !(s0.address || s0.addr) ? '주소' : ''].filter(Boolean);
  const draft = P.some(y => y.src !== 'snap'); const PH = photoOf(P); const GI = {}; const GN = TDOC ? gradeRows(TDOC, RULES, X.TERMS(), P.map(y => y.year), GI).reduce((a, g) => a + g.rows.length, 0) : 0;
  h += `<div class="rb-card"><div class="rb-h">${ic('tune')} 출력 옵션 <span class="sp"></span><span class="rb-ch ${draft ? 'gold' : 'gr'} auto">${P.length ? (draft ? '검토용 (마감 전 포함)' : '마감본') : '학년도 없음'}</span></div>
    <div class="rq-opts"><div class="rq-opt"><b>함께 넣을 학년도</b><div>${YEARS.map(y => `<label class="rq-ck"><input type="checkbox" data-rpyear="${y.year}" ${OFF.has(y.year) ? '' : 'checked'} ${BUSY ? 'disabled' : ''}> ${y.year}학년도 · ${Number(y.gradeNo) || ''}학년 <i class="rb-ch ${y.src === 'snap' ? 'gr' : 'gy'} auto">${y.src === 'snap' ? `마감본 ${y.ver}판` : '마감 전'}</i></label>`).join('')}</div></div>
      <div class="rq-opt"><b>주민등록번호 자리</b><div><label class="rq-ck"><input type="radio" name="rprrn" data-rprrn="mask" ${RRN === 'mask' ? 'checked' : ''} ${BUSY || PEND ? 'disabled' : ''}> 가려서 (${esc(maskRrn(s0.birth, s0.gender) || '생년월일 없음')})</label><label class="rq-ck"><input type="radio" name="rprrn" data-rprrn="birth" ${RRN === 'birth' ? 'checked' : ''} ${BUSY || PEND ? 'disabled' : ''}> 생년월일만</label><label class="rq-ck"><input type="radio" name="rprrn" data-rprrn="full" ${RRN === 'full' ? 'checked' : ''} ${HAS === 'stored' && !BUSY && !PEND ? '' : 'disabled'}> 전체 <i class="rb-ch ${HAS === 'stored' ? 'gold' : 'gy'} auto">${HAS === 'stored' ? '저장됨 · 고르면 기록이 남아요' : HAS === 'denied' ? '내가 읽을 수 없어요' : '저장된 번호 없음'}</i></label>${S.btnHTML(SID)}</div></div>
      <div class="rq-opt"><b>넣을 것</b><div><label class="rq-ck"><input type="checkbox" data-rpinc="photo" ${INC.photo && PH ? 'checked' : ''} ${PH && !BUSY ? '' : 'disabled'}> 사진 <i class="rb-ch ${PH ? 'gr' : 'gy'} auto">${PH ? '있음' : '사진 없음'}</i></label>
        <label class="rq-ck"><input type="checkbox" data-rpinc="grade" ${INC.grade && GN ? 'checked' : ''} ${GN && !BUSY ? '' : 'disabled'}> 교과 성적 표 <i class="rb-ch ${GN ? 'gr' : 'gy'} auto">${TDOC ? (GN ? `${GN}과목` : '확정한 성적 없음') : esc(GRWHY || '없음')}</i>${GI.skipped ? `<i class="rb-ch gold auto">확정 전 ${GI.skipped}학기 빠짐</i>` : ''}</label></div></div></div>
    ${SKIP.length || miss.length ? `<div class="rq-notes">${SKIP.length ? `<span class="rb-ch gold auto">${SKIP.join(' · ')}학년도는 없거나 내가 볼 수 없어 빠졌어요</span>` : ''}${miss.length ? `<span class="rb-ch red auto">학생관리에 ${miss.join(' · ')}이(가) 비어 있어요</span>` : ''}</div>` : ''}
    <div class="rw-row"><span class="rb-ch gy auto">A4 · 여백 없음으로 인쇄</span><span class="sp"></span>${draft || !P.length ? `<button class="btn g" data-rpprint ${P.length && !BUSY && !PEND ? '' : 'disabled'}>${ic('print')} 검토용 인쇄</button>` : `<button class="btn" data-rpprint ${!BUSY && !PEND ? '' : 'disabled'}>${ic('print')} 번호 없이 인쇄</button><button class="btn g" data-rpissue ${!BUSY && !PEND ? '' : 'disabled'}>${ic('verified')} 발급하고 인쇄</button>`}</div>
    ${LAST && LAST.sid === SID ? `<div class="rq-notes"><span class="rb-ch gr auto">방금 발급 — ${esc(LAST.no)}</span><button class="btn sm" data-rpagain ${BUSY ? 'disabled' : ''}>${ic('print')} 이 발급본 다시 인쇄</button></div>` : ''}</div>`;
  h += `<div class="rb-card rq-pvc"><div class="rb-h">${ic('preview')} 미리보기 <small>${esc(s0.name || '')}</small></div>${P.length ? `<div class="rq-pv" id="rq-pv">${paperHTML(docNow(0))}</div>` : `<div class="rb-empty">${ic('event_busy')}넣을 학년도를 하나 이상 골라 주세요</div>`}</div>`;
  return h + dw('pinfo', 'info', '설명', '4가지', infoHTML());
}
const infoHTML = () => `<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="rb-ch gr auto">마감된 학년도는 굳혀 둔 판 그대로</span><span class="rb-ch gold auto">마감 전이면 «검토용» 물결 글자</span><span class="rb-ch gy auto">주민등록번호 자리는 가린 모양이 기본</span><span class="rb-ch gy auto">출력할 때마다 기록이 남아요</span><span class="rb-ch gr auto">모두 마감본이면 발급번호를 매겨 발급</span></div>`;
/* 미리보기 종이를 상자 너비에 맞춤 (종이는 늘 210mm로 그리고 보이는 크기만 줄임) */
export function afterDraw(){ const pv = document.getElementById('rq-pv'); if(!pv) return; const p = pv.querySelector('.rq-paper'); if(!p) return;
  // v295 zoom → transform (아이패드 · 아이폰 사파리는 zoom 에서 글자가 줄지 않아 종이 모양이 틀어짐)
  try{ const S = p.style; S.transform = S.transformOrigin = S.margin = ''; const w = pv.clientWidth - 2, pw = p.offsetWidth; if(!(pw > w && w > 0)) return; const z = Math.max(0.3, w / pw), h = p.offsetHeight;
    S.transformOrigin = '0 0'; S.transform = `scale(${z.toFixed(4)})`; S.margin = `0 ${Math.floor(pw * (z - 1))}px ${Math.floor(h * (z - 1))}px 0`; }catch(e){} }
/* 종이를 인쇄 자리에 넣고 인쇄 창을 연다 — 인쇄 창이 닫히면(afterprint) 지우고, 그 신호가 없는 기기는 2분 뒤에 지움 */
/* 발급 대장의 «다시 인쇄» — 사진은 옆 문서에서 (볼 수 없으면 사진 없이) */
export async function printIssued(issue, no){
  let doc = issue; try{ if(issue && issue.hasPhoto && no && X){ const ph = await X.fs.getDoc(X.fs.doc(X.db, 'recIssues', String(no), 'photo', 'main')); if(ph.exists() && ph.data().data) doc = Object.assign({}, issue, { photo: String(ph.data().data) }); } }catch(e){}
  return printDoc(doc);
}
export async function printDoc(doc){
  const box = document.getElementById('rc-print'); if(!box) return false;
  try{ box.innerHTML = `<style>${PAPER_CSS}</style>` + paperHTML(doc); }catch(e){ box.innerHTML = ''; if(X && X.toast) X.toast('이 발급본을 그리지 못했어요', 'err'); return false; }
  try{ if(document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); }catch(e){}
  try{ const im = box.querySelector('img'); if(im && im.decode) await Promise.race([im.decode(), new Promise(r => setTimeout(r, 1500))]); }catch(e){}
  setTimeout(() => { try{ window.print(); }catch(e){} setTimeout(clearBox, 120000); }, 250); return true;
}
async function doPrint(issue){
  const { toast, fs, db } = X; if(BUSY || PEND) return; const P = picked(); if(!P.length) return; if(!document.getElementById('rc-print')){ toast('인쇄 자리를 찾지 못했어요', 'err'); return; }
  // 누르는 순간의 학생 · 학년도 · 번호 자리 · 넣을 것을 붙잡아 둔다 — 기다리는 사이 화면이 바뀌어도 기록과 종이가 어긋나지 않게
  const sid = SID, y0 = G.year(), mode = RRN, fullNo = mode === 'full' ? FULL : null, full = !!fullNo; const s0 = stuOf(sid) || { name: ((W.ensure().books || new Map()).get(sid) || {}).name || '' };
  const name = s0.name || ''; const draft = P.some(y => y.src !== 'snap'); const ex = extra(P); const period = `${P.map(y => y.year).join(' · ')}학년도`;
  if(issue && draft) return;
  if(issue && !(await X.ask('발급하고 인쇄', `<b>${X.esc(name)}</b> · ${X.esc(period)}<br>발급번호가 매겨지고 «발급 대장»에 남아요. 발급한 내용은 나중에 바뀌지 않아요.<br>발급 대장에는 주민등록번호를 가린 모양으로 남겨요.`, '발급'))) return;
  if(G.year() !== y0 || sid !== SID || BUSY) return;
  BUSY = true; G.redraw();
  try{
    // 먼저 기록 — 기록을 남기지 못하면 출력하지 않는다 (누가 뽑았는지 모르는 출력이 없게)
    const text = `${issue ? '발급 요청' : '출력'} — ${name} · ${period} · ${draft ? '검토용' : '마감본'}${full ? ' · 주민등록번호 전체' : ''}`;
    if(!(await G.save(cur => ({ close: cur.close }), text, 'print', true)) && !(await G.save(cur => ({ close: cur.close }), text, 'print', true))){ toast('출력 기록을 남기지 못해 출력하지 않았어요 — 다시 눌러 주세요', 'err'); return; }
    if(G.year() !== y0 || sid !== SID) return;
    if(full && !(await S.log(sid, 'print', period))){ toast('주민등록번호 출력 기록을 남기지 못해 출력하지 않았어요', 'err'); return; }
    if(G.year() !== y0 || sid !== SID) return;
    const base = { printedBy: X.CU().name, printedAt: Date.now() }; let no = '', date = '';
    if(issue){
      // 마감 상태를 서버에서 다시 확인 — 그 사이 다시 열렸거나 새 판으로 마감되었으면 발급하지 않음
      for(const yy of P){ try{ const bs = await fs.getDoc(fs.doc(db, 'recBookConfig', String(yy.year), 'books', sid)); const bd = bs.exists() ? bs.data() : {}; if(!(bd.closed === true && Number(bd.ver) === Number(yy.ver))){ toast(`${yy.year}학년도의 마감 상태가 바뀌었어요 — 학생을 다시 골라 주세요`, 'err'); return; } }catch(e){ toast('마감 상태를 확인하지 못해 발급하지 않았어요', 'err'); return; } }
      if(G.year() !== y0 || sid !== SID) return;
      // 발급번호 — 성적 증명서와 같은 대장 · 같은 세는 칸 (번호가 겹치지 않음) · 대장에는 가린 번호만
      date = today(); const yy = new Date().getUTCFullYear(); const cref = fs.doc(db, 'recConfig', 'counter');
      const mk = n => buildDoc(s0, P, Object.assign({}, base, ex, { photo: '', rrn: mode === 'birth' ? 'birth' : 'mask', rrnFull: '', no: n, date }));      // 대장의 발급본 — 사진은 옆 문서에 따로 (대장을 열 때 무겁지 않게) · 주민등록번호는 가린 모양
      if(new Blob([JSON.stringify(mk('0000-000'))]).size > 900000){ toast('글이 너무 길어 발급 대장에 담을 수 없어요 — 학년도를 나눠 발급해 주세요', 'err'); return; }
      try{ no = await fs.runTransaction(db, async tx => {
        const c = await tx.get(cref); const cur = c.exists() ? c.data() : null; const n = (cur && Number(cur.y) === yy) ? (Number(cur.n) || 0) + 1 : 1;
        const num = `${yy}-${String(n).padStart(2, '0')}`; const iref = fs.doc(db, 'recIssues', num);
        if((await tx.get(iref)).exists()) throw new Error('같은 번호의 발급본이 이미 있어요 — 잠시 뒤 다시 해 주세요');
        tx.set(cref, { y: yy, n, at: fs.serverTimestamp(), by: X.CU().uid });
        tx.set(iref, { no: num, kind: 'record', sid, stuName: str(name, 60), period: str(period, 60), style: 'B', date, issue: Object.assign(mk(num), { hasPhoto: !!ex.photo }), void: false, by: X.CU().uid, byName: str(X.CU().name, 40), at: fs.serverTimestamp() });
        if(ex.photo) tx.set(fs.doc(db, 'recIssues', num, 'photo', 'main'), { data: ex.photo, at: fs.serverTimestamp(), by: X.CU().uid });
        return num; }); }
      catch(e){ toast('발급하지 못했어요 — ' + (denied(e) ? '권한이 없어요 (올해 · 지난해 학년도의 최종 담당만 발급해요 · 🔐 보안 규칙 v76을 게시했는지도 확인해 주세요)' : ((e && e.message) || e)), 'err'); return; }
      if(G.issued) G.issued(); toast(`발급했어요 ✓ ${no}`);
    }
    const paper = buildDoc(s0, P, Object.assign({}, base, ex, { rrn: mode, rrnFull: fullNo || '', no, date }));
    if(issue) LAST = { sid, no, doc: buildDoc(s0, P, Object.assign({}, base, ex, { rrn: mode === 'birth' ? 'birth' : 'mask', rrnFull: '', no, date })) };      // 다시 인쇄용 — 가린 번호로 기억
    await printDoc(paper);
  }finally{ BUSY = false; G.redraw(); }
}
export async function onClick(e){
  const t = e.target.closest('[data-rpgrade],[data-rpstu],[data-rpprint],[data-rpissue],[data-rpagain]'); if(!t || t.disabled) return false; const d = t.dataset;
  if(W.dirty()){ X.toast('저장하지 않은 글이 있어요 — 학생 화면에서 먼저 저장해 주세요', 'err'); return true; }
  if(d.rpgrade){ GRADE = Number(d.rpgrade); SID = ''; YEARS = null; HAS = 'none'; TDOC = null; LAST = null; forget(); LOADTOK++; G.redraw(); return true; }
  if(d.rpstu){ loadStudent(d.rpstu); return true; }
  if('rpprint' in d){ doPrint(false); return true; }
  if('rpissue' in d){ doPrint(true); return true; }
  if('rpagain' in d){ if(LAST && LAST.sid === SID && !BUSY) printDoc(LAST.doc); return true; }
  return true;
}
export function onChange(e){
  const t = e.target; if(!t || !t.matches) return false;
  if(t.matches('[data-rpyear]')){ const y = Number(t.dataset.rpyear); if(t.checked) OFF.delete(y); else OFF.add(y); G.redraw(); return true; }
  if(t.matches('[data-rpinc]')){ const k = t.dataset.rpinc; if(k === 'photo' || k === 'grade') INC[k] = !!t.checked; G.redraw(); return true; }
  if(t.matches('[data-rprrn]')){ const v = t.dataset.rprrn; if(BUSY || PEND){ G.redraw(); return true; }
    if(v === 'full'){ if(HAS !== 'stored'){ G.redraw(); return true; } const sid = SID; PEND = true; G.redraw();      // 전체 번호가 화면에 나오기 전에 먼저 기록 → 그 뒤에 암호를 푼다
      S.reveal(sid, 'view', '출력 미리보기').then(r => { if(sid !== SID){ return; } PEND = false; if(r.rrn){ FULL = r.rrn; RRN = 'full'; } else { FULL = null; RRN = 'mask'; X.toast(S.revealKo(r) || '전체 번호를 보여 주지 못했어요', 'err'); } G.redraw(); }); return true; }
    FULL = null;
    RRN = v === 'birth' ? 'birth' : 'mask'; G.redraw(); return true; }
  return false;
}
/* 종이 — 화면 미리보기와 인쇄가 같은 꾸밈을 쓴다 (늘 흰 종이 · 검은 글자) */
export const PAPER_CSS = `
.rq-paper{position:relative;width:210mm;background:#fff;color:#111;font-family:'IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:10pt;line-height:1.55;overflow:hidden}
.rq-frame{width:100%;border-collapse:collapse}.rq-frame>thead>tr>td,.rq-frame>tfoot>tr>td,.rq-frame>tbody>tr>td{padding:0 14mm;border:0}.rq-m{height:13mm;display:flex;align-items:flex-end;justify-content:flex-end}.rq-dr{font-size:9pt;font-weight:800;color:#A01E1E;padding-bottom:2mm}
.rq-top{position:relative}.rq-top.ph{min-height:43mm}.rq-photo{position:absolute;right:0;top:0;width:30mm;height:40mm;object-fit:cover;border:.3mm solid #222;display:block}.rq-no{position:absolute;left:0;top:0;font-size:9.5pt;color:#222}
.rq-top.ph .rq-title{padding-top:9mm}
.rq-cert{margin-top:10mm;text-align:center;break-inside:avoid;page-break-inside:avoid}.rq-cert p{margin:0 0 4mm;font-size:11pt}.rq-cert .rq-cd{margin-top:6mm}.rq-cert .rq-cs{font-size:15pt;font-weight:800;letter-spacing:.1em;margin-top:6mm}.rq-seal{font-size:10pt;font-weight:400;color:#666;letter-spacing:0;margin-left:3mm}
.rq-title{text-align:center;margin:0 0 5mm}.rq-title small{display:block;font-size:10pt;color:#333;letter-spacing:.08em}.rq-title h1{font-size:19pt;font-weight:800;letter-spacing:.12em;margin:1mm 0 0;color:#111}
.rq-h{font-size:11.5pt;font-weight:800;margin:5.5mm 0 1.8mm;color:#111;break-after:avoid;page-break-after:avoid}
.rq-t{width:100%;border-collapse:collapse;table-layout:fixed}.rq-t th,.rq-t td{border:.3mm solid #222;padding:1.5mm 2.2mm;vertical-align:top;text-align:left;word-break:break-word;overflow-wrap:anywhere}
.rq-t th{background:#EEF2EF;font-weight:800;text-align:center;font-size:9.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}.rq-t td.c{text-align:center}.rq-t tr{break-inside:auto}
.rq-t thead{display:table-header-group}.rq-none{text-align:center;color:#555}.rq-num{font-variant-numeric:tabular-nums;letter-spacing:.04em}
.rq-id th{vertical-align:middle}.rq-p{margin:0 0 1.6mm}.rq-p:last-child{margin-bottom:0}
.rq-t td{font-family:'MaruBuri','Noto Serif KR','IBM Plex Sans KR','Malgun Gothic',serif}.rq-t td.c,.rq-id td,.rq-t.rq-gr td{font-family:inherit}
.rq-foot{margin-top:6mm;font-size:8.5pt;color:#444;text-align:right}
.rq-wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:44pt;font-weight:800;color:rgba(160,30,30,.13);transform:rotate(-28deg);pointer-events:none;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media print{.rq-paper{width:auto;overflow:visible}.rq-wm{position:fixed}}
`;
export const CSS = PAPER_CSS + `
.rq-stus{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.rq-stu{display:flex;flex-direction:column;gap:6px;align-items:flex-start;justify-content:center;min-height:64px;padding:8px 12px;border:1px solid var(--ivd);border-radius:10px;background:var(--wh);font-family:inherit;text-align:left;cursor:pointer;min-width:0;color:var(--tx)}
.rq-stu b{font-size:13.5px;font-weight:800;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rq-stu.on{border-color:var(--gm);background:var(--gp);box-shadow:inset 0 0 0 1px var(--gm)}.rq-stu:disabled{opacity:.6;cursor:default}
.rq-opts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.rq-opt{border:1px solid var(--ivd);border-radius:10px;padding:10px 12px;min-width:0}.rq-opt>b{display:block;font-size:12.5px;color:var(--ts);margin-bottom:6px}
.rq-opt>div{display:flex;flex-direction:column;gap:4px}.rq-ck{display:flex;align-items:center;gap:6px;min-height:34px;font-size:13px;font-weight:700;color:var(--tx);cursor:pointer;flex-wrap:wrap}.rq-ck i{font-style:normal}
.rq-notes{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.rq-pvc{background:var(--ivd)}.rq-pv{overflow:auto;max-height:80vh;border-radius:8px}.rq-pv .rq-paper{margin:0 auto;box-shadow:0 2px 10px rgba(0,0,0,.18)}
@media (max-width:1100px){.rq-opts{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.rq-opts{grid-template-columns:1fr}.rq-stu{min-height:60px}}
`;
