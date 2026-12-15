/* ═══ 생활기록부 · 성적 증명 — 계산 (화면 없음 · 순수 함수만) ═══
   · 현우님이 보내 준 환산 엑셀(Transcripts_data)의 규칙을 그대로 옮긴 것
   · 기준(RULES)은 «환산 기준» 탭에서 고칠 수 있고, 발급할 때 그때의 기준을 함께 굳혀 둔다
   · 나학평 자료는 읽기만 — 이 파일은 아무것도 저장하지 않는다 */

export const DEFAULT_RULES = () => ({
  v: 1,
  lv: { 5: 100, 4: 90, 3: 80, 2: 60, 1: 50 },      // 매우 잘함 · 잘함 · 보통 · 부족 · 노력 요함
  lv3: { 4: 100, 3: 80, 1: 50 },                    // 옛 3단계 표(2015~2018) : 잘함 · 보통 · 노력 요함 — 가장 높은 표시가 «잘함»이라 100 (고칠 수 있음)
  mix: { lv: 50, ex: 50 },                          // 5단계와 시험이 둘 다 있을 때 (엑셀 «5대5») — 과목마다 따로 정할 수 있음
  scale: [                                          // min 이상이면 그 등급 (위에서부터)
    { g: 'A+', min: 97, p: 4.0 }, { g: 'A', min: 94, p: 4.0 }, { g: 'A-', min: 90, p: 3.7 },
    { g: 'B+', min: 87, p: 3.3 }, { g: 'B', min: 84, p: 3.0 }, { g: 'B-', min: 80, p: 2.7 },
    { g: 'C+', min: 77, p: 2.3 }, { g: 'C', min: 74, p: 2.0 }, { g: 'C-', min: 70, p: 1.7 },
    { g: 'D+', min: 67, p: 1.3 }, { g: 'D', min: 61, p: 1.0 }, { g: 'D-', min: 51, p: 0.7 },
    { g: 'F', min: 0, p: 0.0 },
  ],
  weighted: true,                                   // 평균 · 누적 GPA 를 시수(Credit) 비율로 (현우님 결정 12/15)
});

const isN = v => v !== '' && v != null && isFinite(Number(v));
/* 반올림 — 0.1 + 0.2 같은 떠다니는 값에 흔들리지 않게 */
export function round(n, d){ const k = Math.pow(10, d || 0); return Math.round((Number(n) + Number.EPSILON * Math.sign(n || 1)) * k + 1e-9) / k; }
export const fix = (n, d) => (n == null || !isFinite(n)) ? '' : round(n, d).toFixed(d);

/* 기준이 쓸 수 있는 모양인지 — 저장하기 전에 확인 (틀리면 이유를 돌려줌) */
export function checkRules(r){
  const bad = [];
  if(!r || typeof r !== 'object') return ['기준이 비어 있어요'];
  [5, 4, 3, 2, 1].forEach(k => { const v = (r.lv || {})[k]; if(!isN(v) || v < 0 || v > 100) bad.push(`5단계 ${k}의 점수는 0~100 이어야 해요`); });
  for(let k = 5; k > 1; k--) if(isN((r.lv || {})[k]) && isN((r.lv || {})[k - 1]) && Number(r.lv[k]) < Number(r.lv[k - 1])) bad.push('5단계 점수는 높은 단계가 더 높아야 해요');
  [4, 3, 1].forEach(k => { const v = (r.lv3 || {})[k]; if(r.lv3 && (!isN(v) || v < 0 || v > 100)) bad.push('3단계 점수는 0~100 이어야 해요'); });
  const m = r.mix || {}; if(!isN(m.lv) || !isN(m.ex) || m.lv < 0 || m.ex < 0 || Number(m.lv) + Number(m.ex) <= 0) bad.push('5단계 · 시험 비율을 확인해 주세요');
  const s = Array.isArray(r.scale) ? r.scale : [];
  if(s.length < 2) bad.push('등급표가 비어 있어요');
  s.forEach((x, i) => { if(!String(x.g || '').trim() || !isN(x.min) || !isN(x.p)) bad.push(`등급표 ${i + 1}번째 줄을 확인해 주세요`);
    if(i && isN(x.min) && isN(s[i - 1].min) && Number(x.min) >= Number(s[i - 1].min)) bad.push(`등급표는 높은 점수부터 내려가야 해요 (${x.g})`); });
  if(s.length && Number(s[s.length - 1].min) !== 0) bad.push('등급표의 마지막 줄은 0점부터여야 해요');
  return Array.from(new Set(bad));
}

/* 5단계 → 점수 : vals = [5,4,4,3 …] (항목마다 고른 단계) · 비어 있는 항목은 세지 않는다 */
export function levelScore(vals, rules, scale){
  const R = rules || DEFAULT_RULES();
  const lv = Number(scale) === 3 ? (R.lv3 || DEFAULT_RULES().lv3) : R.lv;      // scale 3 = 옛 3단계 표 (값은 4 · 3 · 1 로 들어온다)
  const v = (vals || []).map(Number).filter(n => Number.isInteger(n) && isN(lv[n]));
  if(!v.length) return null;
  return v.reduce((a, n) => a + Number(lv[n]), 0) / v.length;
}
/* 시험 → 100점 만점 : score / full */
export function examScore(score, full){
  if(!isN(score)) return null; const f = isN(full) && Number(full) > 0 ? Number(full) : 100;
  const s = Number(score) / f * 100; return (s < 0 || s > 100.0000001) ? null : Math.min(100, s);
}
/* 과목 점수 : 5단계만 → 그 값 / 시험만 → 그 값 / 둘 다 → 비율(mix) · 소수 첫째 자리로 맞춘다 */
export function courseScore(lvScore, exScore, mix){
  const a = isN(lvScore) ? Number(lvScore) : null, b = isN(exScore) ? Number(exScore) : null;
  if(a == null && b == null) return null;
  if(a == null) return round(b, 1); if(b == null) return round(a, 1);
  const m = mix || { lv: 50, ex: 50 }; const wl = Math.max(0, Number(m.lv) || 0), we = Math.max(0, Number(m.ex) || 0);
  if(wl + we <= 0) return round((a + b) / 2, 1);
  return round((a * wl + b * we) / (wl + we), 1);
}
/* 점수 → 등급 : 소수 첫째 자리로 맞춘 점수가 min 이상인 첫 줄 (96.2 → A · 96.95 → 97.0 → A+) */
export function gradeOf(score, rules){
  if(!isN(score)) return null; const s = round(score, 1);
  const sc = (rules || DEFAULT_RULES()).scale;
  return sc.find(x => s >= Number(x.min)) || sc[sc.length - 1];
}

/* 한 학기 요약 — courses = [{ score:숫자|null, pass:true|false, credit:숫자 }]
   · pass 과목 : 점수 없이 Pass · 이수 Credit 에는 들어가고 평균 · GPA 에서는 빠진다
   · 점수 과목 : 평균 = Σ(점수×Credit)/ΣCredit · GPA = Σ(등급점수×Credit)/ΣCredit (weighted=false 면 평균만 단순 평균 — 예전 엑셀 방식)
   · F 는 이수 Credit 에 넣지 않는다 */
export function termSummary(courses, rules){
  const R = rules || DEFAULT_RULES();
  let sw = 0, sp = 0, cr = 0, n = 0, sum = 0, earned = 0; const bad = [];
  (courses || []).forEach((c, i) => {
    const credit = isN(c.credit) ? Number(c.credit) : null;
    if(c.skip) return;
    if(credit == null || credit <= 0){ bad.push({ i, why: 'credit' }); return; }
    if(c.pass){ earned += credit; return; }
    if(!isN(c.score)){ bad.push({ i, why: 'score' }); return; }
    const g = gradeOf(c.score, R); const s = round(c.score, 1);
    sw += s * credit; sp += Number(g.p) * credit; cr += credit; n++; sum += s;
    if(Number(g.p) > 0) earned += credit;
  });
  return { n, credit: cr, earned, points: round(sp, 4), scoreSum: round(sw, 4),
    avg: n ? (R.weighted === false ? sum / n : sw / cr) : null, gpa: cr ? sp / cr : null, bad };
}
/* 여러 학기 누적 — 고른 기간 전체를 한 번에 같은 식으로 (학기 GPA 의 평균이 아님) */
export function cumulative(terms, rules){
  const R = rules || DEFAULT_RULES();
  const all = []; (terms || []).forEach(t => (t || []).forEach(c => all.push(c)));
  return termSummary(all, R);
}
/* 과목 한 줄을 종이에 찍을 모양으로 */
export function courseLine(c, rules){
  if(c.pass) return { grade: 'Pass', pct: '', credit: c.credit };
  if(!isN(c.score)) return { grade: '', pct: '', credit: c.credit };
  const g = gradeOf(c.score, rules); return { grade: g.g, pct: fix(c.score, 1) + '%', credit: c.credit, p: g.p };
}
