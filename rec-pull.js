/* ═══ 생활기록부 · 성적 증명 — 나학평에서 과목 가져오기 (화면 없음 · 순수 함수만) ═══
   · 지금 나학평(nhpSubjects · nhpEntries)과 지난 나학평 원본(nhpReports · src:'import') 두 곳에서 학생 한 명의 학기별 과목 줄을 만든다
   · 나학평 자료는 읽기만 한다 — 이 파일은 아무것도 저장하지 않는다
   · 돌려주는 줄: { id, ko, lv, lvN, lvScale, ex, exAvg, hours, st, flags } — 점수 계산은 rec-calc.js 가 한다 (lv · ex 는 반올림하지 않고 둔다 — 마지막에 한 번만)
     st: 'done'(승인 끝) · 'wip'(승인 전) · 'import'(지난 원본)
     flags: 'wip' 승인 전 · 'blank' 덜 채운 항목 · 'exams' 시험이 여럿 · 'many' 점수 칸이 여럿 · 'range' 0~100 밖 · 'lv3' 3단계 표 · 'odd' 알 수 없는 표시 · 'text' 서술만 */
import { scanDoc } from './rec-scan.js?v=274';
import { levelScore, round } from './rec-calc.js?v=274';

export const keyOf = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
const isN = v => v !== '' && v != null && isFinite(Number(String(v).replace(/,/g, '')));
const num = v => Number(String(v).replace(/,/g, ''));

/* 과목 칸의 주당 시수 — 시간표 수업(timetableLessons)의 hours 합 · 이어진 수업이 없으면 같은 이름 · 같은 학년 수업 */
export function hoursOf(sub, gradeNo, lessons){
  const L = (lessons || []).filter(l => l && l.kind !== 'break');
  const ids = new Set((sub && sub.lessonIds) || []);
  let mine = L.filter(l => ids.has(l.id));
  if(!mine.length && sub && gradeNo) mine = L.filter(l => keyOf(l.subject) === keyOf(sub.name) && (l.grades || []).some(g => (/(\d+)\s*학년/.exec(String(g)) || [])[1] == gradeNo));
  const linked = mine.length > 0 && mine.every(l => ids.has(l.id));
  // 이어진 수업은 모두 더한다 · 이름으로 짐작한 수업은 반마다 따로 있을 수 있어 가장 큰 하나만 (두 반 것을 더해 두 배가 되지 않게)
  const h = linked ? mine.reduce((a, l) => a + (Number(l.hours) || 0), 0) : mine.reduce((a, l) => Math.max(a, Number(l.hours) || 0), 0);
  return h > 0 ? round(h, 1) : null;
}

/* 시험 틀 하나 + 학생 점수 → 100점 만점 점수 { score, how }
   · 총 점수가 있으면 그것(비율로 계산된 것 · 직접 넣은 것) · 없고 점수 칸이 하나면 그 칸 · 칸마다 비율이 있으면 비율 평균 · 그 밖에는 사람이 고름 */
function examOne(C, x, vals){
  const cols = C.scoreCols(x.sc); const v = C.exVals(x, vals);
  const tot = C.exTotal(x, vals);
  if(isN(tot)) return { score: num(tot), how: 'total' };
  if(isN(v.__tot)) return { score: num(v.__tot), how: 'total' };
  const filled = cols.filter(c => isN(v[c.id]));
  if(!filled.length) return { score: null, how: 'empty' };
  if(cols.length === 1) return { score: num(v[cols[0].id]), how: 'single' };
  if(cols.every(c => Number(c.w) > 0) && filled.length === cols.length){ const sw = cols.reduce((a, c) => a + Number(c.w), 0); return { score: cols.reduce((a, c) => a + num(v[c.id]) * Number(c.w), 0) / sw, how: 'weighted' }; }
  return { score: null, how: 'many' };
}

/* 지금 나학평 — 한 학기 · 학생 한 명
   C = nhp-core 모듈 · term = nhpTerms 문서({id,…}) · subs = 그 학기 nhpSubjects [{id,…}] · entries = { 과목 id: nhpEntries 문서 } · lessons = timetableLessons */
export function liveCourses(C, term, subs, entries, sid, lessons, rules){
  const sec = ((term && term.sections) || []).find(s => (s.students || []).includes(sid)) || null;
  const gradeNo = sec ? (Number(sec.gradeNo) || C.gradeNoOf(sec.grade) || 0) : 0;
  const out = [];
  (subs || []).filter(s => s && s.kind === 'subj' && !s.removed)
    .filter(s => s.grp ? (s.studentIds || []).includes(sid) : ((s.studentIds || []).length ? s.studentIds.includes(sid) : !!(sec && s.secId === sec.id)))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.name).localeCompare(String(b.name), 'ko'))
    .forEach(s => {
      const st = s.setup || {}, t = s.type || 'E'; const row = (((entries || {})[s.id] || {}).rows || {})[sid] || {};
      if(row.off) return;                                            // 나학평 출력에서 뺀 학생
      const flags = []; let lv = null, lvN = 0, ex = null;
      if(t === 'E' || t === 'M'){
        const items = C.itemsFor(st, row); const marks = items.map(it => Number((row.e || {})[it.id])).filter(v => v >= 1 && v <= 5 && Number.isInteger(v));
        lvN = marks.length; if(marks.length) lv = levelScore(marks, rules);
        if(items.length && marks.length < items.length) flags.push('blank');
      }
      if(t === 'S' || t === 'M'){
        const X = C.examsOf(st).filter(x => C.takes(st, row, x.id));
        const got = X.map(x => examOne(C, x, row.s || {}));
        const okv = got.filter(g => g.score != null && g.score >= 0 && g.score <= 100);
        if(got.some(g => g.how === 'many')) flags.push('many');
        if(got.some(g => g.score != null && (g.score < 0 || g.score > 100))) flags.push('range');
        if(X.length > 1) flags.push('exams');
        if(okv.length) ex = okv.reduce((a, g) => a + g.score, 0) / okv.length;      // 시험이 여럿이면 본 시험들의 평균 (화면에서 고칠 수 있음)
        else if(got.length && got.every(g => g.how === 'empty')) flags.push('blank');
      }
      if(t === 'A' || t === 'R') flags.push('text');
      const done = (s.state || 'draft') === 'done'; if(!done) flags.push('wip');
      out.push({ id: s.id, ko: String(s.printName || s.name || '').trim() || String(s.name || ''), lv: lv == null ? null : round(lv, 6), lvN, lvScale: 5, ex: ex == null ? null : round(ex, 6),
        hours: hoursOf(s, gradeNo, lessons), st: done ? 'done' : 'wip', flags: Array.from(new Set(flags)) });
    });
  return { gradeNo, secName: sec ? (sec.name || '') : '', courses: out };
}

/* 지난 나학평 원본 한 장 → 과목 줄 */
export function importCourses(report, rules){
  const doc = (report && report.doc) || {};
  const courses = scanDoc(doc).map((c, i) => {
    const lv = c.marks.length ? levelScore(c.marks, rules, c.scale || 5) : null;
    const flags = c.flags.filter(f => f !== 'none'); if(c.flags.includes('none')) flags.push('text');
    return { id: 'i' + i + (c.id ? '_' + String(c.id).replace(/[^0-9A-Za-z]/g, '') : ''), ko: c.name || '(이름 없는 과목)', lv: lv == null ? null : round(lv, 6), lvN: c.marks.length, lvScale: c.scale || 5,
      ex: c.exam == null ? null : c.exam, exAvg: c.avg == null ? null : c.avg, hours: null, st: 'import', flags };
  });
  const g = /(\d+)\s*학년/.exec(String((doc.cover || {}).grade || ''));
  return { gradeNo: g ? Number(g[1]) : 0, secName: String((doc.cover || {}).cls || report.secName || ''), courses };
}

/* 가져온 줄 → 저장하는 과목 줄 (기본값 채우기) · conf = recConfig/rules.courses[과목 열쇠] = { en, pass, credit, mix }
   · 서술만 있는 과목 · 점수가 하나도 없는 과목은 Pass 로 시작 · Credit 은 시간표 시수 → 과목 기본 시수 → 빈칸 */
export function toRow(c, conf){
  const k = conf || {}; const none = c.lv == null && c.ex == null;
  return { id: c.id, ko: c.ko, en: String(k.en || ''), pass: k.pass === true || (k.pass !== false && none), skip: false,
    lv: c.lv, lvN: c.lvN || 0, lvScale: c.lvScale || 5, ex: c.ex, mix: (k.mix && isN(k.mix.lv) && isN(k.mix.ex)) ? { lv: Number(k.mix.lv), ex: Number(k.mix.ex) } : null,
    man: null, why: '', credit: c.hours != null ? c.hours : (isN(k.credit) ? Number(k.credit) : null), crFrom: c.hours != null ? 'tt' : (isN(k.credit) ? 'conf' : ''), st: c.st, flags: (c.flags || []).slice(0, 8) };
}
/* 다시 가져올 때 — 사람이 고친 것(영문 이름 · Pass · 제외 · Credit · 비율 · 손으로 넣은 점수)은 지키고 나학평 값만 새로 */
export function mergeRow(old, fresh){
  if(!old) return fresh;
  const out = Object.assign({}, fresh);
  if(old.en) out.en = old.en;
  if(old.passSet){ out.pass = old.pass; out.passSet = true; }      // 점수 · Pass 는 사람이 눌러 정한 것만 지킨다 (저절로 Pass 가 된 것은 새 값에 맞춰 다시)
  if(old.touched){ out.skip = old.skip; out.mix = old.mix; out.man = old.man; out.why = old.why; out.touched = true; if(old.credit != null){ out.credit = old.credit; out.crFrom = old.crFrom || 'hand'; } }
  return out;
}
/* 저장된 줄에서 지금 값(나학평 값 lv · ex)이 달라졌는지 — «달라졌어요» 알림용 */
export const changed = (old, fresh) => !!old && !!fresh && (round(old.lv == null ? -1 : old.lv, 1) !== round(fresh.lv == null ? -1 : fresh.lv, 1) || round(old.ex == null ? -1 : old.ex, 1) !== round(fresh.ex == null ? -1 : fresh.ex, 1) || old.st !== fresh.st);
