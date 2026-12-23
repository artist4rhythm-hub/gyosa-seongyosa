/* 생활기록부 · 성적 증명 — 게시된 시간표 → 학기별 «주당 분» (v298 · 순수 함수 · 화면 · 서버와 무관)
   왜: 25년 1학기 · 26년 1학기는 받은 시간표 파일을 사람이 세어 코드에 넣었다. 26년 2학기부터는 «교사 선교사»에 게시된 시간표에서
       학년 · 과목마다 한 주 수업 분을 저절로 세고, 그 학기 값으로 따로 보관한다 (recConfig/tt_학기 · 보안 규칙 v78)
   · 세는 법 = 완성 시간표 화면의 «시수 보기»와 같다: 게시본에 놓인 칸의 길이를 더함 · 쉬는 시간은 빼고 · 같은 칸은 한 번만
   · 과목 잇기 = 나학평 과목 칸에 이어진 시간표 수업(lessonIds) → 없으면 같은 이름 · 같은 학년 수업
   · 과목 이름 = 나학평에 찍히는 이름(출력 이름 → 과목 이름) — 성적 증명의 과목 줄과 같은 이름 */
import { nkey } from './rec-credits.js?v=298';

export const DAYS = ['월', '화', '수', '목', '금'];
export const gradeNo = label => { const m = /(\d+)\s*학년/.exec(String(label == null ? '' : label)); return m ? +m[1] : 0; };
const keyOf = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
const okKey = k => !!k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && !/^__.*__$/.test(k) && k.length <= 60;

/* 게시본 → 수업 번호마다 { 학년 칸 이름: [[요일 번호, 시작 분, 끝 분], …] } · «10학년 A» · «10학년 B»처럼 나뉜 칸은 따로 */
export function weekSlots(snap){
  const out = new Map(); if(!snap || typeof snap !== 'object') return out;
  const L = new Map((Array.isArray(snap.lessons) ? snap.lessons : []).filter(Boolean).map(l => [String(l.id), l]));
  const by = (snap.place2 && snap.place2[snap.frameId]) || {};
  Object.keys(by).forEach(label => {
    const seen = new Set(); const col = by[label] || {};
    DAYS.forEach((day, di) => (Array.isArray(col[day]) ? col[day] : []).forEach(c => {
      if(!c) return; const l = L.get(String(c.lessonId)); if(!l || l.kind === 'break') return;
      if(Array.isArray(l.grades) && l.grades.length && !l.grades.includes(label)) return;      // 합반에서 빠졌는데 배치만 남은 잔상
      const d = Number(c.durMin), s = Number(c.startMin); if(!(d > 0) || d > 600 || !isFinite(s)) return;
      const k = `${c.lessonId}|${di}|${s}|${d}`; if(seen.has(k)) return; seen.add(k);
      const id = String(c.lessonId); if(!out.has(id)) out.set(id, {}); const m = out.get(id); (m[label] = m[label] || []).push([di, s, s + d]);
    }));
  });
  return out;
}
/* 겹친 시간은 한 번만 — [[요일, 시작, 끝]] → 한 주 분 */
export function unionMin(list){
  const by = {}; (list || []).forEach(([d, s, e]) => { (by[d] = by[d] || []).push([s, e]); }); let tot = 0;
  Object.keys(by).forEach(d => { const a = by[d].sort((x, y) => x[0] - y[0]); let cs = null, ce = null;
    a.forEach(([s, e]) => { if(cs == null){ cs = s; ce = e; } else if(s <= ce){ if(e > ce) ce = e; } else { tot += ce - cs; cs = s; ce = e; } });
    if(cs != null) tot += ce - cs; });
  return tot;
}
/* 수업 번호마다 { 학년 칸: 한 주 분 } (시험 · 살펴보기용) */
export function weekMin(snap){ const out = new Map(); weekSlots(snap).forEach((m, id) => { const o = {}; Object.keys(m).forEach(l => { o[l] = unionMin(m[l]); }); out.set(id, o); }); return out; }
/* 이어진 수업들 → 학년 칸마다 한 주 분 { 칸 이름: 분 }
   v298 검토: 수업마다 더하면 두 배가 된다 — «10학년 A»의 수학과 «10학년 B»의 수학(다른 수업 번호)이 한 과목 칸에 이어져 있거나,
   같은 칸 같은 시간에 수준별 수업 둘이 나란히 놓인 때. 그래서 칸마다 «차지한 시간»을 합치고(겹치면 한 번), 칸 사이에서는 더하지 않는다 */
function labelMins(ids, W){
  const per = {}; ids.forEach(id => { const m = W.get(String(id)); if(!m) return; Object.keys(m).forEach(l => { (per[l] = per[l] || []).push(...m[l]); }); });
  const out = {}; Object.keys(per).forEach(l => { const v = unionMin(per[l]); if(v > 0) out[l] = v; }); return out;
}
const idsOf = sub => Array.from(new Set(((sub && sub.lessonIds) || []).map(String)));

/* 나학평 과목 칸 하나 · 학년 하나 → { min, how:'link'|'name', split } (시간표에 없으면 null) · split = 그 학년의 나뉜 칸마다 시간이 다름 (큰 쪽을 씀) */
export function subMin(sub, g, W, lessons){
  const ids = idsOf(sub); const lm = labelMins(ids, W); const got = Object.keys(lm).filter(l => gradeNo(l) === g).map(l => lm[l]);
  if(got.length) return { min: Math.max(...got), how: 'link', split: new Set(got).size > 1 };
  if(ids.length) return null;      // 수업은 이어져 있는데 이 학년 칸에 놓이지 않음 — 다른 수업을 이름으로 짐작해 넣지 않는다
  // 이어진 수업이 없을 때만 — 같은 이름 · 같은 학년 수업을 모두 모아 같은 방법으로 (칸마다 차지한 시간을 합치고 · 칸 사이에서는 큰 쪽)
  //   v298 검토: 수업 하나만 고르면 «월 · 금»과 «수»로 나뉘어 적힌 같은 과목이 적게 세어진다
  const nm = keyOf(sub && sub.name); if(!nm) return null;
  const same = (lessons || []).filter(l => l && l.kind !== 'break' && keyOf(l.subject) === nm && (l.grades || []).some(x => gradeNo(x) === g)).map(l => String(l.id));
  const m = labelMins(Array.from(new Set(same)), W); const v = Object.keys(m).filter(l => gradeNo(l) === g).map(l => m[l]);
  return v.length ? { min: Math.max(...v), how: 'name', split: new Set(v).size > 1 } : null;
}
/* 과목 칸의 «제 수업» 분 — 학년과 상관없이 (다른 학년 수업을 듣는 조 · 수준별 반) · 이어진 수업이 없거나 놓이지 않았으면 null */
export function ownMin(sub, W){ const lm = labelMins(idsOf(sub), W); const v = Object.keys(lm).map(l => lm[l]); return v.length ? Math.max(...v) : null; }

/* 한 학기 세기 — snap = 게시본 · term = 나학평 학기(sections) · subs = 그 학기 나학평 과목 칸들
   → { g: { 학년: { 과목 열쇠: 주당 분 } }  — 그 학년 · 그 이름의 기본값
       s: { 과목 칸 번호: { 학년: 주당 분 } } — 기본값과 다른 과목 칸만 (수준별 반 · 다른 학년 수업을 듣는 조) · 그 칸의 학생에게는 이 값이 먼저
       lb: { 과목 열쇠: 나학평에 적힌 이름 }, x: { 학년: [시간표에 없는 과목 열쇠] }, vr: [{ g, k, mins }] (같은 학년 · 같은 이름인데 반 · 칸마다 다른 과목) } */
export function countSeed(snap, term, subs){
  const W = weekSlots(snap); const lessons = (snap && Array.isArray(snap.lessons)) ? snap.lessons : [];
  const secs = ((term && term.sections) || []).filter(Boolean); const secOf = new Map(secs.map(s => [s.id, s]));
  const gOfSec = s => Number(s && s.gradeNo) || gradeNo(s && s.grade) || 0;
  const stuG = new Map(); secs.forEach(s => (s.students || []).forEach(id => { if(!stuG.has(id)) stuG.set(id, gOfSec(s)); }));
  const acc = {}, back = {}, lb = {}, miss = {}, mine = [], split = {};
  (subs || []).filter(s => s && s.kind === 'subj' && !s.removed).forEach(s => {
    const ko = String(s.printName || s.name || '').trim() || String(s.name || ''); const k = nkey(ko); if(!okKey(k)) return;
    const gs = new Set();
    if(s.grp || (s.studentIds || []).length) (s.studentIds || []).forEach(id => { const g = stuG.get(id); if(g) gs.add(g); });
    else { const g = gOfSec(secOf.get(s.secId)); if(g) gs.add(g); }
    const own = ownMin(s, W); if(!lb[k]) lb[k] = ko.slice(0, 60);
    gs.forEach(g => { if(!(g >= 1 && g <= 12)) return; const r = subMin(s, g, W, lessons);
      if(r){ ((acc[g] = acc[g] || {})[k] = acc[g][k] || []).push(r.min); if(r.split) (split[g] = split[g] || new Set()).add(k); mine.push([s.id, g, k, r.min]); }
      else if(own != null){ ((back[g] = back[g] || {})[k] = back[g][k] || []).push(own); mine.push([s.id, g, k, own]); }      // 제 학년 칸에는 없지만 다른 학년 칸의 수업을 듣는 조
      else (miss[g] = miss[g] || new Set()).add(k); });
  });
  const g = {}, x = {}, vr = [], sv = {};
  const put = (src, flag) => Object.keys(src).forEach(gn => { g[gn] = g[gn] || {}; Object.keys(src[gn]).forEach(k => { if(g[gn][k] != null) return; const v = src[gn][k]; g[gn][k] = Math.max(...v);
    const u = Array.from(new Set(v)).sort((a, b) => a - b); if(flag && (u.length > 1 || (split[gn] && split[gn].has(k)))) vr.push({ g: Number(gn), k, mins: u.slice(0, 6) }); }); });
  put(acc, true); put(back, true);      // 제 학년 칸에서 센 값이 먼저 · 없을 때만 다른 학년 칸의 값
  mine.forEach(([id, gn, k, v]) => { if(!id || !okKey(String(id)) || g[gn][k] === v) return; (sv[id] = sv[id] || {})[gn] = v; });
  Object.keys(miss).forEach(gn => { const l = Array.from(miss[gn]).filter(k => !(g[gn] && g[gn][k] != null)); if(l.length) x[gn] = l.sort(); });
  return { g, s: sv, lb, x, vr: vr.slice(0, 40) };
}
export const countOf = S => { let n = 0; Object.keys((S && S.g) || {}).forEach(gn => { n += Object.keys(S.g[gn] || {}).length; }); return n; };
/* 두 셈이 얼마나 다른지 — [{ g, k, a, b }] (a = 전 · b = 새 · 없으면 null) · 과목 칸마다 다른 값(s)이 바뀐 것은 k 가 '#과목 칸 번호' */
export function diffSeed(A, B){
  const out = []; const ga = (A && A.g) || {}, gb = (B && B.g) || {};
  new Set([...Object.keys(ga), ...Object.keys(gb)]).forEach(gn => { const a = ga[gn] || {}, b = gb[gn] || {};
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach(k => { const va = a[k] == null ? null : Number(a[k]), vb = b[k] == null ? null : Number(b[k]); if(va !== vb) out.push({ g: Number(gn), k, a: va, b: vb }); }); });
  const sa = (A && A.s) || {}, sb = (B && B.s) || {};
  new Set([...Object.keys(sa), ...Object.keys(sb)]).forEach(id => { const a = sa[id] || {}, b = sb[id] || {};
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach(gn => { const va = a[gn] == null ? null : Number(a[gn]), vb = b[gn] == null ? null : Number(b[gn]); if(va !== vb) out.push({ g: Number(gn), k: '#' + id, a: va, b: vb }); }); });
  return out.sort((p, q) => p.g - q.g || p.k.localeCompare(q.k, 'ko'));
}

/* 게시본 이름에 적힌 학기 — «2026학년도 2학기 시간표» · «26년 2학기» · «2026-2학기» · «2026 제2학기» · «2학기 시간표(2026)» → { year, term } (없으면 null) */
export function titleTerm(title){
  const t = String(title || '');
  let m = /(?:^|[^0-9])(20\d{2})\s*(?:학년도|년도|년|[-.·\s])\s*제?\s*([12])\s*학기/.exec(t); if(m) return { year: Number(m[1]), term: Number(m[2]) };
  m = /(?:^|[^0-9])(\d{2})\s*(?:학년도|년도|년)\s*제?\s*([12])\s*학기/.exec(t); if(m) return { year: 2000 + Number(m[1]), term: Number(m[2]) };
  m = /(?:^|[^0-9])제?\s*([12])\s*학기[^0-9]{0,12}(20\d{2})(?![0-9])/.exec(t); if(m) return { year: Number(m[2]), term: Number(m[1]) };
  return null;
}
/* 잠깐 쓰는 시간표로 보이는 이름 — 저절로 고르지 않는다 (사람이 고르면 쓸 수 있음) */
export const oddTitle = title => /시험|고사|평가\s*주간|임시\s*시간표|단축|(?:행사|캠프|수련회|특별)\s*(?:주간|시간표)|방학|보충|테스트|연습|\btest\b/i.test(String(title || ''));
/* 그 학기의 기간 — 학기 일정(terms)에 있으면 그것 · 없으면 1학기 3/1~8/15 · 2학기 8/16~다음 해 1/31 (2월에 올린 것은 새 학년도 것일 수 있다) */
export function termRange(year, term, cal){
  const c = (cal || []).find(t => Number(t.year) === Number(year) && Number(t.term) === Number(term) && t.start && t.end);
  const ms = (s, end) => { const d = new Date(String(s) + (end ? 'T23:59:59' : 'T00:00:00')); return d.getTime(); };
  if(c){ const a = ms(c.start), b = ms(c.end, 1); if(isFinite(a) && isFinite(b) && b > a) return { from: a, to: b }; }
  return Number(term) === 1 ? { from: ms(`${year}-03-01`), to: ms(`${year}-08-15`, 1) } : { from: ms(`${year}-08-16`), to: ms(`${Number(year) + 1}-01-31`, 1) };
}
/* 그 학기의 게시본 후보 (저절로 고를 차례대로) — pubs = [{ id, title, at(ms), active, hasData }] (한 기관 것만)
   ① 이름에 그 학기가 적힌 것 (지금 게시 중인 것 → 나중에 게시한 것부터)
   ② 이름에 학기가 없으면 «그 학기 기간 안»에 게시한 것만, 나중 것부터 (학기 시작 전에 올린 것은 지난 학기 것일 수 있어 저절로 고르지 않는다)
   · 이름에 «다른» 학기가 적힌 것 · 시험 주간처럼 잠깐 쓰는 이름은 빼고 — 사람이 «다시 세기»에서 고를 수는 있다 */
export function pickPubs(pubs, year, term, range){
  const L = (pubs || []).filter(p => p && p.id && p.hasData !== false && !oddTitle(p.title));
  const named = [], open = [];
  L.forEach(p => { const t = titleTerm(p.title); if(t){ if(t.year === Number(year) && t.term === Number(term)) named.push(p); } else open.push(p); });
  const late = l => l.slice().sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || (Number(b.at) || 0) - (Number(a.at) || 0));
  if(named.length) return late(named);
  if(!range) return [];
  return late(open.filter(p => Number(p.at) >= range.from && Number(p.at) <= range.to));
}
export const pickPub = (pubs, year, term, range) => pickPubs(pubs, year, term, range)[0] || null;
