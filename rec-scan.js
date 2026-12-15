/* ═══ 생활기록부 · 성적 증명 — 지난 나학평 원본 읽기 (화면 없음 · 순수 함수만) ═══
   · «🗂 지난 나학평»의 원본(nhpReports · src:'import' · doc.blocks)에서 과목마다 5단계 표시와 시험 점수를 읽어 낸다
   · 원본은 읽기만 한다 — 아무것도 고치거나 저장하지 않는다
   · 읽어 낸 값에는 «어떻게 읽었는지 · 확실한지»(flags)를 함께 붙인다 — 화면에서 사람이 확인하고 굳힌다
   · 옛 표 모양: 맨 윗줄에 «매우 잘함 · 잘함 · 보통 · 부족 · 노력 요함»(5단계) 또는 «잘함 · 보통 · 노력요함»(3단계), 고른 칸에 O */

const sq = s => String(s == null ? '' : s).replace(/\s+/g, '');
const LV = { '매우잘함': 5, '잘함': 4, '보통': 3, '부족': 2, '노력요함': 1 };
const MARK = /^[OoＯ○●◯◎vVㅇ0✓✔√]$/;
const numOf = s => { const t = sq(s).replace(/,/g, '').replace(/점$/, ''); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const cellsOf = r => (r && Array.isArray(r.cells)) ? r.cells : [];

/* 표를 격자로 편다 — 가로로 합친 칸(cs) · 세로로 걸친 칸(rs)을 풀어 줄마다 [{ c0, c1, cell }] (c1 은 끝 다음 자리) */
export function gridOf(rows){
  const out = []; const hold = [];                                      // hold[col] = 위 줄에서 내려와 아직 차지하고 있는 줄 수
  (rows || []).forEach(r => {
    const line = []; let col = 0;
    cellsOf(r).forEach(cell => {
      while(hold[col] > 0) col++;
      const cs = Math.max(1, Math.min(60, Number(cell.cs) || 1)), rs = Math.max(1, Math.min(200, Number(cell.rs) || 1));
      line.push({ c0: col, c1: col + cs, cell });
      if(rs > 1) for(let k = col; k < col + cs; k++) hold[k] = rs;      // 이 줄 몫까지 넣고 아래에서 한 줄씩 뺀다
      col += cs;
    });
    for(let k = 0; k < hold.length; k++) if(hold[k] > 0) hold[k]--;
    out.push(line);
  });
  return out;
}
/* 표 하나에서 5단계 표시를 센다 — { scale:5|3, marks:[5,4,…], blank, odd } · 단계 표가 아니면 null
   · 제목 줄의 «매우 잘함 … 노력 요함» 칸이 차지한 자리를 기준으로, 아래 줄에서 같은 자리에 놓인 표시(O)를 센다
   · 옛 한글 파일은 칸이 제각각 합쳐져 있어 자리(격자)로 맞춘다 */
export function scanLevels(tb){
  const G = gridOf((tb && tb.rows) || []);
  let hi = -1, H = null;
  for(let i = 0; i < Math.min(G.length, 3); i++){ const h = G[i].map(x => ({ c0: x.c0, c1: x.c1, v: LV[sq(x.cell.x)] })).filter(x => x.v); if(h.length >= 3){ hi = i; H = h; break; } }
  if(!H) return null;
  for(let k = 1; k < H.length; k++) if(H[k].c0 !== H[k - 1].c1 || H[k].v >= H[k - 1].v) return null;      // 단계 칸은 높은 단계부터 나란히
  const L0 = H[0].c0, L1 = H[H.length - 1].c1;
  const scale = (H.length === 3 && H[0].v === 4 && H[1].v === 3 && H[2].v === 1) ? 3 : 5;      // 3단계 = 꼭 «잘함 · 보통 · 노력 요함» 세 칸일 때만 (그 밖에는 5단계 값 그대로)
  const at = x => { const mid = (x.c0 + x.c1) / 2; const h = H.find(y => mid > y.c0 && mid < y.c1) || H.find(y => x.c0 >= y.c0 && x.c0 < y.c1); return h ? h.v : 0; };
  const marks = []; let blank = 0, odd = 0;
  G.slice(hi + 1).forEach(line => {
    if(line.filter(x => LV[sq(x.cell.x)]).length >= 3) return;          // 중간에 다시 나온 제목 줄
    const tail = line.filter(x => x.c0 >= L0 && x.c1 <= L1);
    if(!tail.length || tail.some(x => x.c0 === L0 && x.c1 === L1 && H.length > 1)) return;      // 단계 자리를 통째로 합친 줄(설명) · 단계 자리가 없는 줄
    if(line.some(x => x.c0 < L1 && x.c1 > L1) || line.some(x => x.c0 < L0 && x.c1 > L0)) return;  // 단계 자리에 걸쳐 합친 칸
    const on = tail.filter(x => sq(x.cell.x) !== '' || x.cell.mk);
    if(!on.length){ blank++; return; }
    const hit = on.filter(x => x.cell.mk || MARK.test(sq(x.cell.x)));
    const v = hit.length === 1 && on.length === 1 ? at(hit[0]) : 0;
    if(v) marks.push(v); else odd++;
  });
  return { scale, marks, blank, odd };
}
/* 표 하나에서 시험 점수를 읽는다 — { score, avg, how } · 성적 표가 아니면 null
   · «개인점수» 줄의 «총 점수» 칸 · 총 점수 칸이 없고 점수 칸이 하나뿐이면 그 칸 */
export function scanScore(tb){
  const rows = (tb && tb.rows) || [];
  const pi = rows.findIndex(r => /개인/.test(sq((cellsOf(r)[0] || {}).x)));
  if(pi < 1) return null;
  const G = gridOf(rows);                                               // 합친 칸이 있어도 제목과 점수를 같은 자리(격자)로 맞춘다
  const meC0 = G[pi][0].c1;                                             // «개인점수» 칸 다음부터가 점수 자리
  const at = (line, c0) => { const x = (line || []).find(y => y.c0 === c0); return x ? x.cell : null; };
  const me = G[pi].filter(x => x.c0 >= meC0).map(x => ({ c0: x.c0, v: numOf(x.cell.x) }));
  const avI = rows.findIndex((r, i) => i > pi && /평균/.test(sq((cellsOf(r)[0] || {}).x)));
  const hd = G[0].filter(x => x.c0 >= meC0 && /^총/.test(sq(x.cell.x)));
  let c0 = hd.length === 1 ? hd[0].c0 : -1, how = 'total';
  if(c0 >= 0 && !me.some(x => x.c0 === c0)) c0 = -1;                    // 제목의 «총 점수» 자리에 점수 칸이 없으면 믿지 않는다
  if(c0 < 0){ const nums = me.filter(x => x.v != null); if(nums.length === 1){ c0 = nums[0].c0; how = 'single'; } else return { score: null, avg: null, how: 'many', n: nums.length }; }
  const score = (me.find(x => x.c0 === c0) || {}).v; const ac = avI > 0 ? at(G[avI], c0) : null; const avg = ac ? numOf(ac.x) : null;
  if(score == null) return { score: null, avg, how: 'many', n: 0 };
  return { score: (score >= 0 && score <= 100) ? score : null, avg, how: (score < 0 || score > 100) ? 'range' : how };
}
/* 원본 한 장 → 과목 목록 [{ name, teacher, scale, marks, exam, avg, flags:[…] }]
   flags: 'lv3'(3단계 표) · 'odd'(한 줄에 표시가 둘 이상이거나 알 수 없는 표시) · 'blank'(표시 없는 줄) · 'many'(총 점수 없이 점수 칸이 여럿) · 'range'(0~100 밖) · 'none'(읽을 것이 없음 — 서술만) */
export function scanDoc(doc){
  const out = [];
  ((doc && doc.blocks) || []).forEach(b => {
    if(!b || b.k !== 'subj') return;
    const h = b.h || {}; const marks = []; let scale = 0, blank = 0, odd = 0, exam = null, avg = null; const flags = new Set(); let exams = 0;
    (b.tables || []).forEach(tb => {
      const L = scanLevels(tb);
      if(L){ if(L.marks.length || !scale) scale = scale && scale !== L.scale && L.marks.length && marks.length ? -1 : (L.marks.length ? L.scale : scale || L.scale);
        L.marks.forEach(m => marks.push(m)); blank += L.blank; odd += L.odd; return; }
      const S = scanScore(tb);
      if(S){ exams++; if(S.how === 'many' || S.how === 'range') flags.add(S.how); if(S.score != null && exam == null){ exam = S.score; avg = S.avg; } }
    });
    if(scale === -1){ flags.add('mixed'); scale = 5; }
    if(scale === 3 && marks.length) flags.add('lv3');
    if(odd) flags.add('odd'); if(blank && marks.length) flags.add('blank'); if(exams > 1) flags.add('exams');
    if(!marks.length && exam == null && !flags.has('many')) flags.add('none');
    out.push({ id: b.id || '', name: String(h.name || '').trim(), teacher: String(h.teacher || '').trim(), scale: scale || 0, marks, exam, avg, flags: Array.from(flags) });
  });
  return out;
}
