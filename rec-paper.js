/* ═══ 생활기록부 · 성적 증명 — 영문 성적 증명서 종이 (화면 없음 · 순수 함수만) ═══
   · 저장된 과목 줄 → 계산 → «발급본»(한 번 만들면 그대로 보관하는 값 묶음) → 종이 HTML
   · 양식: B 초록 띠(기본) · A 배경 없는 고전 · M 심플(A와 B를 섞은 것) — 현우님 결정 12/15
   · 한 학년도를 한 장에 · 여러 해를 고르면 해마다 한 장씩 */
import { courseScore, gradeOf, termSummary, cumulative, fix, round } from './rec-calc.js?v=274';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isN = v => v !== '' && v != null && isFinite(Number(v));
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const STYLES = [['B', 'B · 초록 띠 (기본)'], ['A', 'A · 배경 없는 고전'], ['M', '심플']];
/* 2026-12-15 → December 15, 2026 (틀린 날짜는 빈칸 — 손으로 적은 오타가 종이에 나가지 않게) */
export function enDate(s){ const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if(!m) return ''; const d = new Date(+m[1], +m[2] - 1, +m[3]); return (d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]) ? `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : ''; }

/* 과목 줄의 마지막 점수 — 손으로 넣은 점수(man)가 있으면 그것, 없으면 5단계 · 시험을 비율대로 */
export function rowScore(r, rules){
  if(!r || r.pass || r.skip) return null;
  if(isN(r.man)) return round(Number(r.man), 1);
  return courseScore(r.lv, r.ex, r.mix || (rules || {}).mix);
}
/* 한 학기 계산 — { lines, sum, bad:[{ id, ko, why }] } · bad 가 있으면 발급할 수 없다 */
export function termCalc(rows, rules){
  const lines = [], calc = [], bad = [];
  (rows || []).forEach(r => {
    if(!r || r.skip) return;
    const sc = rowScore(r, rules); const credit = isN(r.credit) ? Number(r.credit) : null;
    if(!String(r.en || '').trim()) bad.push({ id: r.id, ko: r.ko, why: 'en' });
    if(credit == null || credit <= 0) bad.push({ id: r.id, ko: r.ko, why: 'credit' });
    if(!r.pass && sc == null) bad.push({ id: r.id, ko: r.ko, why: 'score' });
    if(!r.pass && sc != null && (sc < 0 || sc > 100)) bad.push({ id: r.id, ko: r.ko, why: 'range' });
    if(r.st === 'wip' && !isN(r.man) && !(r.pass && r.passSet)) bad.push({ id: r.id, ko: r.ko, why: 'wip' });      // 승인 전 칸 — 빼거나 · 점수를 직접 넣거나 · Pass 를 눌러 정해야 한다
    const g = (!r.pass && sc != null) ? gradeOf(sc, rules) : null;
    lines.push({ en: String(r.en || '').trim(), ko: r.ko, pass: !!r.pass, score: sc, grade: r.pass ? 'Pass' : (g ? g.g : ''), pct: (!r.pass && sc != null) ? fix(sc, 1) + '%' : '', credit });
    calc.push({ pass: !!r.pass, score: sc, credit });
  });
  return { lines, calc, sum: termSummary(calc, rules), bad };
}
export const BAD_KO = { en: '영문 이름 없음 («환산 기준 · 과목»에서 정하거나 그 줄의 «이 학생만 › 고치기»)', credit: 'Credit 없음 («환산 기준 · 과목»의 학기별 Credit 이나 «이 학생만 › 고치기»)', score: '점수 없음', range: '점수가 0~100 밖', wip: '나학평 승인 전 (승인 뒤 다시 가져오거나 · 빼기 · 점수 직접 넣기 · Pass 누르기)' };

/* 발급본 만들기 — terms = [{ id, year, term, label, gradeNo, rows }] (고른 학기)
   돌려주는 것은 그대로 저장하고 그대로 다시 찍는다 (그 뒤 나학평 · 기준이 바뀌어도 발급본은 변하지 않는다) */
export function buildIssue(o){
  const rules = o.rules; const T = (o.terms || []).slice().sort((a, b) => (a.year - b.year) || ((a.term || 0) - (b.term || 0)) || String(a.id).localeCompare(String(b.id)));
  const years = []; const allCalc = []; const bad = [];
  T.forEach(t => {
    const c = termCalc(t.rows, rules); allCalc.push(c.calc); c.bad.forEach(b => bad.push(Object.assign({ term: t.label || t.id }, b)));
    let y = years.find(x => x.year === t.year); if(!y){ y = { year: t.year, gradeNo: 0, terms: [] }; years.push(y); }
    if(Number(t.gradeNo) > y.gradeNo) y.gradeNo = Number(t.gradeNo);
    const tn = Number(t.term); const lab = (Number.isInteger(tn) && tn >= 1 && tn <= 4 && !y.terms.some(z => z.n === tn)) ? tn : 0;      // 학기 번호 그대로 (2학기만 골라도 Semester 2)
    y.terms.push({ id: t.id, n: lab, label: lab ? 'Semester ' + lab : 'Term ' + (y.terms.length + 1), ko: t.label || '', lines: c.lines.map(l => ({ en: l.en, pass: l.pass, grade: l.grade, pct: l.pct, credit: l.credit })),
      avg: c.sum.avg == null ? '' : fix(c.sum.avg, 1) + '%', gpa: c.sum.gpa == null ? '' : fix(c.sum.gpa, 2), earned: c.sum.earned });
  });
  const cum = cumulative(allCalc, rules);
  const gs = years.map(y => y.gradeNo).filter(Boolean), ys = years.map(y => y.year);
  const period = !years.length ? '' : years.length === 1 ? `Academic Year ${ys[0]}` : `${gs.length ? `Grades ${Math.min(...gs)}–${Math.max(...gs)} ` : ''}(${Math.min(...ys)}–${Math.max(...ys)})`;
  const s = o.student || {}; const sc = o.school || {};
  return { bad, issue: { v: 1, kind: 'transcript', no: String(o.no || ''), date: String(o.date || ''), style: ['A', 'B', 'M'].includes(o.style) ? o.style : 'B',
    student: { name: String(s.en || '').trim().toUpperCase(), ko: String(s.name || ''), birth: String(s.birth || ''), entrance: String(s.entrance || ''), grade: Number(s.gradeNo) || (gs.length ? Math.max(...gs) : 0) },
    period, years, cum: { gpa: cum.gpa == null ? '' : fix(cum.gpa, 2), avg: cum.avg == null ? '' : fix(cum.avg, 1) + '%', earned: cum.earned },
    scale: (rules.scale || []).map(x => ({ g: x.g, min: Number(x.min), p: Number(x.p) })),
    school: { en: String(sc.en || 'Daniel Amatz School'), addr: String(sc.addr || ''), tel: String(sc.tel || '') }, principal: { name: String((o.principal || {}).name || ''), title: String((o.principal || {}).title || 'Principal') } } };
}

/* 등급 기준 문구 — 발급본에 굳혀 둔 등급표로 */
function scaleText(scale){
  const S = scale || []; const a = S.map((x, i) => `${x.g} ${x.min}–${i ? S[i - 1].min - 1 : 100}`).join(', '); const b = S.map(x => `${x.g} ${Number(x.p).toFixed(1)}`).join(', ');
  return `<div class="rp-scale"><b>Grading Scale</b>&nbsp; ${esc(a)}<br><b>Grade Points</b>&nbsp; ${esc(b)} &nbsp;·&nbsp; One credit = one class hour per week for a semester. Pass courses earn credit and are not included in averages.</div>`;
}
/* 한 해의 표 — 과목은 처음 나온 순서대로 · 학기마다 Grade · Credit 두 칸 */
function yearTable(y){
  // 같은 학기에 영문 이름이 같은 과목이 둘이면 둘 다 찍는다 (이름 + 몇 번째인지로 줄을 맞춤)
  const keyed = y.terms.map(t => { const n = {}; return t.lines.map(l => { n[l.en] = (n[l.en] || 0) + 1; return { k: l.en + '\u0001' + n[l.en], l }; }); });
  const names = []; keyed.forEach(K => K.forEach(x => { if(!names.some(v => v.k === x.k)) names.push({ k: x.k, en: x.l.en }); }));
  const cell = (ti, k) => { const f = keyed[ti].find(x => x.k === k), l = f && f.l; return l ? `<td class="c">${esc(l.grade)}${l.pct ? ` <span class="pc">${esc(l.pct)}</span>` : ''}</td><td class="c">${esc(l.credit == null ? '' : l.credit)}</td>` : '<td class="c">—</td><td class="c">—</td>'; };
  return `<table class="rp-g"><thead><tr><th rowspan="2" class="l">${y.gradeNo ? `Grade ${y.gradeNo} · ` : ''}${esc(y.year)}</th>${y.terms.map(t => `<th colspan="2">${esc(t.label)}</th>`).join('')}</tr>
    <tr class="sub">${y.terms.map(() => '<th>Grade</th><th>Credit</th>').join('')}</tr></thead><tbody>
    ${names.map(v => `<tr class="rp-row"><td>${esc(v.en)}</td>${y.terms.map((t, ti) => cell(ti, v.k)).join('')}</tr>`).join('')}
    <tr class="rp-sr"><td>Numeric Average</td>${y.terms.map(t => `<td class="c">${esc(t.avg)}</td><td class="c">${esc(t.earned)}</td>`).join('')}</tr>
    <tr class="rp-sr"><td>Grade Point Average</td>${y.terms.map(t => `<td class="c">${esc(t.gpa)}</td><td></td>`).join('')}</tr></tbody></table>`;
}
/* 종이 HTML — 발급본 그대로 (계산을 다시 하지 않는다) */
export function paperHTML(x, opt){
  const st0 = (opt && opt.style) || x.style || 'B'; const st = ['A', 'B', 'M'].includes(st0) ? st0 : 'B'; const s = x.student || {}; const many = (x.years || []).length > 1;      // 양식 이름은 정해진 셋만 (저장된 값을 그대로 믿지 않는다)
  const info = [['Name', `<b>${esc(s.name)}</b>`], ['Date of Birth', esc(enDate(s.birth))], ['Entrance', esc(enDate(s.entrance))], ['Current Grade', s.grade ? 'Grade ' + esc(s.grade) : ''], ['Period', esc(x.period)], ['Date of Issue', esc(enDate(x.date))]];
  const head = st === 'A' ? `<h4 class="rp-t">OFFICIAL TRANSCRIPT</h4><p class="rp-sn">${esc(x.school.en).toUpperCase()}</p>`
    : `<div class="rp-hd"><div class="rp-crest">DA</div><div><span>${esc(x.school.en)}</span><h4>OFFICIAL TRANSCRIPT</h4></div></div>`;
  const who = st === 'A' ? `<div class="rp-info">${info.map(([k, v]) => `<div>${k} : ${v}</div>`).join('')}</div>` : `<div class="rp-kv">${info.map(([k, v]) => `<div><span class="k">${k}</span><span>${v}</span></div>`).join('')}</div>`;
  const sign = `<p class="rp-cert">This is to certify that the above information is true and correct.</p><div class="rp-sign"><div><div class="ln"></div><b>${esc(x.principal.name)}</b><small>${esc(x.principal.title)}, ${esc(x.school.en)}</small></div></div>`;
  const foot = `<div class="rp-ft"><span><b>${esc(x.school.en).toUpperCase()}</b>${x.school.addr ? '<br>' + esc(x.school.addr) : ''}</span><span>${x.school.tel ? esc(x.school.tel) + '<br>' : ''}${x.no ? 'No. ' + esc(x.no) : ''}</span></div>`;
  return (x.years || []).map((y, i) => `<div class="rp rp-${st}" data-name="${esc(s.name)}"><div class="rp-no" data-no="${x.no ? 'No. ' + esc(x.no) : ''}">${x.no ? 'No. ' + esc(x.no) : ''}${many ? ` &nbsp;(${i + 1}/${x.years.length})` : ''}</div>${head}${who}${yearTable(y)}
    <div class="rp-sm"><div><small>Credits Earned${many ? ' (Total)' : ''}</small><b>${esc(x.cum.earned)}</b></div><div><small>Numeric Average${many ? ' (Total)' : ''}</small><b>${esc(x.cum.avg)}</b></div><div class="big"><small>Cumulative GPA</small><b>${esc(x.cum.gpa)}${x.cum.gpa ? ' / 4.0' : ''}</b></div></div>
    ${scaleText(x.scale)}${sign}${foot}</div>`).join('');
}

/* ═══ 한 장에 맞추기 (v282) — 화면에 그린 뒤에 부른다 (미리보기 · 인쇄 둘 다)
   · 과목이 많아 A4 한 장을 넘으면: ① 줄 간격 · 글자를 세 단계까지 줄여 한 장에 맞추고
   · ② 그래도 넘으면 표를 두 장(이상)으로 나눈다 — 과목 줄만 다음 장으로 넘기고, 합계 · 서명은 마지막 장에
   · 발급본(값)은 건드리지 않는다 — 종이 모양만 바꾼다. 돌려주는 값: 전체 장 수 */
const A4 = 296 / 210;
const over = p => p.scrollHeight > Math.ceil(p.clientWidth * A4) + 2;
const DENS = ['rp-d1', 'rp-d2', 'rp-d3'];
function fitOne(p, depth){
  DENS.forEach(c => p.classList.remove(c));
  for(const c of DENS){ if(!over(p)) return [p]; DENS.forEach(x => p.classList.remove(x)); p.classList.add(c); }
  if(!over(p)) return [p];
  if((depth || 0) >= 8 || (p.classList.contains('rp-cont') && p.querySelectorAll('tr.rp-row').length < 2)) return [p];      // 더 나눌 과목 줄이 없으면 그만둔다 (끝없이 나누지 않게)
  // 나누기 — 넉넉한 간격(d1)으로 되돌리고, 과목 줄을 뒤에서부터 다음 장으로
  const tb = p.querySelector('.rp-g tbody'), tbl = p.querySelector('.rp-g'); if(!tb || !tbl) return [p];
  DENS.forEach(x => p.classList.remove(x)); p.classList.add('rp-d1');
  const q = p.cloneNode(false); q.classList.add('rp-cont');
  const no = p.querySelector('.rp-no'); if(no) q.appendChild(no.cloneNode(true));
  const hd = document.createElement('div'); hd.className = 'rp-chd'; hd.innerHTML = `<b>OFFICIAL TRANSCRIPT</b><span>${esc(p.dataset.name || '')} · continued</span>`; q.appendChild(hd);
  const t2 = tbl.cloneNode(false); const th = tbl.querySelector('thead'); if(th) t2.appendChild(th.cloneNode(true)); const tb2 = document.createElement('tbody'); t2.appendChild(tb2); q.appendChild(t2);
  ['.rp-sm', '.rp-scale', '.rp-cert', '.rp-sign'].forEach(sel => { const e = p.querySelector(sel); if(e) q.appendChild(e); });
  const ft = p.querySelector('.rp-ft'); if(ft) q.appendChild(ft.cloneNode(true));
  const more = document.createElement('div'); more.className = 'rp-more'; more.textContent = 'Continued on next page'; if(ft) p.insertBefore(more, ft); else p.appendChild(more);
  [...tb.querySelectorAll('tr.rp-sr')].forEach(r => tb2.appendChild(r));      // 평균 · GPA 줄은 마지막 장에
  p.after(q);
  const rows = () => tb.querySelectorAll('tr.rp-row');
  const back = () => { const L = rows(); tb2.insertBefore(L[L.length - 1], tb2.firstChild); };
  while(over(p) && rows().length > 1) back();
  while(tb2.querySelectorAll('tr.rp-row').length < 3 && rows().length > 6) back();      // 다음 장에 합계만 덩그러니 남지 않게 — 과목 세 줄은 함께 넘긴다
  return [p].concat(fitOne(q, (depth || 0) + 1));      // 다음 장도 넘치면 같은 방법으로 (줄이기 → 나누기)
}
export function fitPapers(root){
  if(!root) return 0; const first = [...root.querySelectorAll('.rp:not(.rp-cont)')];
  // 이미 나눠 둔 종이면 먼저 한 장으로 되모은다 (글꼴이 늦게 와서 다시 맞출 때 — 줄을 잃지 않게)
  first.forEach(p => { const tb = p.querySelector('.rp-g tbody'), ft = p.querySelector('.rp-ft'); const conts = []; let n = p.nextElementSibling; while(n && n.classList.contains('rp-cont')){ conts.push(n); n = n.nextElementSibling; }
    if(!conts.length || !tb) return;
    conts.forEach(q => q.querySelectorAll('tr.rp-row').forEach(r => tb.appendChild(r))); conts.forEach(q => q.querySelectorAll('tr.rp-sr').forEach(r => tb.appendChild(r)));
    conts.forEach(q => ['.rp-sm', '.rp-scale', '.rp-cert', '.rp-sign'].forEach(sel => { const e = q.querySelector(sel); if(e){ if(ft) p.insertBefore(e, ft); else p.appendChild(e); } }));
    conts.forEach(q => q.remove()); p.querySelectorAll('.rp-more').forEach(e => e.remove()); });
  let all = []; first.forEach(p => { all = all.concat(fitOne(p)); });
  all.forEach((p, i) => { const no = p.querySelector('.rp-no'); if(no) no.innerHTML = esc(no.dataset.no || '') + (all.length > 1 ? ` &nbsp;(${i + 1}/${all.length})` : ''); });      // 한 장이면 쪽 번호를 지운다 (다시 맞춘 뒤 옛 번호가 남지 않게)
  return all.length;
}

/* 종이 모양 — 화면 미리보기 · 인쇄 둘 다 (A4 세로) */
export const PAPER_CSS = `
.rp{background:#fff;color:#1b1b1b;width:210mm;min-height:296mm;margin:0 auto 16px;padding:15mm 16mm 12mm;box-shadow:0 2px 14px rgba(0,0,0,.18);font-family:'Source Serif 4',Georgia,'Times New Roman',serif;font-size:12.5px;line-height:1.45;display:flex;flex-direction:column;gap:14px;position:relative;box-sizing:border-box}
.rp *{box-sizing:border-box}
.rp table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
.rp .c{text-align:center}.rp .l{text-align:left}.rp .pc{color:#666}
.rp-no{position:absolute;top:8mm;right:16mm;font-size:10.5px;color:#555}
.rp-crest{width:54px;height:54px;border-radius:50%;border:2px solid #1f5a3d;color:#1f5a3d;display:flex;align-items:center;justify-content:center;font-family:'Cormorant Garamond','Times New Roman',serif;font-size:22px;font-weight:700;flex:none}
.rp-hd{display:flex;align-items:center;gap:16px}
.rp-hd h4{font-family:'Cormorant Garamond','Times New Roman',serif;font-size:27px;letter-spacing:.08em;margin:0;font-weight:700;line-height:1.1}
.rp-hd span{font-size:10.5px;letter-spacing:.22em;text-transform:uppercase}
.rp-kv{display:grid;grid-template-columns:1fr 1fr;border:1px solid #cfd8d2}
.rp-kv>div{padding:6px 12px;border-bottom:1px solid #e3e9e5;display:flex;gap:10px;min-height:30px;align-items:center}
.rp-kv>div:nth-child(odd){border-right:1px solid #e3e9e5}
.rp-kv .k{color:#5b6b61;width:104px;flex:none;font-size:10px;text-transform:uppercase;letter-spacing:.08em}
.rp-g th{font-weight:600;padding:6px 8px;font-size:11.5px;letter-spacing:.04em}
.rp-g td{padding:5px 8px;border-bottom:1px solid #e1e6e2}
.rp-g td.c,.rp-g th{white-space:nowrap}
.rp-g th.l{width:52%}
.rp-g td:nth-child(2n){border-left:1px solid #cfd8d2}
.rp-sm{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.rp-sm>div{border:1px solid #cfd8d2;padding:8px 12px;text-align:center;min-height:58px}
.rp-sm small{display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.85}
.rp-sm b{font-family:'Cormorant Garamond','Times New Roman',serif;font-size:23px;line-height:1.15}
.rp-scale{border:1px solid #bbb;padding:8px 10px;font-size:10px;color:#333}
.rp-cert{text-align:center;font-size:12.5px;margin:0}
.rp-sign{display:flex;justify-content:space-between;align-items:flex-end;margin-top:6px}
.rp-sign .ln{border-bottom:1px solid #1b1b1b;width:230px;height:40px}
.rp-sign small{display:block;font-size:10.5px;color:#555}
.rp-ft{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;font-size:10px;color:#555;border-top:2px solid #1f5a3d;padding-top:8px}
.rp-ft b{color:#1f5a3d;font-size:11.5px;letter-spacing:.1em}
/* B 초록 띠 */
.rp-B{padding-top:0}
.rp-B .rp-hd{margin:0 -16mm;background:#1f5a3d;color:#fff;padding:24px 16mm 18px}
.rp-B .rp-hd span{color:#d7e6dc}.rp-B .rp-crest{border-color:#d9bf7a;color:#d9bf7a}
.rp-B .rp-no{color:#d7e6dc;top:5mm}
.rp-B .rp-g thead th{background:#1f5a3d;color:#fff}
.rp-B .rp-g thead tr.sub th{background:#e4f0e8;color:#143d2a}
.rp-B .rp-g tr.rp-sr td{background:#f3f7f4;font-weight:600;border-top:1.5px solid #1f5a3d}
.rp-B .rp-sm .big{background:#1f5a3d;color:#fff;border-color:#1f5a3d}
/* M 심플 — 색 배경 없이 초록 겹줄 */
.rp-M .rp-hd{border-bottom:3px double #1f5a3d;padding-bottom:12px}.rp-M .rp-hd span{color:#1f5a3d}
.rp-M .rp-g thead th{color:#143d2a;border-top:1.5px solid #1f5a3d;border-bottom:1px solid #1f5a3d}
.rp-M .rp-g thead tr.sub th{border-top:0}
.rp-M .rp-g tr.rp-sr td{font-weight:600}
.rp-M .rp-sm .big{border:1.5px solid #1f5a3d;color:#143d2a}
/* A 배경 없는 고전 */
.rp-A .rp-t{font-family:'Cormorant Garamond','Times New Roman',serif;font-size:30px;letter-spacing:.14em;text-align:center;margin:14px 0 0;font-weight:700}
.rp-A .rp-sn{text-align:center;letter-spacing:.2em;font-size:11px;margin:-8px 0 0}
.rp-A .rp-info{font-size:13.5px;line-height:1.7}
.rp-A .rp-g th,.rp-A .rp-g td{border:1px solid #444}
.rp-A .rp-g th{background:#f4f4f4}.rp-A .rp-g tr.rp-sr td{font-weight:700}
.rp-A .rp-sm>div{border-color:#444}
/* 한 장에 맞추기 — 촘촘한 정도 세 단계 · 이어지는 장 */
.rp-d1{gap:10px;font-size:12px}.rp-d1 .rp-g td{padding:3.5px 8px}.rp-d1 .rp-g th{padding:4.5px 8px}.rp-d1 .rp-kv>div{min-height:26px;padding:4px 12px}.rp-d1 .rp-sm>div{min-height:50px;padding:6px 12px}.rp-d1 .rp-sign .ln{height:30px}
.rp-d2{gap:8px;font-size:11.2px;padding-bottom:10mm}.rp-d2 .rp-g td{padding:2.5px 8px}.rp-d2 .rp-g th{padding:3.5px 8px;font-size:10.8px}.rp-d2 .rp-kv>div{min-height:23px;padding:3px 12px}.rp-d2 .rp-sm>div{min-height:44px;padding:5px 12px}.rp-d2 .rp-sm b{font-size:20px}.rp-d2 .rp-sign .ln{height:24px}.rp-d2 .rp-scale{padding:6px 10px;font-size:9.5px}.rp-d2.rp-B .rp-hd{padding:16px 16mm 12px}.rp-d2 .rp-hd h4{font-size:24px}.rp-d2 .rp-crest{width:46px;height:46px;font-size:19px}
.rp-d3{gap:6px;font-size:10.4px;padding-bottom:8mm}.rp-d3 .rp-g td{padding:1.6px 8px}.rp-d3 .rp-g th{padding:2.6px 8px;font-size:10px}.rp-d3 .rp-kv>div{min-height:20px;padding:2px 12px}.rp-d3 .rp-sm>div{min-height:38px;padding:4px 12px}.rp-d3 .rp-sm b{font-size:18px}.rp-d3 .rp-sign .ln{height:18px}.rp-d3 .rp-scale{padding:5px 10px;font-size:9px}.rp-d3 .rp-cert{font-size:11px}.rp-d3.rp-B .rp-hd{padding:12px 16mm 9px}.rp-d3 .rp-hd h4{font-size:21px}.rp-d3 .rp-crest{width:40px;height:40px;font-size:17px}.rp-d3 .rp-ft{padding-top:5px;font-size:9px}.rp-d3.rp-A .rp-t{font-size:24px;margin-top:6px}.rp-d3.rp-A .rp-info{font-size:11.5px;line-height:1.45}
.rp-chd{display:flex;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:2px solid #1f5a3d;padding:0 0 8px;margin-top:6mm}
.rp-chd b{font-family:'Cormorant Garamond','Times New Roman',serif;font-size:18px;letter-spacing:.08em}.rp-chd span{font-size:11px;color:#555;text-transform:uppercase;letter-spacing:.06em}
.rp-B.rp-cont{padding-top:15mm}.rp-B.rp-cont .rp-no{color:#555;top:8mm}.rp-cont .rp-chd{margin-top:0}
.rp-more{text-align:right;font-size:10px;color:#555;font-style:italic;margin-top:-6px}
.rp-g tr{break-inside:avoid;page-break-inside:avoid}
@media print{ .rp{box-shadow:none;margin:0;page-break-after:always;break-after:page} .rp:last-child{page-break-after:auto;break-after:auto} }
`;
