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
export const BAD_KO = { en: '영문 이름 없음', credit: 'Credit 없음', score: '점수 없음', range: '점수가 0~100 밖', wip: '나학평 승인 전 (승인 뒤 다시 가져오거나 · 빼기 · 점수 직접 넣기 · Pass 누르기)' };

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
    ${names.map(v => `<tr><td>${esc(v.en)}</td>${y.terms.map((t, ti) => cell(ti, v.k)).join('')}</tr>`).join('')}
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
  return (x.years || []).map((y, i) => `<div class="rp rp-${st}"><div class="rp-no">${x.no ? 'No. ' + esc(x.no) : ''}${many ? ` &nbsp;(${i + 1}/${x.years.length})` : ''}</div>${head}${who}${yearTable(y)}
    <div class="rp-sm"><div><small>Credits Earned${many ? ' (Total)' : ''}</small><b>${esc(x.cum.earned)}</b></div><div><small>Numeric Average${many ? ' (Total)' : ''}</small><b>${esc(x.cum.avg)}</b></div><div class="big"><small>Cumulative GPA</small><b>${esc(x.cum.gpa)}${x.cum.gpa ? ' / 4.0' : ''}</b></div></div>
    ${scaleText(x.scale)}${sign}${foot}</div>`).join('');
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
.rp-g th.l{width:38%}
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
@media print{ .rp{box-shadow:none;margin:0;page-break-after:always;break-after:page} .rp:last-child{page-break-after:auto;break-after:auto} }
`;
