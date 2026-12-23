/* 생활기록부 · 성적 증명 — 학기별 시간표 시수 → Credit (순수 함수 · 화면 · 서버와 무관)
   · 1 Credit = 한 주 40분 (한 교시) · 0.5 단위로 맞춤
   · SEED = 학교가 준 수업 시간표(학년별)에서 센 «주당 분» — 과목 이름은 나학평에 적힌 이름
       2025-1: «25년 1학기 수업시간표» · 2026-1: «26년도 1학기 수업 시간표»(Step Schedule)
   · v298 2026-2부터 = «교사 선교사»에 게시된 시간표에서 저절로 센 값 (rec-tt.js 가 세고 · recConfig/tt_학기 에 보관 · putSeed 로 올림)
   · 학교가 «환산 기준 · 과목» 탭에서 고친 값(courses[열쇠].cr[학기][학년])이 늘 먼저 */
export const MIN_PER_CREDIT = 40;
const nk = s => String(s == null ? '' : s).replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')').replace(/＆/g, '&').toLowerCase();      // 띄어쓰기 · 전각 괄호가 달라도 같은 과목
const isN = v => v !== '' && v != null && isFinite(Number(v));
/* 주당 분 → Credit (0.5 단위 · 0보다 크면 적어도 0.5) */
export function toCredit(min){
  const m = Number(min); if(!isFinite(m) || m <= 0) return null;
  return Math.max(0.5, Math.round(m / MIN_PER_CREDIT * 2) / 2);
}
const G = (list, o) => { const out = {}; list.forEach(g => { out[g] = o; }); return out; };
const mix = (...parts) => { const out = {}; parts.forEach(p => Object.keys(p).forEach(g => { out[g] = Object.assign({}, out[g] || {}, p[g]); })); return out; };

/* ── 2025년 1학기 (오전: 큰소리영어 20분×5 · 말씀 암송 선포 30분×5 · 영성시간 90분×5 / 오후: 40분 교시) ── */
const S2025_1 = mix(
  G([1, 2, 3, 4, 5, 6, 7, 8, 9], { 'encounteringgod(영성)': 600, '큰소리영어': 100 }),      // 영성시간 450 + 말씀 암송 선포 150 (나학평에서는 한 과목)
  { 1: { '연산': 120, '영어': 160, '생각나무': 160, '미술': 60, '운동': 80, '사회성훈련및자치활동': 40 } },
  { 2: { '미술': 60, '생각나무': 200, '연산': 120, '운동': 40, '영어': 160, '사회성훈련및자치활동': 40 } },
  { 3: { '음악': 40, '생각나무': 200, '연산': 120, '운동': 40, '영어': 160, '사회성훈련및자치활동': 40 } },
  { 4: { '영어': 160, '생각나무': 160, '창의수학': 40, '세계사': 80, '음악': 40, '논술': 40, '운동': 40, '사회성훈련및자치활동': 40 } },
  { 5: { '창의과학': 40, '영어': 160, '생각나무': 160, '세계사': 80, '음악': 40, '논술': 40, '운동': 40, '사회성훈련및자치활동': 40 } },
  G([6, 7], { '운동': 40, '포커스리딩': 40, '한국사': 80, '뿌리깊은나무': 160, '영어': 160, '논술': 80, '자치활동': 40 }),      // 영어 120 + 실용영어 40
  { 8: { '운동': 40, '세계관': 80, '독서문학': 80, '포커스리딩': 40, '영어': 160, '성경과세계사': 80, '논술': 40, '데스티니': 40, '자치활동': 40 } },
  { 9: { '운동': 40, '세계관': 80, '독서문학': 80, '포커스리딩': 40, '영어': 160, '성경과세계사': 80, '논술': 40, '데스티니': 40, '자치활동': 40 } },
  { 11: { 'encounteringgod(영성)': 450, '세계관': 80, '영어': 200, '국어(읽기)': 80, '한국사': 80, '운동': 80, '국어': 120 } },      // 영어 120 + 실용영어 80
  { 12: { '국어': 120 } },
);
/* ── 2026년 1학기 (Step Schedule · 반 = 이레 1 · 로이1 2 · 로이2 3 · 샬롬1 4 · 샬롬2 5 · 라파1 6 · 라파2 7 · 닛시1 8 · 닛시2 9 · 샴마1 10 · 샴마3 12학년) ── */
const AM123 = { 'choose&read': 100, '말씀암송선포': 150, '예배': 100, '지혜의계단': 280, '이음프로젝트(학부모참여수업)': 90, '자치활동': 40 };
const AM45 = { 'choose&read': 80, '말씀암송선포': 135, '예배': 100, '지혜의계단': 280, '이음프로젝트(학부모참여수업)': 85, '자치활동': 40 };
const AM67 = { 'choose&read': 110, '말씀암송선포': 100, '예배': 100, '지혜의계단': 280, '이음프로젝트(학부모참여수업)': 100, '자치활동': 40 };
const S2026_1 = mix(
  G([1, 2, 3], AM123), G([4, 5], AM45), G([6, 7], AM67),
  { 1: { '수나무': 120, 'gc': 160, '창작탐구': 60, '생각나무': 160, '운동': 80 } },      // 1학년 «성경탐험» = 나학평 «지혜의계단»
  { 2: { '창작탐구': 60, '생각나무': 160, '생활탐구': 40, 'gc': 160, '수나무': 120, '운동': 40 } },
  { 3: { '소리탐구': 40, '생각나무': 160, '생활탐구': 40, 'gc': 160, '수나무': 120, '운동': 40 } },
  { 4: { '논리탐구': 40, '킹덤히스토리': 80, 'gc': 120, '소리탐구': 40, '수나무': 120, '생각나무': 160, '운동': 40 } },
  { 5: { '창의탐구': 40, '킹덤히스토리': 80, 'gc': 120, '논리탐구': 40, '수나무': 120, '생각나무': 160, '운동': 40 } },
  G([6, 7], { '논리탐구': 80, 'gc': 120, '한겨레이야기': 80, '뿌리깊은나무': 160, '운동': 80, '주제탐구': 40 }),
  { 8: { '말씀암송선포': 100, 'choose&read': 90, '위클리플래닝': 20, '예배': 100, '지혜의계단': 280, '이음프로젝트(학부모참여수업)': 100, '자치활동': 40,
         '논리탐구': 40, '운동': 80, '뿌리깊은나무': 80, '마음의창': 80, '소명탐구1': 40, '킹덤히스토리': 80, 'gc': 120, '주제탐구': 40 } },
  { 9: { '말씀암송선포': 100, '위클리플래닝': 20, '예배': 100, '지혜의계단': 280, '이음프로젝트(학부모참여수업)': 100, '자치활동': 40,
         '창의탐구': 100, '논리탐구': 40, '운동': 80, '뿌리깊은나무': 80, '소명탐구2': 80, '킹덤히스토리': 80, 'gc': 120, '마음의창': 80 } },
  { 10: { '예배': 100, '지혜의계단': 280, '한겨레이야기1': 80, '통합과학': 80, '사고의숲(읽기)': 80, '마음의창': 80, '사고의숲': 150,
          'gc': 200, '통합사회': 80, '운동': 80, '자기주도플래닝(소논문)': 40, '자기주도플래닝(수학)': 120, '소명탐구': 40 } },      // GC 120 + GCS 80
  { 12: { '사고의숲': 150 } },
);
export const SEED = { '2025-1': S2025_1, '2026-1': S2026_1 };
export const termKey = (year, term) => `${Number(year) || 0}-${Number(term) || 0}`;
/* v298 게시된 시간표에서 센 학기 (recConfig/tt_학기 에 보관한 것 · 화면이 읽어 와 여기에 올린다) — 코드에 넣은 학기(SEED)가 늘 먼저 */
const EXTRA = {}, XSUB = {}, XLABEL = {};
const safeK = k => !!k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
export function putSeed(tk, g, lb, sub){
  if(!/^\d{4}-[12]$/.test(String(tk)) || SEED[tk]) return false;
  const out = {}; Object.keys(g || {}).forEach(gn => { const n = Number(gn); if(!(n >= 1 && n <= 12)) return; const row = {}; Object.keys(g[gn] || {}).forEach(k => { const v = Number(g[gn][k]); if(safeK(k) && isFinite(v) && v > 0 && v <= 3000) row[k] = v; }); out[String(n)] = row; });
  // 과목 칸마다 다른 값 (수준별 반 · 다른 학년 수업을 듣는 조) — { 과목 칸 번호: { 학년: 주당 분 } }
  const sv = {}; Object.keys(sub || {}).forEach(id => { if(!safeK(id) || !sub[id] || typeof sub[id] !== 'object') return; const row = {}; Object.keys(sub[id]).forEach(gn => { const n = Number(gn), v = Number(sub[id][gn]); if(n >= 1 && n <= 12 && isFinite(v) && v > 0 && v <= 3000) row[String(n)] = v; }); if(Object.keys(row).length) sv[id] = row; });
  XSUB[tk] = sv;
  EXTRA[tk] = out; Object.keys(lb || {}).forEach(k => { if(safeK(k) && typeof lb[k] === 'string' && lb[k].trim()) XLABEL[k] = lb[k].trim().slice(0, 60); });
  return true;
}
export const dropSeed = tk => { delete EXTRA[tk]; delete XSUB[tk]; };
/* 그 과목 칸(성적 증명의 줄 번호 = 나학평 과목 칸 번호)에만 다른 주당 분 (없으면 null) */
export function seedSub(year, term, gradeNo, rowId){
  const m = XSUB[termKey(year, term)]; const r = m && rowId != null && safeK(String(rowId)) && Object.prototype.hasOwnProperty.call(m, String(rowId)) ? m[String(rowId)] : null; const v = r && r[String(Number(gradeNo) || 0)];
  return isN(v) ? Number(v) : null;
}
const seedOf = tk => SEED[tk] || EXTRA[tk] || null;
export const seedKind = tk => SEED[tk] ? 'file' : (EXTRA[tk] ? 'pub' : '');      // file = 받은 시간표 파일에서 센 것 · pub = 게시된 시간표에서 센 것
export const hasSeed = tk => !!seedOf(tk);
export const seedTerms = () => Array.from(new Set([...Object.keys(SEED), ...Object.keys(EXTRA)])).sort();
/* 시간표에서 센 주당 분 (없으면 null) */
export function seedMin(year, term, gradeNo, ko){
  const t = seedOf(termKey(year, term)); const g = t && t[String(Number(gradeNo) || 0)]; const v = g && g[nk(ko)];
  return isN(v) ? Number(v) : null;
}
/* 그 학기 · 학년에 시간표에 있는 과목 열쇠들 */
export function seedKeys(year, term, gradeNo){ const t = seedOf(termKey(year, term)); const g = t && t[String(Number(gradeNo) || 0)]; return g ? Object.keys(g) : []; }
/* 나학평에 적힌 과목 이름 (띄어쓰기 그대로) — 화면에 보여 줄 때 · 과목 표에 새로 넣을 때 */
export const LABEL = { 'encounteringgod(영성)': 'Encountering God(영성)', '큰소리영어': '큰소리 영어', '사회성훈련및자치활동': '사회성 훈련 및 자치 활동', '성경과세계사': '성경과 세계사',
  'choose&read': 'Choose & Read', 'gc': 'GC', '이음프로젝트(학부모참여수업)': '이음프로젝트(학부모 참여수업)', '킹덤히스토리': '킹덤 히스토리', '논리탐구': '논리 탐구', '창의탐구': '창의 탐구',
  '주제탐구': '주제 탐구', '마음의창': '마음의 창', '사고의숲': '사고의 숲', '사고의숲(읽기)': '사고의 숲(읽기)', '위클리플래닝': '위클리 플래닝', '한겨레이야기': '한겨레 이야기', '한겨레이야기1': '한겨레 이야기1',
  '자기주도플래닝(소논문)': '자기주도 플래닝(소논문)', '자기주도플래닝(수학)': '자기주도 플래닝(수학)', '지혜의계단': '지혜의 계단' };
export const labelOf = k => LABEL[k] || XLABEL[k] || k;
export const nkey = nk;
/* 학교가 고쳐 둔 값 — conf = courses[과목 열쇠] (또는 띄어쓰기만 다른 같은 과목들의 묶음) */
export function savedCredit(conf, year, term, gradeNo){
  const list = Array.isArray(conf) ? conf : [conf];
  for(const c of list){
    const cr = c && c.cr && typeof c.cr === 'object' ? c.cr[termKey(year, term)] : null;
    const v = cr && typeof cr === 'object' ? cr[String(Number(gradeNo) || 0)] : null;
    if(isN(v) && Number(v) > 0 && Number(v) <= 40) return Number(v);      // 0 은 «고친 값 없음» (0 Credit 으로 확정이 막히지 않게)
  }
  return null;
}
/* 과목 표에서 띄어쓰기만 다른 같은 과목들 — «뿌리깊은나무» · «뿌리깊은 나무» */
export function confsOf(courses, ko){ const k = nk(ko); const out = []; if(!k || !courses) return out; Object.keys(courses).forEach(key => { if(key !== '__proto__' && nk((courses[key] && courses[key].ko) || key) === k) out.push(courses[key]); }); return out; }
/* 그 학기의 Credit — 학교가 고친 값('term') → 시간표('seed' · 그 과목 칸만 다른 값이 있으면 그것 먼저) → null */
export function termCredit(conf, year, term, gradeNo, ko, rowId){
  const s = savedCredit(conf, year, term, gradeNo); if(s != null) return { v: s, from: 'term' };
  const o = seedSub(year, term, gradeNo, rowId); if(o != null) return { v: toCredit(o), from: 'seed', min: o, sub: true };      // v298 그 과목 칸만 다른 값 (수준별 반 · 조)
  const m = seedMin(year, term, gradeNo, ko); if(m != null) return { v: toCredit(m), from: 'seed', min: m };
  return null;
}
export const FROM_KO = { term: '학기표', seed: '시간표', tt: '지금 시간표', conf: '과목 기본값', hand: '손으로', '': '없음' };

/* ═══ Credit 고친 기록 (학기마다) ═══
   T.crLog = [{ at, by, name, why, cr: { 줄 id: 숫자|null } }] — 오래된 것부터 · 많아지면 가운데를 덜어 «처음»과 최근을 남김 */
export const LOG_MAX = 30;
export const snap = rows => { const o = {}; (rows || []).forEach(r => { o[r.id] = isN(r.credit) ? Number(r.credit) : null; }); return o; };
const same = (a, b) => { const ka = Object.keys(a || {}), kb = Object.keys(b || {}); return ka.length === kb.length && ka.every(k => (a[k] == null ? null : Number(a[k])) === (b[k] == null ? null : Number(b[k]))); };
/* 고치기 전의 값(before)과 지금 값을 기록한다 → 바뀐 것이 있으면 true
   · 기록이 비어 있으면 «처음 값»을 먼저 남긴다 · 같은 사람이 10분 안에 이어 고치면 한 줄로 합친다 */
export function logCredit(T, before, who, why, now){
  if(!T || !Array.isArray(T.rows)) return false;
  const cur = snap(T.rows); if(same(before, cur)) return false;
  const at = Number(now) || Date.now(); const L = Array.isArray(T.crLog) ? T.crLog.slice() : [];
  if(!L.length) L.push({ at, by: '', name: '', why: 'first', cr: before || {} });
  const last = L[L.length - 1]; const e = { at, by: String((who && who.uid) || ''), name: String((who && who.name) || '').slice(0, 40), why: String(why || 'edit'), cr: cur };
  if(last && last.why === 'edit' && e.why === 'edit' && last.by === e.by && at - Number(last.at || 0) < 600000) L[L.length - 1] = e; else L.push(e);
  while(L.length > LOG_MAX) L.splice(1, 1);
  T.crLog = L; return true;
}
/* 기록 한 줄(또는 { 줄 id: 값 })을 줄에 되돌려 넣는다 → 바뀐 줄 수 · 기록에 없는 줄(나중에 생긴 과목)은 그대로 */
export function applyCredits(T, map){
  let n = 0; if(!T || !Array.isArray(T.rows) || !map) return 0;
  T.rows.forEach(r => { if(!(r.id in map)) return; const v = map[r.id]; const nv = isN(v) && Number(v) >= 0 && Number(v) <= 40 ? Number(v) : null; const ov = isN(r.credit) ? Number(r.credit) : null;
    if(nv === ov) return; r.credit = nv; const b = isN(r.crBase) ? Number(r.crBase) : null;
    if(nv != null && nv === b && r.crBaseFrom){ r.crFrom = r.crBaseFrom; } else { r.crFrom = 'hand'; r.touched = true; } n++; });
  return n;
}
/* 시간표(처음) 값 — { 줄 id: 값 } (처음 값이 없는 줄은 뺀다) */
export const baseMap = rows => { const o = {}; (rows || []).forEach(r => { if(isN(r.crBase)) o[r.id] = Number(r.crBase); }); return o; };
export const WHY_KO = { first: '처음 값', edit: '고침', base: '시간표 값으로', load: '불러옴', pull: '다시 가져옴', fill: '빈칸 채움' };
