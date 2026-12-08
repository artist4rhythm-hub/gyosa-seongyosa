/* ═══════════════════════════════════════════════════════════
   📊 minutes-table.js — 회의록 표 고치기 (v251 · Numbers처럼)
   · 칸을 끌어 여러 칸 고르기(또는 Shift+누르기) → 아래 작은 단추 줄: 칸 합치기 · 나누기 · 색 · 굵게 · 맞춤 · 번호 · 복사 · 지우기 · 되돌리기
   · 위 · 왼쪽 손잡이: 누르면 그 줄 · 칸 고르기(넣기 · 빼기), 끌면 통째로 옮기기
   · 고른 칸 복사 → 엑셀 · Numbers · 다른 표에 붙여넣기 / 거기서 여러 칸을 복사해 고른 자리부터 붙여넣기 (모자라면 줄 · 칸이 늘어남)
   · 칸 안 번호 정리: «1. » 줄에서 Enter → 다음 번호, Tab → 한 단 들여 «1) » → «(1) », Shift+Tab → 내어쓰기
   · 시간표 표: 시작 시각 + 줄마다 «몇 분» → 시각은 저절로 («몇 분» 칸은 고칠 때만 보이고 저장 · 인쇄에는 없음)
   저장 모양은 예전 그대로 — 깨끗한 <table>(합친 칸 · 칸 색 · 굵기 · 맞춤) 한 덩어리. 고른 표시 · 손잡이 · «몇 분» 칸은 저장되지 않는다.
   ═══════════════════════════════════════════════════════════ */
import { sanitizeInline, sanitizeTableHTML } from './minutes-files.js';

const COLORS = [['#FFF59D', '노랑'], ['#FDE2C4', '주황'], ['#D4E9E2', '초록'], ['#DBEAFE', '파랑'], ['#FCE7F3', '분홍'], ['#E5E7EB', '회색'], ['', '색 없음']];
const MAX_R = 400, MAX_C = 60, IND = '　';
let HK = { dirty(){}, toast(){} };
let SEL = null;      // { ob, tbl, a:{r,c}, r0, c0, r1, c1, whole:''|'row'|'col' }
let DRAG = null, BAR = null, FORCE_COPY = false, READY = false;
const UNDO = new WeakMap();

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tblOf = ob => ob && ob.querySelector('.ob-c table');
const isHead = tr => !!(tr && tr.cells.length && [...tr.cells].every(c => c.tagName === 'TH'));      // 머리 줄 = 모든 칸이 머리 칸 (줄마다 첫 칸만 머리 칸인 표는 보통 줄)
const mk = tag => { const c = document.createElement(tag); c.setAttribute('contenteditable', 'true'); return c; };

/* ── 표의 «칸 자리» — 합친 칸까지 헤아린 격자 ── */
export function grid(tbl){
  const at = [], pos = new Map(), rows = [...tbl.rows];
  rows.forEach((tr, r) => {
    at[r] = at[r] || []; let c = 0;
    [...tr.cells].forEach(cell => {
      while(at[r][c]) c++;
      const rs = Math.max(1, Math.min(cell.rowSpan || 1, rows.length - r)), cs = Math.max(1, cell.colSpan || 1);
      pos.set(cell, { r, c, rs, cs });
      for(let i = 0; i < rs; i++){ at[r + i] = at[r + i] || []; for(let j = 0; j < cs; j++) at[r + i][c + j] = cell; }
      c += cs;
    });
  });
  const C = Math.max(0, ...at.map(a => a.length));
  return { at, pos, rows, R: rows.length, C };
}
function expand(g, a, b){
  let r0 = Math.min(a.r, b.r), r1 = Math.max(a.r, b.r), c0 = Math.min(a.c, b.c), c1 = Math.max(a.c, b.c), ch = true;
  r1 = Math.min(r1, g.R - 1); c1 = Math.min(c1, g.C - 1);
  while(ch){ ch = false;
    for(let r = r0; r <= r1; r++) for(let c = c0; c <= c1; c++){
      const cell = g.at[r] && g.at[r][c]; if(!cell) continue; const p = g.pos.get(cell);
      if(p.r < r0){ r0 = p.r; ch = true; } if(p.c < c0){ c0 = p.c; ch = true; }
      if(p.r + p.rs - 1 > r1){ r1 = p.r + p.rs - 1; ch = true; } if(p.c + p.cs - 1 > c1){ c1 = p.c + p.cs - 1; ch = true; }
    } }
  return { r0, c0, r1, c1 };
}
function cellsIn(g, s){
  const out = [];
  for(let r = s.r0; r <= s.r1; r++) for(let c = s.c0; c <= s.c1; c++){ const cell = g.at[r] && g.at[r][c]; if(cell && !out.includes(cell)) out.push(cell); }
  return out;
}
const selCells = () => SEL ? cellsIn(grid(SEL.tbl), SEL) : [];
const selMulti = () => !!SEL && (SEL.r0 !== SEL.r1 || SEL.c0 !== SEL.c1 || !!SEL.whole);

/* ── 고르기 ── */
function setSel(ob, a, b, whole){
  const tbl = tblOf(ob); if(!tbl) return;
  const g = grid(tbl); if(!g.R || !g.C) return;
  const s = expand(g, a, b);
  SEL = { ob, tbl, a, ...s, whole: whole || '' };
  paint();
}
export function clearSel(){ if(!SEL) return; SEL = null; paint(); }
function paint(){
  document.querySelectorAll('.ob-c .tsel').forEach(c => c.classList.remove('tsel'));
  document.querySelectorAll('.tb-h.on').forEach(h => h.classList.remove('on'));
  if(SEL && !SEL.tbl.isConnected) SEL = null;
  if(SEL){
    const g = grid(SEL.tbl);
    if(selMulti()) cellsIn(g, SEL).forEach(c => c.classList.add('tsel'));
    const w = SEL.tbl.parentElement;
    if(w && w.classList.contains('tb-wrap')){
      w.querySelectorAll('.tb-hc .tb-h').forEach(h => { const i = +h.dataset.i; if(SEL.whole === 'col' && i >= SEL.c0 && i <= SEL.c1) h.classList.add('on'); });
      w.querySelectorAll('.tb-hr .tb-h').forEach(h => { const i = +h.dataset.i; if(SEL.whole === 'row' && i >= SEL.r0 && i <= SEL.r1) h.classList.add('on'); });
    }
  }
  bar();
}

/* 모양 바로잡기 — 남은 줄보다 긴 합친 칸은 줄이고, 칸이 모자란 줄은 빈 칸으로 채운다 (표 모양을 바꾸는 일을 하기 직전에만 · 손대지 않은 표는 그대로) */
function normalize(tbl){
  let g = grid(tbl);
  g.pos.forEach((p, cell) => { if((cell.rowSpan || 1) !== p.rs) cell.rowSpan = p.rs; });
  for(let r = 0; r < g.R; r++){ const have = (g.at[r] || []).length; let miss = 0; for(let c = 0; c < g.C; c++) if(!(g.at[r] && g.at[r][c])) miss++;
    if(miss && have + 0 <= g.C){ const head = isHead(g.rows[r]) && g.rows[r].cells.length; for(let c = 0; c < g.C; c++){ if(g.at[r] && g.at[r][c]) continue; const n = mk(head ? 'th' : 'td'); const ref = [...g.rows[r].cells].find(x => g.pos.has(x) && g.pos.get(x).c > c); g.rows[r].insertBefore(n, ref || null); } } }
}
/* ── 되돌리기 (표마다 20번) — 표 모양 · 서식을 바꾼 것만. 그 뒤에 글을 치면 되돌릴 것을 비운다 (친 글이 함께 사라지지 않게) ── */
function snap(ob){
  const tbl = tblOf(ob); if(!tbl) return;
  tbl.querySelectorAll('.tb-mm input').forEach(i => i.setAttribute('value', i.value));
  const st = UNDO.get(ob) || []; st.push(tbl.innerHTML); if(st.length > 20) st.shift(); UNDO.set(ob, st);
  ob._tbOp = true;
  normalize(tbl);
}
function typed(ob){ ob._tbOp = false; const st = UNDO.get(ob); if(st && st.length){ UNDO.set(ob, []); const u = BAR && SEL && SEL.ob === ob && BAR.querySelector('[data-tb="undo"]'); if(u) u.disabled = true; } }
function undo(ob){
  const st = UNDO.get(ob), tbl = tblOf(ob); if(!st || !st.length || !tbl) return false;
  tbl.innerHTML = st.pop(); tbl.querySelectorAll('.tsel').forEach(c => c.classList.remove('tsel'));
  ob._tbOp = st.length > 0;
  const keep = SEL && SEL.ob === ob ? { r: SEL.r0, c: SEL.c0 } : null; SEL = null; after(ob);
  if(keep){ const g = grid(tbl); const q = { r: Math.min(keep.r, g.R - 1), c: Math.min(keep.c, g.C - 1) }; setSel(ob, q, q); }      // 단추 줄을 남겨 이어서 되돌릴 수 있게
  return true;
}
function after(ob){ ttSync(ob); ttRecalc(ob); layout(ob); paint(); HK.dirty(); }

/* ── 줄 · 칸 넣기 · 빼기 · 옮기기 ── */
function insertRow(tbl, at){
  const g = grid(tbl); if(g.R >= MAX_R) return false;
  const tr = document.createElement('tr'), seen = new Set();
  for(let c = 0; c < g.C; c++){
    const up = at > 0 ? g.at[at - 1][c] : null, dn = at < g.R ? g.at[at][c] : null;
    if(up && up === dn){ if(!seen.has(up)){ seen.add(up); up.rowSpan = g.pos.get(up).rs + 1; } continue; }
    tr.appendChild(mk('td'));
  }
  const par = g.rows.length ? g.rows[Math.min(at, g.R - 1)].parentElement : tbl;
  par.insertBefore(tr, g.rows[at] || null);
  return true;
}
function insertCol(tbl, at){
  const g = grid(tbl); if(g.C >= MAX_C) return false;
  const seen = new Set();
  for(let r = 0; r < g.R; r++){
    const lf = at > 0 ? g.at[r][at - 1] : null, rt = at < g.C ? g.at[r][at] : null;
    if(lf && lf === rt){ if(!seen.has(lf)){ seen.add(lf); lf.colSpan = g.pos.get(lf).cs + 1; } continue; }
    const c = mk(isHead(g.rows[r]) ? 'th' : 'td');
    const ref = [...g.rows[r].cells].find(x => g.pos.get(x).c >= at);
    g.rows[r].insertBefore(c, ref || null);
  }
  return true;
}
function deleteRow(tbl, r){
  const g = grid(tbl); if(g.R <= 1 || r < 0 || r >= g.R) return false;
  const done = new Set();
  for(let c = 0; c < g.C; c++){
    const cell = g.at[r][c]; if(!cell || done.has(cell)) continue; done.add(cell);
    const p = g.pos.get(cell);
    if(p.r < r) cell.rowSpan = p.rs - 1;
    else if(p.rs > 1){ cell.rowSpan = p.rs - 1; const nx = g.rows[r + 1]; const ref = [...nx.cells].find(x => g.pos.get(x).c > p.c); nx.insertBefore(cell, ref || null); }
  }
  g.rows[r].remove(); return true;
}
function deleteCol(tbl, c){
  const g = grid(tbl); if(g.C <= 1 || c < 0 || c >= g.C) return false;
  const done = new Set();
  for(let r = 0; r < g.R; r++){
    const cell = g.at[r][c]; if(!cell || done.has(cell)) continue; done.add(cell);
    const p = g.pos.get(cell);
    if(p.cs > 1) cell.colSpan = p.cs - 1; else cell.remove();
  }
  return true;
}
function rowClean(g, r){ for(let c = 0; c < g.C; c++){ const cell = g.at[r][c]; if(!cell) continue; const p = g.pos.get(cell); if(p.r !== r || p.rs !== 1) return false; } return true; }
function colClean(g, c){ for(let r = 0; r < g.R; r++){ const cell = g.at[r][c]; if(!cell) continue; const p = g.pos.get(cell); if(p.c !== c || p.cs !== 1) return false; } return true; }
const rowEdge = (g, i) => { if(i <= 0 || i >= g.R) return true; for(let c = 0; c < g.C; c++) if(g.at[i - 1][c] && g.at[i - 1][c] === g.at[i][c]) return false; return true; };
const colEdge = (g, i) => { if(i <= 0 || i >= g.C) return true; for(let r = 0; r < g.R; r++) if(g.at[r][i - 1] && g.at[r][i - 1] === g.at[r][i]) return false; return true; };
function moveRow(ob, from, to){
  const tbl = tblOf(ob), g = grid(tbl);
  if(to === from || to === from + 1) return false;
  if(isHead(g.rows[from])){ HK.toast('머리 줄은 옮길 수 없어요', 'err'); return false; }
  if(to === 0 && isHead(g.rows[0])){ HK.toast('머리 줄 위로는 옮길 수 없어요', 'err'); return false; }
  if(!rowClean(g, from) || !rowEdge(g, to)){ HK.toast('합친 칸이 걸쳐 있어 옮길 수 없어요 — 먼저 «칸 나누기»를 해 주세요', 'err'); return false; }
  snap(ob);
  g.rows[from].parentElement.insertBefore(g.rows[from], g.rows[to] || null);
  const nr = to > from ? to - 1 : to; after(ob);
  setSel(ob, { r: nr, c: 0 }, { r: nr, c: grid(tbl).C - 1 }, 'row'); return true;
}
function moveCol(ob, from, to){
  const tbl = tblOf(ob), g = grid(tbl), tt = ttCols(tbl);
  if(to === from || to === from + 1) return false;
  if(tt && (from === tt.tc || from === tt.mc || to === tt.mc)){ HK.toast('«시간» · «몇 분» 칸은 자리를 옮길 수 없어요', 'err'); return false; }
  if(!colClean(g, from) || !colEdge(g, to)){ HK.toast('합친 칸이 걸쳐 있어 옮길 수 없어요 — 먼저 «칸 나누기»를 해 주세요', 'err'); return false; }
  snap(ob);
  const done = new Set();
  for(let r = 0; r < g.R; r++){
    const cell = g.at[r][from]; if(!cell || done.has(cell)) continue; done.add(cell);
    const row = g.rows[g.pos.get(cell).r];
    const ref = [...row.cells].find(x => x !== cell && g.pos.get(x).c >= to);
    row.insertBefore(cell, ref || null);
  }
  const nc = to > from ? to - 1 : to; after(ob);
  setSel(ob, { r: 0, c: nc }, { r: grid(tbl).R - 1, c: nc }, 'col'); return true;
}

/* ── 합치기 · 나누기 ── */
function merge(ob){
  { const g0 = grid(SEL.tbl), c0 = cellsIn(g0, SEL); if(c0.length < 2) return;
    if(c0.some(c => c.dataset.tt)){ HK.toast('«시간» · «몇 분» 칸은 합칠 수 없어요', 'err'); return; } }
  snap(ob);
  const g = grid(SEL.tbl), cells = cellsIn(g, SEL);
  const tl = g.at[SEL.r0] && g.at[SEL.r0][SEL.c0]; if(!tl) return;
  const parts = cells.map(c => c.innerHTML.replace(/(<br\s*\/?>\s*)+$/i, '')).filter(h => h.replace(/<[^>]+>|&nbsp;|\s/g, ''));
  tl.innerHTML = parts.join('<br>');
  cells.forEach(c => { if(c !== tl) c.remove(); });
  tl.colSpan = SEL.c1 - SEL.c0 + 1; tl.rowSpan = SEL.r1 - SEL.r0 + 1;
  const a = { r: SEL.r0, c: SEL.c0 }; after(ob); setSel(ob, a, a);
}
function split(ob){
  const g = grid(SEL.tbl), cells = cellsIn(g, SEL).filter(c => { const p = g.pos.get(c); return p.rs > 1 || p.cs > 1; });
  if(!cells.length) return;
  snap(ob);
  const box = { r0: SEL.r0, c0: SEL.c0, r1: SEL.r1, c1: SEL.c1 };
  cells.forEach(cell => {
    const p = g.pos.get(cell); cell.colSpan = 1; cell.rowSpan = 1;
    for(let r = p.r; r < p.r + p.rs; r++) for(let c = p.c; c < p.c + p.cs; c++){
      if(r === p.r && c === p.c) continue;
      const row = g.rows[r]; if(!row) continue;
      const n = mk(cell.tagName === 'TH' && r === p.r ? 'th' : 'td');
      const ref = [...row.cells].find(x => g.pos.has(x) && g.pos.get(x).c > c);
      row.insertBefore(n, ref || null);
    }
  });
  after(ob); setSel(ob, { r: box.r0, c: box.c0 }, { r: box.r1, c: box.c1 });
}

/* ── 서식 ── */
function styleSet(cell, k, v){ if(v) cell.style[k] = v; else cell.style[k] = ''; if(!cell.getAttribute('style')) cell.removeAttribute('style'); }
function fmt(ob, what, v){
  const cells = selCells(); if(!cells.length) return;
  if(what === 'bold' && !selMulti()){
    const s = getSelection();
    if(s.rangeCount && !s.isCollapsed && cells[0].contains(s.anchorNode)){ document.execCommand('bold'); HK.dirty(); return; }   // 칸 안에서 글자를 골랐으면 그 글자만
  }
  snap(ob);
  if(what === 'color') cells.forEach(c => styleSet(c, 'backgroundColor', v));
  if(what === 'bold'){ const on = cells.every(c => /font-weight\s*:\s*(bold|[6-9]00)/i.test(c.getAttribute('style') || '')); cells.forEach(c => styleSet(c, 'fontWeight', on ? '' : '700')); }
  if(what === 'align'){ const cur = cells[0].style.textAlign || ''; const nx = cur === '' ? 'center' : cur === 'center' ? 'right' : ''; cells.forEach(c => styleSet(c, 'textAlign', nx)); }
  if(what === 'clear') cells.forEach(c => { if(!c.dataset.tt) c.innerHTML = ''; });
  after(ob);
}

/* ── 복사 · 붙여넣기 ── */
function cellText(cell){
  const d = cell.cloneNode(true); d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
  return d.textContent.replace(/ /g, ' ').replace(/\n+$/, '');
}
function copyData(){
  const g = grid(SEL.tbl), tt = ttCols(SEL.tbl), rowsT = []; let html = '<table>';
  for(let r = SEL.r0; r <= SEL.r1; r++){
    const line = []; html += '<tr>';
    for(let c = SEL.c0; c <= SEL.c1; c++){
      if(tt && c === tt.mc) continue;                                   // «몇 분» 칸은 화면에만 있는 칸
      const cell = g.at[r] && g.at[r][c], p = cell && g.pos.get(cell);
      if(!cell || p.r !== r || p.c !== c){ line.push(''); continue; }
      const t = cellText(cell); line.push(/[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t);
      const tag = cell.tagName === 'TH' ? 'th' : 'td', st = cell.getAttribute('style');
      html += `<${tag}${p.cs > 1 ? ` colspan="${p.cs}"` : ''}${p.rs > 1 ? ` rowspan="${p.rs}"` : ''}${st ? ` style="${esc(st)}"` : ''}>${sanitizeInline(cell.innerHTML)}</${tag}>`;
    }
    rowsT.push(line.join('\t')); html += '</tr>';
  }
  return { text: rowsT.join('\n'), html: html + '</table>' };
}
function onCopy(e){
  if(!SEL || !SEL.tbl.isConnected) return;
  if(!FORCE_COPY){ if(!selMulti()) return; const s = getSelection(); if(s && !s.isCollapsed) return; const ae = document.activeElement; if(ae && ae !== document.body && !SEL.ob.contains(ae)) return; if(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return; }
  const d = copyData(); e.clipboardData.setData('text/plain', d.text); e.clipboardData.setData('text/html', d.html); e.preventDefault();
  if(e.type === 'cut') fmt(SEL.ob, 'clear');
}
function doCopy(){
  if(!SEL) return;
  FORCE_COPY = true; let ok = false;
  try{ ok = document.execCommand('copy'); }catch(_){ }
  FORCE_COPY = false;
  if(!ok && navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(copyData().text).then(() => HK.toast('복사했어요', 'ok'), () => HK.toast('복사하지 못했어요 — Ctrl+C(⌘C)를 눌러 주세요', 'err')); return; }
  HK.toast(ok ? `${selCells().length}칸을 복사했어요 — 다른 칸이나 엑셀 · Numbers에 붙여 넣으세요` : '복사하지 못했어요 — Ctrl+C(⌘C)를 눌러 주세요', ok ? 'ok' : 'err');
}
function parseTsv(text){
  const out = []; let row = [], cur = '', q = false; const s = String(text || '').replace(/\r\n?/g, '\n');
  for(let i = 0; i < s.length; i++){
    const ch = s[i];
    if(q){ if(ch === '"'){ if(s[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if(ch === '"' && cur === ''){ q = true; continue; }
    if(ch === '\t'){ row.push(cur); cur = ''; continue; }
    if(ch === '\n'){ row.push(cur); out.push(row); row = []; cur = ''; continue; }
    cur += ch;
  }
  if(cur !== '' || row.length) { row.push(cur); out.push(row); }
  while(out.length && out[out.length - 1].every(x => x === '')) out.pop();
  return out.map(r => r.map(t => ({ h: esc(t).replace(/\n/g, '<br>') })));
}
function matrixFromTable(html){
  const d = document.createElement('div'); d.innerHTML = html; const t = d.querySelector('table'); if(!t) return [];
  const g = grid(t), out = [];
  for(let r = 0; r < g.R; r++){ const line = []; for(let c = 0; c < g.C; c++){ const cell = g.at[r][c], p = cell && g.pos.get(cell);
    line.push(cell && p.r === r && p.c === c ? { h: cell.innerHTML, st: cell.getAttribute('style') || '' } : { h: '', skip: !!cell }); } out.push(line); }
  return out;
}
function applyMatrix(ob, m){
  const tbl = tblOf(ob); if(!tbl || !m.length || !SEL) return;
  const cols = Math.max(...m.map(r => r.length)); if(!cols) return;
  snap(ob);
  const r0 = SEL.r0, c0 = SEL.c0;
  if(m.length === 1 && cols === 1 && selMulti()){                        // 한 칸을 복사해 여러 칸에 — 모두 같은 값으로
    selCells().forEach(c => { if(!c.dataset.tt){ c.innerHTML = m[0][0].h; if(m[0][0].st != null && m[0][0].st !== '') c.setAttribute('style', m[0][0].st); } });
    after(ob); return;
  }
  let g = grid(tbl), grew = 0;
  const tt0 = ttCols(tbl);
  // «몇 분» 칸은 화면에만 있는 칸 — 붙일 때 건너뛴다 (시간표에서 복사한 것을 시간표에 그대로 붙일 수 있게)
  const colOf = j => { let c = c0 + j; if(tt0 && c0 <= tt0.mc && c >= tt0.mc) c++; return c; };
  while(r0 + m.length > g.R && g.R < MAX_R){ insertRow(tbl, g.R); g = grid(tbl); grew++; }
  while(colOf(cols - 1) >= g.C && g.C < MAX_C){ insertCol(tbl, g.C); g = grid(tbl); grew++; }
  ttSync(ob); g = grid(tbl);
  let n = 0;
  m.forEach((line, i) => line.forEach((v, j) => {
    if(v.skip) return;
    const r = r0 + i, c = colOf(j), cell = g.at[r] && g.at[r][c]; if(!cell) return;
    const p = g.pos.get(cell); if(p.r !== r || p.c !== c || cell.dataset.tt) return;
    cell.innerHTML = v.h; n++;
    if(v.st != null){ if(v.st) cell.setAttribute('style', v.st); else cell.removeAttribute('style'); }
  }));
  after(ob);
  setSel(ob, { r: r0, c: c0 }, { r: Math.min(g.R - 1, r0 + m.length - 1), c: Math.min(g.C - 1, colOf(cols - 1)) });
  HK.toast(`${n}칸에 붙였어요${grew ? ' — 모자란 줄 · 칸을 늘렸어요' : ''}`, 'ok');
}
function onPaste(e){
  if(e.target && e.target.closest && e.target.closest('.tb-mm')){ e.stopPropagation(); return; }
  const t = e.target && e.target.closest ? e.target.closest('.ob-c td, .ob-c th') : null;
  const multi = selMulti() && SEL.tbl.isConnected;
  if(!t && !(multi && (!document.activeElement || document.activeElement === document.body || SEL.ob.contains(document.activeElement)))) return;
  const ob = t ? t.closest('.ob') : SEL.ob; if(!ob || !ob._tb) return;
  const cd = e.clipboardData; if(!cd) return;
  const html = cd.getData('text/html') || '', text = cd.getData('text/plain') || '';
  const isTbl = /<table/i.test(html) && (html.match(/<t[dh][\s>]/gi) || []).length > 1;
  const isTsv = /\t/.test(text.replace(/\s+$/, ''));
  if(!isTbl && !isTsv && !multi) return;                                   // 한 칸에 글 붙이기는 예전 그대로 (편집기가 처리)
  if(!text && !isTbl) return;
  e.preventDefault(); e.stopPropagation();
  if(t && (!SEL || SEL.ob !== ob || !selMulti())){ const p = grid(tblOf(ob)).pos.get(t); if(p) setSel(ob, { r: p.r, c: p.c }, { r: p.r, c: p.c }); }
  if(!SEL) return;
  if(isTbl) sanitizeTableHTML(html).then(h => { const m = h ? matrixFromTable(h) : parseTsv(text); if(m.length && SEL && SEL.ob === ob) applyMatrix(ob, m); });
  else applyMatrix(ob, parseTsv(text));
}

/* ── 칸 안 번호 정리 — «1. » → «1) » → «(1) » (들여쓰기는 전각 빈칸) ── */
const NUM_RE = new RegExp('^(' + IND + '*)(?:(\\d{1,3})\\.|(\\d{1,3})\\)|\\((\\d{1,3})\\))(?:\\s|&nbsp;)');
function numOf(lineHtml){
  const m = NUM_RE.exec(lineHtml); if(!m) return null;
  const typ = m[2] != null ? 1 : m[3] != null ? 2 : 3;
  return { lv: typ, n: +(m[2] || m[3] || m[4]), len: m[0].length, rest: lineHtml.slice(m[0].length) };
}
const numMark = (lv, n) => IND.repeat(lv - 1) + (lv === 1 ? `${n}.` : lv === 2 ? `${n})` : `(${n})`) + '&nbsp;';      // 끝의 빈칸은 줄 끝에서도 사라지지 않게 (저장할 때 보통 빈칸이 된다)
function cellLines(cell){ return cell.innerHTML.replace(/<br\s*\/?>\s*$/i, '').split(/<br\s*\/?>/i); }
function caretLine(cell){
  const s = getSelection(); if(!s.rangeCount || !cell.contains(s.anchorNode)) return -1;
  const r = document.createRange(); r.selectNodeContents(cell); r.setEnd(s.anchorNode, s.anchorOffset);
  return r.cloneContents().querySelectorAll('br').length;
}
function atLineEnd(cell){
  const s = getSelection(); if(!s.rangeCount || !s.isCollapsed) return false;
  const r = document.createRange(); r.selectNodeContents(cell); r.setStart(s.anchorNode, s.anchorOffset);
  const f = r.cloneContents(); const first = f.firstChild;
  if(!first) return true;
  const d = document.createElement('div'); d.appendChild(f);
  return /^(<br\s*\/?>|$)/i.test(d.innerHTML.replace(/^(<\/?(b|i|u|mark|span)[^>]*>)+/i, ''));
}
function setLines(cell, lines, li){
  cell.innerHTML = lines.join('<br>');
  let n = 0, node = null;                                                // li 번째 줄 끝에 커서
  for(const ch of [...cell.childNodes]){ if(ch.nodeName === 'BR'){ if(n === li){ node = ch; break; } n++; } }
  const r = document.createRange();
  if(node) r.setStartBefore(node); else { r.selectNodeContents(cell); r.collapse(false); }
  r.collapse(true); cell.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function nextNum(lines, li, lv){                                         // li 줄 위쪽에서 같은 단의 마지막 번호 + 1
  for(let i = li - 1; i >= 0; i--){ const x = numOf(lines[i]); if(!x) break; if(x.lv === lv) return x.n + 1; if(x.lv < lv) break; }
  return 1;
}
function numKey(e, cell){
  if(cell.dataset.tt) return false;
  const li = caretLine(cell); if(li < 0) return false;
  const lines = cellLines(cell), cur = numOf(lines[li] || ''); if(!cur) return false;
  if(cur.n !== 1 && !(li > 0 && numOf(lines[li - 1]))) return false;      // «12. 9 행사»처럼 숫자로 시작할 뿐인 줄은 번호 줄로 보지 않는다 (1번이거나 윗줄이 번호 줄일 때만)
  if(e.key === 'Tab'){
    const lv = Math.max(1, Math.min(3, cur.lv + (e.shiftKey ? -1 : 1))); if(lv === cur.lv) return !e.shiftKey;      // 맨 앞 단의 Shift+Tab은 예전처럼 앞 칸으로
    lines[li] = numMark(lv, nextNum(lines, li, lv)) + cur.rest; setLines(cell, lines, li); return true;
  }
  if(e.key === 'Enter' && !e.shiftKey){
    if(!cur.rest.replace(/<[^>]+>|&nbsp;|\s/g, '')){                      // 번호만 있는 빈 줄에서 Enter — 번호 끝
      if(cur.lv > 1) lines[li] = numMark(cur.lv - 1, nextNum(lines, li, cur.lv - 1)); else lines[li] = '';
      setLines(cell, lines, li); return true;
    }
    if(!atLineEnd(cell)) return false;                                   // 줄 가운데에서는 보통 줄바꿈
    lines.splice(li + 1, 0, numMark(cur.lv, cur.n + 1));
    for(let i = li + 2; i < lines.length; i++){ const x = numOf(lines[i]); if(!x || x.lv < cur.lv) break; if(x.lv === cur.lv) lines[i] = numMark(x.lv, x.n + 1) + x.rest; }   // 뒤따르는 같은 단 번호 밀기
    setLines(cell, lines, li + 1); return true;
  }
  return false;
}
function numToggle(ob){
  const cells = selCells(); if(!cells.length) return;
  snap(ob);
  if(!selMulti()){
    const cell = cells[0]; if(cell.dataset.tt){ UNDO.get(ob).pop(); return; } let li = caretLine(cell); const lines = cellLines(cell); if(li < 0) li = lines.length - 1;
    const cur = numOf(lines[li] || '');
    lines[li] = cur ? cur.rest : numMark(1, nextNum(lines, li, 1)) + (lines[li] || '');
    setLines(cell, lines, li);
  } else {
    cells.forEach(cell => { if(cell.dataset.tt) return; const lines = cellLines(cell); const all = lines.every(l => numOf(l) || !l.replace(/<[^>]+>|\s/g, '')); let n = 0;
      cell.innerHTML = lines.map(l => { const x = numOf(l); if(all) return x ? x.rest : l; if(x || !l.replace(/<[^>]+>|\s/g, '')) return l; n++; return numMark(1, n) + l; }).join('<br>'); });
  }
  after(ob);
}

/* ── 시간표 표 ── */
const hm = t => { t = ((t % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const hmParse = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : 9 * 60; };
function ttCols(tbl){
  const th = tbl.querySelector('th[data-tt="time"]'); if(!th) return null;
  const g = grid(tbl), p = g.pos.get(th); if(!p) return null;
  const mh = tbl.querySelector('th[data-tt="min"]'), mp = mh && g.pos.get(mh);
  return { tc: p.c, mc: mp ? mp.c : -1, hr: p.r };
}
const mmHTML = v => `<span class="tb-mm"><button type="button" data-tb="mm" tabindex="-1" aria-label="줄이기">−</button><input type="number" min="0" max="600" inputmode="numeric" value="${Math.max(0, +v || 0)}" aria-label="몇 분"><button type="button" data-tb="mp" tabindex="-1" aria-label="늘리기">＋</button></span>`;
function ttMount(ob){
  const b = ob._b, tbl = tblOf(ob); if(!b || !b.tt || !tbl || tbl.querySelector('th[data-tt="time"]')) return;
  let g = grid(tbl); if(g.R < 1 || !isHead(g.rows[0])) return;
  const tc = Math.max(0, Math.min(g.C - 1, Number.isInteger(b.tt.c) ? b.tt.c : 1));
  const th = g.at[0][tc]; if(!th || g.pos.get(th).cs !== 1) return;
  th.dataset.tt = 'time';
  if(!insertCol(tbl, tc + 1)){ delete th.dataset.tt; return; }      // 칸이 꽉 찬 표 — 있는 칸을 덮지 않는다
  g = grid(tbl);
  const mh = g.at[0][tc + 1]; if(!mh || mh === th){ delete th.dataset.tt; return; }
  mh.dataset.tt = 'min'; mh.textContent = '몇 분'; mh.setAttribute('contenteditable', 'false');
  ttSync(ob, Array.isArray(b.tt.m) ? b.tt.m : null);
}
function ttSync(ob, init){
  const tbl = tblOf(ob); if(!tbl) return; const tt = ttCols(tbl); if(!tt || tt.mc < 0) return;
  const g = grid(tbl), step = Math.max(1, +((ob._b.tt || {}).step) || 5); let k = 0;
  for(let r = 0; r < g.R; r++){
    if(r <= tt.hr) continue;
    const tcell = g.at[r][tt.tc], mcell = g.at[r][tt.mc];
    const tOk = tcell && g.pos.get(tcell).r === r && g.pos.get(tcell).cs === 1 && g.pos.get(tcell).rs === 1;
    const mOk = mcell && g.pos.get(mcell).r === r && g.pos.get(mcell).cs === 1 && g.pos.get(mcell).rs === 1;
    if(tOk){ tcell.dataset.tt = 'time'; tcell.setAttribute('contenteditable', 'false'); }
    if(mOk && !mcell.querySelector('.tb-mm')){
      let v = init && init[k] != null ? init[k] : null;
      if(v == null && tOk){ const m = /\((\d+)\s*분\)/.exec(tcell.textContent); v = m ? +m[1] : (tcell.textContent.trim() || init ? 0 : step * 2); }
      if(v == null) v = 0;
      mcell.dataset.tt = 'min'; mcell.setAttribute('contenteditable', 'false'); mcell.innerHTML = mmHTML(v);
    }
    k++;
  }
}
function ttRecalc(ob){
  const tbl = tblOf(ob); if(!tbl) return; const tt = ttCols(tbl); if(!tt || tt.mc < 0) return;
  const g = grid(tbl); let t = hmParse((ob._b.tt || {}).s), sum = 0;
  for(let r = tt.hr + 1; r < g.R; r++){
    const mcell = g.at[r][tt.mc], inp = mcell && g.pos.get(mcell).r === r ? mcell.querySelector('.tb-mm input') : null; if(!inp) continue;
    const v = Math.max(0, Math.min(600, Math.round(+inp.value || 0)));
    const tcell = g.at[r][tt.tc];
    if(tcell && tcell.dataset.tt === 'time' && g.pos.get(tcell).r === r){ const s = v > 0 ? `${hm(t)}~${hm(t + v)} (${v}분)` : ''; if(tcell.textContent !== s) tcell.textContent = s; }
    t += v; sum += v;
  }
  const lab = ob.querySelector('.tb-tt-sum'); if(lab) lab.textContent = sum ? `끝 ${hm(t)} · 모두 ${sum}분` : '';
}
export function ttState(ob){
  const tbl = tblOf(ob), b = ob._b || {}; if(!b.tt || !tbl) return b.tt || null;
  const tt = ttCols(tbl); if(!tt) return { ...b.tt };
  const g = grid(tbl), m = [];
  for(let r = tt.hr + 1; r < g.R; r++){ const mc = tt.mc >= 0 ? g.at[r][tt.mc] : null; const inp = mc && g.pos.get(mc).r === r ? mc.querySelector('.tb-mm input') : null; m.push(inp ? Math.max(0, Math.min(600, Math.round(+inp.value || 0))) : 0); }
  return { s: hm(hmParse(b.tt.s)), step: Math.max(1, Math.min(60, +b.tt.step || 5)), c: tt.tc, m: m.slice(0, MAX_R) };
}
/* 저장용 — «몇 분» 칸 · 고른 표시를 뺀 표 */
export function forSave(tbl){
  const c = tbl.cloneNode(true);
  const tt = ttCols(c); if(tt && tt.mc >= 0) deleteCol(c, tt.mc);
  c.querySelectorAll('[data-tt="min"]').forEach(x => x.remove());      // 혹시 남은 «몇 분» 칸 · 단추는 어떤 경우에도 저장하지 않는다
  c.querySelectorAll('.tb-mm').forEach(x => x.remove());
  return c;
}
export const TT_NEW = { h: '<table><tr><th>NO</th><th>시간</th><th>순서</th><th>내용</th><th>담당</th></tr>' + [1, 2, 3, 4].map(i => `<tr><td>${i}</td><td></td><td></td><td></td><td></td></tr>`).join('') + '</table>', tt: { s: '09:00', step: 5, c: 1, m: [10, 10, 10, 10] } };

/* ── 손잡이 (위: 칸 · 왼쪽: 줄) ── */
function layout(ob){
  if(ob._tbRaf) return; ob._tbRaf = requestAnimationFrame(() => { ob._tbRaf = 0; layoutNow(ob); });
}
function layoutNow(ob){
  const tbl = tblOf(ob); if(!tbl) return; const w = tbl.parentElement; if(!w || !w.classList.contains('tb-wrap')) return;
  const hc = w.querySelector('.tb-hc'), hr = w.querySelector('.tb-hr'); if(!hc || !hr) return;
  const g = grid(tbl); if(!g.R || !g.C || !tbl.offsetWidth) return;
  const xs = new Array(g.C + 1).fill(null); xs[0] = 0; xs[g.C] = tbl.offsetWidth;
  g.pos.forEach((p, cell) => { xs[p.c] = cell.offsetLeft; if(xs[p.c + p.cs] == null || p.c + p.cs === g.C) xs[p.c + p.cs] = cell.offsetLeft + cell.offsetWidth; });
  for(let i = 1; i < g.C; i++) if(xs[i] == null){ let j = i + 1; while(xs[j] == null) j++; xs[i] = xs[i - 1] + (xs[j] - xs[i - 1]) / (j - i + 1); }
  const ys = g.rows.map(tr => tr.offsetTop); ys.push(tbl.offsetHeight);
  const ox = tbl.offsetLeft, oy = tbl.offsetTop;
  const fill = (box, n, f) => { while(box.children.length > n) box.lastChild.remove(); while(box.children.length < n){ const h = document.createElement('button'); h.type = 'button'; h.className = 'tb-h'; h.tabIndex = -1; box.appendChild(h); } [...box.children].forEach(f); };
  fill(hc, g.C, (h, i) => { h.dataset.i = i; h.style.left = (ox + xs[i] + 1) + 'px'; h.style.width = Math.max(8, xs[i + 1] - xs[i] - 2) + 'px'; h.title = '누르면 이 칸 고르기 · 끌면 옮기기'; h.setAttribute('aria-label', `${i + 1}번째 칸`); });
  fill(hr, g.R, (h, i) => { h.dataset.i = i; h.style.top = (oy + ys[i] + 1) + 'px'; h.style.height = Math.max(8, ys[i + 1] - ys[i] - 2) + 'px'; h.title = '누르면 이 줄 고르기 · 끌면 옮기기'; h.setAttribute('aria-label', `${i + 1}번째 줄`); });
  w._xs = xs; w._ys = ys;
  if(BAR && SEL && SEL.ob === ob) placeBar();
}
function handleDown(e, kind, ob){
  const h = e.target.closest('.tb-h'); if(!h || (e.button != null && e.button > 0)) return;
  e.preventDefault();
  try{ h.setPointerCapture(e.pointerId); }catch(_){ }
  DRAG = { kind, ob, i: +h.dataset.i, x: e.clientX, y: e.clientY, moved: false, to: -1, h };
}
function handleMove(e){
  if(!DRAG || DRAG.kind === 'sel') return;
  const tbl = tblOf(DRAG.ob), w = tbl && tbl.parentElement; if(!w) return;
  if(!DRAG.moved && Math.abs(e.clientX - DRAG.x) + Math.abs(e.clientY - DRAG.y) < 7) return;
  DRAG.moved = true; DRAG.h.classList.add('drag');
  const rc = tbl.getBoundingClientRect(), z = rc.width / (tbl.offsetWidth || 1) || 1;
  let ins = w.querySelector('.tb-ins'); if(!ins){ ins = document.createElement('div'); ins.className = 'tb-ins'; w.appendChild(ins); }
  if(DRAG.kind === 'col'){
    const x = (e.clientX - rc.left) / z, xs = w._xs || []; let to = xs.length - 1;
    for(let i = 0; i < xs.length - 1; i++) if(x < (xs[i] + xs[i + 1]) / 2){ to = i; break; }
    DRAG.to = to; ins.style.cssText = `left:${tbl.offsetLeft + xs[to] - 2}px;top:${tbl.offsetTop}px;width:3px;height:${tbl.offsetHeight}px`;
  } else {
    const y = (e.clientY - rc.top) / z, ys = w._ys || []; let to = ys.length - 1;
    for(let i = 0; i < ys.length - 1; i++) if(y < (ys[i] + ys[i + 1]) / 2){ to = i; break; }
    DRAG.to = to; ins.style.cssText = `top:${tbl.offsetTop + ys[to] - 2}px;left:${tbl.offsetLeft}px;height:3px;width:${tbl.offsetWidth}px`;
  }
}
function handleUp(){
  if(!DRAG || DRAG.kind === 'sel') return;
  const d = DRAG; DRAG = null; d.h.classList.remove('drag');
  const tbl = tblOf(d.ob); if(!tbl) return; const w = tbl.parentElement, ins = w && w.querySelector('.tb-ins'); if(ins) ins.remove();
  const g = grid(tbl);
  if(d.moved){ if(d.to >= 0) (d.kind === 'col' ? moveCol : moveRow)(d.ob, d.i, d.to); return; }
  if(document.activeElement && document.activeElement !== document.body) document.activeElement.blur();      // 글 쓰던 커서를 풀어 Delete · Esc · 붙여넣기가 고른 칸에 듣게
  if(d.kind === 'col') setSel(d.ob, { r: 0, c: d.i }, { r: g.R - 1, c: d.i }, 'col'); else setSel(d.ob, { r: d.i, c: 0 }, { r: d.i, c: g.C - 1 }, 'row');
}

/* ── 작은 단추 줄 ── */
function bar(){
  if(!SEL){ if(BAR){ BAR.remove(); BAR = null; } return; }
  if(!BAR){
    BAR = document.createElement('div'); BAR.className = 'tb-bar'; BAR.setAttribute('role', 'toolbar'); BAR.setAttribute('aria-label', '표 고치기');
    BAR.addEventListener('mousedown', e => { if(!e.target.closest('input')) e.preventDefault(); });      // 칸의 커서 · 고른 글자를 잃지 않게
    BAR.addEventListener('click', e => { const b = e.target.closest('[data-tb]'); if(b && SEL) act(SEL.ob, b.dataset.tb, b.dataset.v); });
    document.body.appendChild(BAR);
  }
  const g = grid(SEL.tbl), cells = cellsIn(g, SEL), multi = cells.length > 1;
  const merged = cells.some(c => { const p = g.pos.get(c); return p.rs > 1 || p.cs > 1; });
  const st = UNDO.get(SEL.ob), tt = ttCols(SEL.tbl);
  const B = (k, l, t, x) => `<button type="button" data-tb="${k}" title="${t || ''}"${x || ''}>${l}</button>`;
  let h = '';
  if(SEL.whole === 'row') h += B('rowUp', '＋ 위에 줄') + B('rowDn', '＋ 아래에 줄') + B('rowDel', '줄 빼기', '', g.R - (SEL.r1 - SEL.r0 + 1) < 1 ? ' disabled' : '') + '<i></i>';
  if(SEL.whole === 'col') h += B('colLf', '＋ 왼쪽에 칸') + B('colRt', '＋ 오른쪽에 칸') + B('colDel', '칸 빼기', '', g.C - (SEL.c1 - SEL.c0 + 1) < (tt ? 3 : 1) ? ' disabled' : '') + '<i></i>';
  if(multi) h += B('merge', '칸 합치기', '고른 칸을 한 칸으로');
  if(merged) h += B('split', '칸 나누기', '합친 칸을 다시 나누기');
  h += B('colorOpen', '<span class="tb-sw"></span>색', '칸 색') + B('bold', '<b>굵게</b>') + B('align', '맞춤', '왼쪽 → 가운데 → 오른쪽') + B('num', '1. 번호', '칸 안 번호 정리 — Enter로 다음 번호 · Tab으로 한 단 들여쓰기');
  h += '<i></i>' + B('copy', '복사', '고른 칸 복사 (Ctrl+C · ⌘C)') + (multi ? B('clear', '지우기', '고른 칸의 글 지우기 (Delete)') : '');
  h += B('undo', '↩', '표를 방금 전으로 되돌리기', st && st.length ? '' : ' disabled');
  h += `<div class="tb-colors" hidden>${COLORS.map(([c, l]) => `<button type="button" data-tb="color" data-v="${c}" title="${l}" aria-label="${l}"><span style="background:${c || '#fff'}"></span></button>`).join('')}</div>`;
  BAR.innerHTML = h;
  placeBar();
}
function placeBar(){
  if(!BAR || !SEL) return;
  const rc = SEL.tbl.getBoundingClientRect(), bw = BAR.offsetWidth, bh = BAR.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
  let top = rc.bottom + 8; if(top + bh > vh - 6) top = Math.max(6, Math.min(vh - bh - 6, rc.top - bh - 26 > 60 ? rc.top - bh - 26 : vh - bh - 6));
  const left = Math.max(6, Math.min(vw - bw - 6, rc.left));
  BAR.style.top = top + 'px'; BAR.style.left = left + 'px';
}
export function act(ob, k, v){
  const tbl = tblOf(ob); if(!tbl) return;
  if(k === 'rowEnd'){ snap(ob); insertRow(tbl, grid(tbl).R); after(ob); return; }
  if(k === 'colEnd'){ snap(ob); insertCol(tbl, grid(tbl).C); after(ob); return; }
  if(k === 'refresh'){ after(ob); return; }
  if(!SEL || SEL.ob !== ob) return;
  const s = { ...SEL };
  switch(k){
    case 'merge': return merge(ob);
    case 'split': return split(ob);
    case 'colorOpen': { const c = BAR.querySelector('.tb-colors'); c.hidden = !c.hidden; placeBar(); return; }
    case 'color': return fmt(ob, 'color', v);
    case 'bold': return fmt(ob, 'bold');
    case 'align': return fmt(ob, 'align');
    case 'clear': return fmt(ob, 'clear');
    case 'num': return numToggle(ob);
    case 'copy': return doCopy();
    case 'undo': undo(ob); return;
    case 'rowUp': case 'rowDn': { const at = k === 'rowUp' ? s.r0 : s.r1 + 1; const g = grid(tbl);
      if(at === 0 && isHead(g.rows[0])){ HK.toast('머리 줄 위에는 넣을 수 없어요', 'err'); return; }
      snap(ob); insertRow(tbl, at); after(ob); setSel(ob, { r: at, c: 0 }, { r: at, c: grid(tbl).C - 1 }, 'row'); return; }
    case 'colLf': case 'colRt': { const at = k === 'colLf' ? s.c0 : s.c1 + 1; const tt = ttCols(tbl);
      if(tt && at === tt.mc){ HK.toast('«시간»과 «몇 분» 사이에는 넣을 수 없어요', 'err'); return; }
      snap(ob); insertCol(tbl, at); after(ob); setSel(ob, { r: 0, c: at }, { r: grid(tbl).R - 1, c: at }, 'col'); return; }
    case 'rowDel': { const g = grid(tbl), tt = ttCols(tbl); if(g.R - (s.r1 - s.r0 + 1) < 1) return;
      if(tt && s.r0 <= tt.hr){ HK.toast('시간표의 머리 줄은 뺄 수 없어요', 'err'); return; }
      snap(ob); for(let r = s.r1; r >= s.r0; r--) deleteRow(tbl, r); SEL = null; after(ob); return; }
    case 'colDel': { const g = grid(tbl), tt = ttCols(tbl);
      if(tt && s.c0 <= tt.mc && s.c1 >= tt.tc){ HK.toast('«시간» · «몇 분» 칸은 뺄 수 없어요', 'err'); return; }
      if(g.C - (s.c1 - s.c0 + 1) < 1) return;
      snap(ob); for(let c = s.c1; c >= s.c0; c--) deleteCol(tbl, c); SEL = null; after(ob); return; }
  }
}

/* ── 표 하나에 붙이기 (편집기가 표 칸을 만든 뒤 부른다) ── */
export function mount(ob){
  css(); listen();
  const tbl = tblOf(ob); if(!tbl || ob._tb) return; ob._tb = true;
  const w = document.createElement('div'); w.className = 'tb-wrap'; tbl.replaceWith(w); w.appendChild(tbl);
  const hc = document.createElement('div'); hc.className = 'tb-hc'; const hr = document.createElement('div'); hr.className = 'tb-hr'; w.append(hc, hr);
  hc.addEventListener('pointerdown', e => handleDown(e, 'col', ob)); hr.addEventListener('pointerdown', e => handleDown(e, 'row', ob));
  [hc, hr].forEach(x => { x.addEventListener('pointermove', handleMove); x.addEventListener('pointerup', handleUp); x.addEventListener('pointercancel', () => { if(DRAG && DRAG.kind !== 'sel'){ DRAG.moved = false; DRAG.to = -1; const d = DRAG; DRAG = null; d.h.classList.remove('drag'); const i = w.querySelector('.tb-ins'); if(i) i.remove(); } }); });
  ttMount(ob); ttRecalc(ob);
  ob.addEventListener('mousedown', e => {
    if(e.button !== 0 || e.target.closest('.tb-h, .tb-mm, .ob-bar')) return;
    const cell = e.target.closest('td,th'); if(!cell || !ob.contains(cell)) return;
    const p = grid(tblOf(ob)).pos.get(cell); if(!p) return;
    if(e.shiftKey && SEL && SEL.ob === ob){ e.preventDefault(); if(document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); getSelection().removeAllRanges(); setSel(ob, SEL.a, { r: p.r, c: p.c }); return; }
    DRAG = { kind: 'sel', ob, a: { r: p.r, c: p.c }, cell, moved: false };
    setSel(ob, DRAG.a, DRAG.a);
  });
  ob.addEventListener('keydown', e => {
    if(e.isComposing || e.keyCode === 229) return;
    if(e.target.closest && e.target.closest('.tb-mm')){ if(e.metaKey || e.ctrlKey) return; e.stopPropagation(); if(e.key === 'Enter'){ e.preventDefault(); e.target.blur(); } return; }      // «몇 분» 숫자 칸은 보통 입력 칸처럼
    const cell = e.target.closest && e.target.closest('td,th'); if(!cell) return;
    if((e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && ob._tbOp){ e.preventDefault(); e.stopPropagation(); undo(ob); return; }
    if((e.key === 'Tab' || e.key === 'Enter') && !e.metaKey && !e.ctrlKey && !e.altKey && numKey(e, cell)){ e.preventDefault(); e.stopPropagation(); typed(ob); HK.dirty(); layout(ob); }
  });
  /* 한글을 치던 중의 Enter는 keydown 으로 오지 않는다 — 여기서 받아 번호를 잇고, 칸 안에 <div> 줄이 생기지 않게 한다 */
  ob.addEventListener('beforeinput', e => {
    if(e.isComposing || (e.inputType !== 'insertParagraph' && e.inputType !== 'insertLineBreak')) return;
    const cell = e.target.closest && e.target.closest('td,th'); if(!cell || e.target.closest('.tb-mm')) return;
    if(e.inputType === 'insertParagraph'){ e.preventDefault(); e.stopPropagation();
      if(!numKey({ key: 'Enter', shiftKey: false }, cell)) document.execCommand('insertLineBreak');
      typed(ob); HK.dirty(); layout(ob); }
  });
  ob.addEventListener('input', e => {
    if(e.target.closest && e.target.closest('.tb-mm')){ e.target.setAttribute('value', e.target.value); ttRecalc(ob); HK.dirty(); return; }
    typed(ob); layout(ob);
  });
  ob.addEventListener('click', e => {
    const b = e.target.closest('[data-tb="mm"], [data-tb="mp"]'); if(!b || !ob.contains(b)) return;
    const inp = b.parentElement.querySelector('input'), step = Math.max(1, +((ob._b.tt || {}).step) || 5), v = Math.max(0, +inp.value || 0);
    inp.value = b.dataset.tb === 'mp' ? Math.min(600, (Math.floor(v / step) + 1) * step) : Math.max(0, (Math.ceil(v / step) - 1) * step);
    inp.setAttribute('value', inp.value); ttRecalc(ob); HK.dirty();
  });
  ob.addEventListener('change', e => {
    const t = e.target; if(!ob._b || !ob._b.tt) return;
    if(t.matches && t.matches('[data-tt-s]')){ ob._b.tt.s = hm(hmParse(t.value)); ttRecalc(ob); HK.dirty(); }
    if(t.matches && t.matches('[data-tt-step]')){ ob._b.tt.step = Math.max(1, Math.min(60, +t.value || 5)); HK.dirty(); }
  });
  if(window.ResizeObserver){ const ro = new ResizeObserver(() => layout(ob)); ro.observe(tbl); }
  layout(ob);
}
export function setup(h){ HK = { ...HK, ...(h || {}) }; }

function listen(){
  if(READY) return; READY = true;
  document.addEventListener('mousemove', e => {
    if(!DRAG || DRAG.kind !== 'sel' || !(e.buttons & 1)) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), cell = el && el.closest ? el.closest('td,th') : null;
    if(!cell || !DRAG.ob.contains(cell)) return;
    if(cell === DRAG.cell && !DRAG.moved) return;
    if(!DRAG.moved){ DRAG.moved = true; if(document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
    e.preventDefault(); getSelection().removeAllRanges();
    const p = grid(tblOf(DRAG.ob)).pos.get(cell); if(p) setSel(DRAG.ob, DRAG.a, { r: p.r, c: p.c });
  });
  document.addEventListener('mouseup', () => { if(DRAG && DRAG.kind === 'sel') DRAG = null; });
  document.addEventListener('mousedown', e => { if(SEL && !e.target.closest('.tb-bar') && !(e.target.closest('.ob') === SEL.ob && e.target.closest('.tb-wrap'))) clearSel(); }, true);
  document.addEventListener('copy', onCopy); document.addEventListener('cut', onCopy);
  document.addEventListener('paste', onPaste, true);
  document.addEventListener('keydown', e => {
    if(!SEL || !selMulti() || e.isComposing) return;
    const ae = document.activeElement; if(ae && ae !== document.body && (ae.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) return;
    if(e.key !== 'Escape' && ae && ae !== document.body && !SEL.ob.contains(ae) && !(BAR && BAR.contains(ae))) return;      // 다른 단추에 손이 가 있을 때는 지우지 않는다
    if(e.key === 'Escape'){ clearSel(); return; }
    if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); fmt(SEL.ob, 'clear'); return; }
    if((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')){ e.preventDefault(); undo(SEL.ob); }
  });
  window.addEventListener('scroll', () => { if(BAR) placeBar(); }, true);
  window.addEventListener('resize', () => { if(BAR) placeBar(); });
}
function css(){
  if(document.getElementById('tb-css')) return;
  const s = document.createElement('style'); s.id = 'tb-css';
  s.textContent = `
.tb-wrap{position:relative;display:inline-block;padding:20px 2px 2px 20px;max-width:none}
.tb-hc,.tb-hr{position:absolute;inset:0;pointer-events:none}
.tb-h{position:absolute;pointer-events:auto;border:0;border-radius:5px;background:#E4E1D9;cursor:grab;padding:0;touch-action:none;opacity:.75;transition:opacity .12s,background .12s}
.tb-hc .tb-h{top:2px;height:14px}.tb-hr .tb-h{left:2px;width:14px}
.tb-h::after{content:'';position:absolute;left:50%;top:50%;width:10px;height:2px;margin:-3px 0 0 -5px;border-top:2px solid #9A9F9A;border-bottom:2px solid #9A9F9A;box-sizing:content-box}
.tb-hr .tb-h::after{width:2px;height:10px;margin:-5px 0 0 -3px;border:0;border-left:2px solid #9A9F9A;border-right:2px solid #9A9F9A}
.tb-h:hover,.tb-h.on,.tb-h.drag{opacity:1;background:#2F7BEA}.tb-h:hover::after,.tb-h.on::after,.tb-h.drag::after{border-color:#fff}
.tb-h.drag{cursor:grabbing}
.tb-ins{position:absolute;background:#2F7BEA;border-radius:2px;pointer-events:none;z-index:3}
.ob-c td.tsel,.ob-c th.tsel{box-shadow:inset 0 0 0 2px #2F7BEA;background-image:linear-gradient(rgba(47,123,234,.13),rgba(47,123,234,.13))}
.ob-c td[data-tt],.ob-c th[data-tt]{white-space:nowrap}
.ob-c td[data-tt="time"]{font-weight:800;color:#1E3932;background:#F6F8F7;cursor:default}
.ob-c td[data-tt="min"],.ob-c th[data-tt="min"]{background-image:repeating-linear-gradient(135deg,transparent 0 6px,rgba(0,112,74,.05) 6px 12px);text-align:center}
.tb-mm{display:inline-flex;align-items:center;border:1px solid #BFD8CA;background:#F1F8F4;border-radius:8px;overflow:hidden}
.tb-mm button{border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:900;color:#00704A;width:26px;height:26px;cursor:pointer;padding:0}
.tb-mm input{width:40px !important;height:26px !important;min-height:0 !important;border:0 !important;border-radius:0 !important;background:#fff !important;text-align:center;font-family:inherit;font-size:13px;font-weight:800;color:#1E3932;padding:0 !important;-moz-appearance:textfield}
.tb-mm input::-webkit-outer-spin-button,.tb-mm input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.ob-bar .tb-tt{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800}
.ob-bar .tb-tt input,.ob-bar .tb-tt select{font-family:inherit;font-size:12px;font-weight:800;height:26px !important;min-height:0 !important;border:1px solid var(--line);border-radius:7px !important;padding:0 6px !important;background:var(--surface);color:var(--ink)}
.ob-bar .tb-tt-sum{font-size:11.5px;font-weight:800;color:#00704A;white-space:nowrap}
.tb-bar{position:fixed;z-index:9000;display:flex;flex-wrap:wrap;align-items:center;gap:2px;max-width:calc(100vw - 12px);background:#1F2320;color:#fff;border-radius:11px;padding:5px;box-shadow:0 8px 22px rgba(0,0,0,.28);font-family:inherit}
.tb-bar button{border:0;background:transparent;color:#fff;font-family:inherit;font-size:12.5px;font-weight:700;border-radius:7px;padding:6px 9px;cursor:pointer;white-space:nowrap}
.tb-bar button:hover{background:#3B423D}.tb-bar button:disabled{opacity:.35;cursor:default;background:transparent}
.tb-bar i{width:1px;height:18px;background:#4A524C;margin:0 3px}
.tb-bar .tb-sw{display:inline-block;width:13px;height:13px;border-radius:4px;background:#FFF59D;vertical-align:-2px;margin-right:4px}
.tb-colors{flex:1 1 100%;display:flex;gap:4px;padding:5px 4px 2px;border-top:1px solid #3B423D;margin-top:4px}
.tb-colors[hidden]{display:none}
.tb-colors button{padding:4px}.tb-colors span{display:block;width:20px;height:20px;border-radius:6px;border:1px solid rgba(255,255,255,.5)}
html[data-theme="dark"] .tb-h{background:#3A4640}
html[data-theme="dark"] .ob-c td[data-tt="time"]{background:#1B2A24;color:#BFE3D2}
html[data-theme="dark"] .tb-mm{background:#1B2A24;border-color:#2F6B54}html[data-theme="dark"] .tb-mm input{background:#101A16 !important;color:#E6F2EC}
@media (max-width:640px){ .tb-wrap{padding:24px 2px 2px 24px}.tb-hc .tb-h{height:18px}.tb-hr .tb-h{width:18px}.tb-bar button{padding:8px 9px} }
@media print{ .tb-bar,.tb-hc,.tb-hr{display:none !important} }`;
  document.head.appendChild(s);
}
