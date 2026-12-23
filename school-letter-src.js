/* ═══════════════════════════════════════════════════════════════
   📰 school-letter-src.js (v300) — 가정통신문에 «학사일정 · 마감된 수행성 경비»를 가져오는 부품 (읽기만)
   · 학부모 공유 링크(academic.html buildSnapshot)와 같은 기준: 교사용 일정 · 교사만 쉬는 날 · 교사 메모(memo · dayMemos)는 읽어도 넘기지 않는다
   · 기관도 거른다: 그 기관 일정 + 두 기관 공통만
   · 수행성 경비는 «마감된 학기»(expenseLocks · locked)만. 학생 이름 · 금액 · 계좌는 가져오지 않는다 — 학부모 안내 링크만
   ═══════════════════════════════════════════════════════════════ */
import { getDocs, collection, query, where } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const okD = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const add = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const orgsOf = e => Array.isArray(e.orgs) && e.orgs.length ? e.orgs : [(e.org === 'both' || e.org === 'all') ? 'all' : (e.org || 'daniel')];
const WD = '일월화수목금토';
/* 대상 글: 5 · 6 · 7학년 → «5~7학년» · 부서는 이름 그대로 */
export function whoOf(e){
  if(!e.scope || e.scope === 'all' || !(e.targets || []).length) return '';
  const T = e.targets.map(String), g = T.filter(t => /^\d+\s*(학년|세)$/.test(t)), etc = T.filter(t => !g.includes(t)), out = [...etc];
  for(const u of ['학년', '세']){ const n = [...new Set(g.filter(t => t.endsWith(u)).map(t => parseInt(t, 10)))].sort((a, b) => a - b), R = []; n.forEach(x => { const l = R[R.length - 1]; if(l && x === l[1] + 1) l[1] = x; else R.push([x, x]); }); if(R.length) out.push(R.map(([a, b]) => a === b ? a : b === a + 1 ? `${a} · ${b}` : `${a}~${b}`).join(' · ') + u); }
  return out.join(' · ');
}
const sigOf = r => [r.type, r.title, r.start, r.end, r.time, r.who, r.note].join('|');
/* 학사일정 원본 → 통신문에 넣을 모양. 순수 계산(시험하기 쉽게) */
export function normalize(events, holidays, org, from, to){
  const out = [], S = v => String(v ?? '').trim();
  for(const e of events){
    const a = e.startDate || e.date || '', b = e.endDate || a;
    if(!okD(a) || !okD(b) || b < from || a > to || e.deleted || e.trashed) continue;
    if((e.audience || 'both') === 'teacher' || e.kind === 'staff' || e.category === 'teacher') continue;      // 교사 일정
    const o = orgsOf(e); if(!o.includes(org) && !o.includes('all')) continue;
    const off = e.category === 'closed' || e.category === 'break', rep = Array.isArray(e.weekdays) && e.weekdays.length > 0 && b > add(a, 6) || (e.skipDates || []).length > 0;
    const r = { id: 'e_' + e.id, type: off ? 'off' : 'event', title: S(e.title).slice(0, 80), start: a, end: b > a ? b : '', time: /^\d\d:\d\d$/.test(e.startTime || '') ? e.startTime : '', who: whoOf(e), note: S(e.subtitle).slice(0, 300), cat: e.category || 'event',
      rep: rep ? (e.weekdays || []).slice().sort().map(d => WD[d]).join(' · ') : '' };
    if(!r.title) continue; r.pick = !r.rep && !['worship', 'admin'].includes(r.cat); r.sig = sigOf(r); out.push(r);
  }
  const H = holidays.filter(h => okD(h.date) && h.date >= from && h.date <= to && h.src !== 'academic' && (h.who || 'all') !== 'staff' && ((h.org || 'all') === 'all' || h.org === org) && S(h.name)).sort((p, q) => p.date < q.date ? -1 : 1);
  const G = []; for(const h of H){ const l = G.find(g => g.name === S(h.name) && (g.b === h.date || add(g.b, 1) === h.date)); if(l) l.b = h.date; else G.push({ name: S(h.name), a: h.date, b: h.date }); }      // 이어진 같은 이름은 한 덩어리로
  for(const g of G){ if(out.some(r => r.type === 'off' && r.title === g.name && r.start <= g.a && (r.end || r.start) >= g.b)) continue;
    const r = { id: `h_${g.name}_${g.a}`, type: 'off', title: g.name.slice(0, 80), start: g.a, end: g.b > g.a ? g.b : '', time: '', who: '', note: '', cat: 'holiday', rep: '', pick: true }; r.sig = sigOf(r); out.push(r); }
  return out.sort((p, q) => p.start < q.start ? -1 : p.start > q.start ? 1 : p.title < q.title ? -1 : 1);
}
export async function academic(db, org, from, to){
  const [ev, ho] = await Promise.all([getDocs(query(collection(db, 'academicEvents'), where('startDate', '>=', add(from, -200)), where('startDate', '<=', to))), getDocs(query(collection(db, 'holidays'), where('date', '>=', from), where('date', '<=', to)))]);
  return normalize(ev.docs.map(d => ({ ...d.data(), id: d.id })), ho.docs.map(d => d.data()), org, from, to);
}
export async function terms(db, org){
  const q = await getDocs(collection(db, 'terms'));
  return q.docs.map(d => d.data()).filter(t => (t.org || 'daniel') === org && okD(t.start) && okD(t.end)).map(t => ({ key: `${t.year}-${t.term}`, label: `${t.year}년 ${t.term}학기`, start: t.start, end: t.end })).sort((a, b) => a.start < b.start ? 1 : -1);
}
/* 마감된 학기 — 새 학기부터 */
export async function closedSems(db, org){
  const q = await getDocs(collection(db, 'expenseLocks')), out = [];
  q.forEach(d => { const v = d.data(), s = String(v.semester || ''); if(v.org !== org || v.locked !== true || !/^\d{4}-\d$/.test(s) || d.id !== `${org}__${s}`) return; const [y, t] = s.split('-'); out.push({ key: s, label: `${y}년 ${t}학기`, at: v.lockedAt && v.lockedAt.toMillis ? v.lockedAt.toMillis() : 0 }); });
  return out.sort((a, b) => a.key < b.key ? 1 : -1);
}
