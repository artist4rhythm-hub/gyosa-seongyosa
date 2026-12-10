/* ═══════════════════════════════════════════════════════════════════
   ✍️ nhp-rich.js — 긴 글 «넓게 쓰기» 창 (v262)
   · 긴 글 칸(서술 · 활동 사항 · 같은 글)에 커서를 두면 «⤢ 넓게 쓰기» 단추 → 넓은 창에서 메일 쓰듯
     번호 매기기 · 글머리표 · 들여쓰기 · 굵게 · 밑줄 · 모양 지우기 · 왼쪽 학생 목록으로 다음 학생
   · 이 창은 «원래 입력 칸의 리모컨»이다 — 쓴 글을 원래 칸(textarea)에 넣고 input 을 알릴 뿐,
     저장 · 되돌리기 · 고친 기록 · 타임머신은 원래 칸의 길을 그대로 탄다 (저장하는 코드는 여기 없음)
   · 속은 글자 그대로: 목록 줄 = (빈칸 2개씩 들여쓰기) + «1.»/«•» + U+00A0 + 글 · 굵게 **글** · 밑줄 __글__  (nhp-core.js richHTML 과 같은 약속)
   · 한글 입력기(조합) 중에는 화면을 건드리지 않는다 — 조합이 끝난 뒤에만 모양 정리 · 원래 칸에 반영
   ═══════════════════════════════════════════════════════════════════ */
const NB = '\u00A0';
const SEL = 'textarea.nh-ta[data-nr],textarea.nh-ta[data-atx],textarea.nh-ta[data-acf],textarea.nh-ta[data-nrf],textarea.nh-ta[data-k="c"]';
const MK = /^(\d{1,3}\.|•)\u00A0/;
let O = null, BTN = null, FOC = null, W = null, HIDE_T = null;
const usable = ta => !!(ta && ta.matches && ta.matches(SEL) && !ta.disabled && !ta.readOnly);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ce = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; };

/* ── 글자 ↔ 화면 ── */
function partNodes(P){ const out = document.createDocumentFragment(); P.forEach(x => { if(x.k){ const e = document.createElement(x.k); e.append(partNodes(x.c)); out.append(e); } else out.append(x.t); }); return out; }
function lineEl(text, rich){      // rich = 모양 표시가 붙은 글 — 그런 글만 «**» «__» 목록 줄을 모양으로 읽는다 (예전 글은 글자 그대로)
  const d = ce('div', 'rk-ln'); const m = rich ? O.C.RICH_LI.exec(text) : null;
  if(m){ d.dataset.lv = String(m[1].length / 2); text = m[2] + NB + m[3]; }
  if(text) d.append(rich ? partNodes(O.C.richParts(text)) : text); else d.append(document.createElement('br'));
  return d;
}
export function toDom(root, text){ const rich = O.C.richHas(text); root.textContent = ''; O.C.richBody(text).split('\n').forEach(l => root.append(lineEl(l, rich))); decorate(root); }
let RICH_N = 0;      // 이번에 꺼낸 글에 든 모양 수 (굵게 · 밑줄 · 목록 줄) — 하나라도 있으면 글 맨 앞에 모양 표시를 붙인다
const wrapMk = (s, k) => s.split('\n').map(x => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(x); if(!m[2] || m[2].indexOf(k.charAt(0)) >= 0) return x;      // 줄마다 따로 · 안에 같은 기호가 든 글은 모양을 붙이지 않음 (출력이 못 읽음)
  RICH_N++; return m[1] + k + m[2] + k + m[3]; }).join('\n');
function inl(n, last){
  if(n.nodeType === 3) return n.data.replace(/\u200B/g, '');
  if(n.nodeType !== 1) return '';
  if(n.tagName === 'BR') return last ? '' : '\n';
  let s = ''; const K = n.childNodes; for(let i = 0; i < K.length; i++) s += inl(K[i], last && i === K.length - 1);
  const st = n.style || {}; const fw = st.fontWeight || '';
  if(n.tagName === 'B' || n.tagName === 'STRONG' || fw === 'bold' || Number(fw) >= 600) s = wrapMk(s, '**');
  if(n.tagName === 'U' || /underline/.test((st.textDecoration || '') + (st.textDecorationLine || ''))) s = wrapMk(s, '__');
  return s;
}
const isBlock = n => n.nodeType === 1 && /^(DIV|P|LI|UL|OL|H[1-6]|BLOCKQUOTE|PRE)$/.test(n.tagName);
function lineText(d){
  let s = ''; const K = d.childNodes; for(let i = 0; i < K.length; i++) s += inl(K[i], i === K.length - 1);
  if(MK.test(d.textContent || '') && MK.test(s)){ RICH_N++; s = '  '.repeat(Math.max(0, Math.min(3, Number(d.dataset.lv) || 0))) + s; }
  return s;
}
export function toText(root){ RICH_N = 0; const body = bodyText(root); return RICH_N ? O.C.RICH_ON + body : body; }
function bodyText(root){
  const out = []; let buf = null;
  const flush = () => { if(buf != null){ out.push(buf); buf = null; } };
  const walk = par => { const K = par.childNodes;
    for(let i = 0; i < K.length; i++){ const n = K[i];
      if(isBlock(n)){ flush(); if(Array.prototype.some.call(n.childNodes, isBlock)) walk(n); else out.push(lineText(n)); flush(); }
      else if(n.nodeType === 1 && n.tagName === 'BR'){ if(buf == null) buf = ''; flush(); }
      else { buf = (buf == null ? '' : buf) + inl(n, false); } } };
  walk(root); flush();
  return out.join('\n');
}
/* 모양 — 목록 줄은 내어쓰기 (속성만 바꾼다 · 글자는 건드리지 않음) */
const liOf = d => { const m = MK.exec(d.textContent || ''); return m ? { mk: m[1], num: m[1] !== '•', n: parseInt(m[1], 10) || 0, lv: Math.max(0, Math.min(3, Number(d.dataset.lv) || 0)) } : null; };
function decorate(root){
  Array.prototype.forEach.call(root.children, d => { if(!isBlock(d)) return; if(!d.classList.contains('rk-ln')) d.className = 'rk-ln';
    const li = liOf(d);
    if(li){ d.dataset.lv = String(li.lv); d.dataset.li = li.num ? 'n' : 'b'; d.style.paddingLeft = (1.7 + li.lv * 1.5) + 'em'; d.style.textIndent = '-1.7em'; }
    else { if(d.dataset.lv != null) delete d.dataset.lv; if(d.dataset.li != null) delete d.dataset.li; if(d.getAttribute('style')) d.removeAttribute('style'); } });
}
function tidy(root){      // 줄 상자 밖에 놓인 글자를 줄 상자에 담는다 · 빈 창이면 빈 줄 하나
  let box = null;
  Array.prototype.slice.call(root.childNodes).forEach(n => { if(isBlock(n)){ box = null; return; }
    if(n.nodeType === 1 && n.tagName === 'BR' && !box){ const d = ce('div', 'rk-ln'); root.insertBefore(d, n); d.append(n); return; }
    if(!box){ box = ce('div', 'rk-ln'); root.insertBefore(box, n); } box.append(n); });
  if(!root.firstChild){ const d = lineEl(''); root.append(d); caretAt(d, 0); }
}
/* ── 커서 ── */
const selRange = () => { const s = window.getSelection(); return s && s.rangeCount ? s.getRangeAt(0) : null; };
const lineOf = (root, node) => { while(node && node.parentNode !== root) node = node.parentNode; return node && isBlock(node) ? node : null; };
function caretAt(node, off){ const r = document.createRange(); r.setStart(node, off); r.collapse(true); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
function caretEnd(d){ const r = document.createRange(); r.selectNodeContents(d); const last = d.lastChild; if(last && last.nodeType === 1 && last.tagName === 'BR') r.setEndBefore(last); r.collapse(false); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
function caretOff(d){ const r = selRange(); if(!r) return -1; const x = document.createRange(); x.selectNodeContents(d); try{ x.setEnd(r.startContainer, r.startOffset); }catch(e){ return -1; } return x.toString().length; }
function selLines(root){
  const r = selRange(); if(!r || !root.contains(r.startContainer)) return [];
  const a = lineOf(root, r.startContainer), b = lineOf(root, r.endContainer) || a; if(!a) return [];
  const out = []; let d = a; while(d){ if(isBlock(d)) out.push(d); if(d === b) break; d = d.nextSibling; }
  return out;
}
/* ── 번호 · 글머리표 ── */
function firstText(d){ const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n; while((n = w.nextNode())){ if(n.data.length) return n; } return null; }
function stripMk(d){
  const m = MK.exec(d.textContent || ''); if(!m) return; let left = m[0].length;
  const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n; const L = []; while((n = w.nextNode())) L.push(n);
  for(const t of L){ if(left <= 0) break; const k = Math.min(left, t.data.length); t.deleteData(0, k); left -= k; }
  if(!(d.textContent || '').length && !d.querySelector('br')) d.append(document.createElement('br'));
}
function setMk(d, mk){
  const r = selRange(); const mine = !!(r && r.collapsed && lineOf(W.ed, r.startContainer) === d); const off = mine ? caretOff(d) : -1;
  const old = MK.exec(d.textContent || ''); const oldLen = old ? old[0].length : 0;
  stripMk(d);
  let node = null;
  if(mk){ node = document.createTextNode(mk + NB); d.insertBefore(node, d.firstChild); }
  if(mine){ const body = Math.max(0, off - oldLen), want = (mk ? mk.length + 1 : 0) + body;      // 커서는 글의 같은 자리에
    let left = want; const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n, done = false;
    while((n = w.nextNode())){ if(left <= n.data.length){ caretAt(n, left); done = true; break; } left -= n.data.length; }
    if(!done) caretEnd(d); }
}
function mkOut(root){      // 번호 · 글머리표가 굵게 · 밑줄 안에 들어갔으면 밖으로 꺼낸다 (출력이 목록으로 알아보게)
  Array.prototype.forEach.call(root.children, d => { const li = isBlock(d) ? liOf(d) : null; if(!li) return;
    const t = firstText(d); if(t && t.parentNode === d && t.data.indexOf(li.mk + NB) === 0) return;
    const lv = li.lv; setMk(d, li.mk); d.dataset.lv = String(lv); });
}
function renumber(root){
  const cnt = [];
  Array.prototype.forEach.call(root.children, d => { const li = isBlock(d) ? liOf(d) : null;
    if(!li){ cnt.length = 0; return; }
    cnt.length = li.lv + 1;
    if(!li.num){ cnt[li.lv] = null; return; }
    const n = cnt[li.lv] != null ? cnt[li.lv] + 1 : (li.n || 1); cnt[li.lv] = n;
    if(n !== li.n){ const t = firstText(d); const m = t && /^\d{1,3}\./.exec(t.data); if(m) t.replaceData(0, m[0].length, n + '.'); } });
}
function listCmd(kind){      // 'n' 번호 · 'b' 글머리표 — 고른 줄이 모두 그 모양이면 푼다
  const L = selLines(W.ed); if(!L.length) return;
  const all = L.every(d => { const li = liOf(d); return li && (kind === 'n' ? li.num : !li.num); });
  L.forEach(d => { const lv = (liOf(d) || {}).lv || 0; setMk(d, all ? null : (kind === 'n' ? '1.' : '•')); if(!all) d.dataset.lv = String(lv); });
  if(!all && kind === 'n'){      // 고른 줄은 1부터 차례로 — 바로 윗줄이 같은 단계 번호면 renumber 가 이어 준다
    let k = 0; L.forEach(d => { k++; const t = firstText(d); const m = t && /^\d{1,3}\./.exec(t.data); if(m) t.replaceData(0, m[0].length, k + '.'); }); }
  decorate(W.ed); renumber(W.ed); decorate(W.ed); sync();
}
function indentCmd(dir){
  const L = selLines(W.ed).filter(liOf); if(!L.length){ say('번호 · 글머리표가 있는 줄에서 쓸 수 있어요'); return; }
  L.forEach(d => { const lv0 = Number(d.dataset.lv) || 0, lv = Math.max(0, Math.min(3, lv0 + dir)); if(lv === lv0) return; d.dataset.lv = String(lv);
    if(liOf(d).num){ const t = firstText(d); const m = t && /^\d{1,3}\./.exec(t.data); if(m) t.replaceData(0, m[0].length, '1.'); } });      // 단계를 옮긴 번호 줄은 그 단계에서 다시 셈 (윗줄이 같은 단계 번호면 이어짐)
  decorate(W.ed); renumber(W.ed); sync();
}
function clearCmd(){
  const L = selLines(W.ed); if(!L.length) return;
  L.forEach(d => { stripMk(d); d.querySelectorAll('br').forEach((b, i, A2) => { if(b !== d.lastChild) b.replaceWith('\n'); }); const t = d.textContent || ''; d.textContent = ''; if(t) d.append(t); else d.append(document.createElement('br')); });
  caretEnd(L[L.length - 1]); decorate(W.ed); renumber(W.ed); sync();
}
/* ── 원래 칸과 잇기 ── */
function keyOf(ta){ const d = ta.dataset, q = v => '"' + String(v).replace(/["\\]/g, '\\$&') + '"';
  if(d.nr != null) return `textarea.nh-ta[data-nr=${q(d.nr)}][data-ni=${q(d.ni)}]`;
  if(d.atx != null) return `textarea.nh-ta[data-atx=${q(d.atx)}]`;
  if(d.nrf != null) return `textarea.nh-ta[data-nrf=${q(d.nrf)}][data-f=${q(d.f || '')}]`;
  return ''; }
function resolveTa(){
  if(location.hash !== W.hash) return null;      // 다른 칸 화면으로 옮겨 갔으면 잇지 않는다 (같은 학생의 다른 과목 칸에 들어가지 않게)
  if(W.ta && W.ta.isConnected) return usable(W.ta) ? W.ta : null;
  if(!W.key) return null;
  const sc = W.modal ? (W.modal.isConnected ? W.modal : null) : document.getElementById('ej-body'); if(!sc) return null;
  const L = sc.querySelectorAll(W.key); if(L.length !== 1 || !usable(L[0])) return null;
  W.ta = L[0]; return W.ta;
}
function lock(msg){ W.locked = true; W.ed.contentEditable = 'false'; warn(msg); }
function warn(html){ const b = W.box.querySelector('.rk-warn'); b.innerHTML = html || ''; b.style.display = html ? '' : 'none'; }
function say(t){ if(O && O.toast) O.toast(t); }
function sync(){
  if(!W || W.locked || W.hold) return;      // 한글 조합 중에도 원래 칸에는 넣는다 (화면은 읽기만 함 — 조합을 방해하지 않음)
  const text = toText(W.ed); paintCnt(text);
  if(text === W.last) return;
  const ta = resolveTa();
  if(!ta){ lock('화면이 바뀌어 이 글을 이어 쓸 수 없어요 — 지금 쓴 글을 복사해 두고, 창을 닫은 뒤 다시 열어 주세요.'); return; }
  if(ta.value !== W.taVal && !W.force){      // 그새 원래 칸의 글이 바뀜 (다른 분 · 다른 탭 · 되돌리기)
    W.hold = true; holdUI(); warn('그새 원래 칸의 글이 바뀌었어요. <button type="button" class="rk-b" data-rk="theirs">바뀐 글 불러오기</button> <button type="button" class="rk-b" data-rk="mine">내가 쓴 글로 넣기</button>'); return; }
  W.force = false; warn('');
  W.last = text; W.taVal = text; ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  paintList();
}
function paintCnt(text){
  const el = W.box.querySelector('.rk-cnt'); if(!el) return;
  let extra = '';
  try{ const d = W.ta && W.ta.dataset; const c = d && d.nr != null ? document.querySelector(`[data-cnt="${CSS.escape(d.nr + ':' + d.ni)}"]`) : null; if(c && /nm-warn/.test(c.innerHTML)) extra = ' · ' + c.querySelector('.nm-warn').outerHTML; }catch(e){}
  el.innerHTML = `${O.C.richBody(text).length}자${extra}`;
}
/* ── 학생 목록 ── */
function groupOf(ta){
  const d = ta.dataset; let sel = '';
  if(d.nr != null) sel = `textarea.nh-ta[data-nr][data-ni="${String(d.ni).replace(/["\\]/g, '\\$&')}"]`; else if(d.atx != null) sel = 'textarea.nh-ta[data-atx]'; else return [];
  const scope = ta.closest('.mm-ov') || document.getElementById('ej-body') || document;
  return Array.prototype.map.call(scope.querySelectorAll(sel), t => ({ sid: t.dataset.nr != null ? t.dataset.nr : t.dataset.atx, key: keyOf(t) }));
}
const grpTa = g => { const sc = W.modal ? W.modal : (document.getElementById('ej-body') || document); const L = sc.querySelectorAll(g.key); return L.length === 1 ? L[0] : null; };
function paintList(){
  const box = W.box.querySelector('.rk-list'); if(!box) return;
  const cur = W.ta ? (W.ta.dataset.nr != null ? W.ta.dataset.nr : W.ta.dataset.atx) : '';
  box.innerHTML = W.group.map((g, i) => { const t = grpTa(g); const n = t ? O.C.richBody(t.value).length : 0; const off = !usable(t);
    return `<button type="button" class="rk-st${g.sid === cur ? ' on' : ''}" data-rk="go" data-i="${i}"${off ? ' disabled' : ''}${g.sid === cur ? ' aria-current="true"' : ''}><span>${esc(O.stuName ? O.stuName(g.sid) : g.sid)}</span><small>${g.sid === cur ? '쓰는 중' : n ? n + '자' : '—'}</small></button>`; }).join('');
  const i = W.group.findIndex(g => g.sid === cur);
  const nav = (d, b) => { let k = i + d; while(W.group[k] && !usable(grpTa(W.group[k]))) k += d; b.disabled = !W.group[k]; b.dataset.i = W.group[k] ? String(k) : ''; };
  const pv = W.box.querySelector('[data-rk="prev"]'), nx = W.box.querySelector('[data-rk="next"]'); if(pv) nav(-1, pv); if(nx) nav(1, nx);
}
function labelOf(ta){
  const a = ta.getAttribute('aria-label'); if(a) return a.replace(/^.*?\s(?=활동 사항$)/, '');
  const fl = ta.closest('.fl'); const l = fl && fl.querySelector('label,.l'); if(l && l.textContent.trim()) return l.textContent.trim();
  const td = ta.closest('td'); if(td){ const tr = td.parentNode, ix = Array.prototype.indexOf.call(tr.children, td); const th = td.closest('table').querySelector('thead tr'); if(th && th.children[ix]) return th.children[ix].textContent.trim(); }
  return ta.dataset.nrf != null ? '모든 학생에게 나갈 글' : '활동 사항';
}
/* ── 창 ── */
const CSS_TXT = `
.rk-open{position:fixed;z-index:1300;font:inherit;font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;border:1px solid var(--sb-green,#00704A);background:var(--surface,#fff);color:var(--sb-green,#00704A);cursor:pointer;box-shadow:0 2px 8px rgba(15,25,21,.16);white-space:nowrap}
.rk-open:hover{background:var(--sb-green,#00704A);color:#fff}
.rk-ov{position:fixed;inset:0;z-index:1400;background:rgba(15,25,21,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:var(--font-ui,'Noto Sans KR','Malgun Gothic',sans-serif)}
.rk-box{width:min(1080px,100%);height:min(720px,100%);background:var(--surface,#fff);color:var(--ink,#1d2a24);border-radius:16px;display:grid;grid-template-columns:210px minmax(0,1fr);overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.rk-box.solo{grid-template-columns:minmax(0,1fr)}.rk-box.solo .rk-list{display:none}
.rk-list{background:var(--bg-2,#F4F6F4);border-right:1px solid var(--line,#E2E5E1);padding:10px;overflow:auto;display:flex;flex-direction:column;gap:2px}
.rk-st{font:inherit;font-size:13.5px;text-align:left;border:0;background:none;color:var(--ink-2,#3f4b45);border-radius:9px;padding:8px 10px;display:flex;justify-content:space-between;gap:8px;cursor:pointer}
.rk-st small{font-size:11px;color:var(--ink-3,#7a857f);white-space:nowrap}.rk-st:hover:not(:disabled){background:var(--surface,#fff)}
.rk-st.on{background:var(--surface,#fff);color:var(--ink,#1d2a24);font-weight:800;box-shadow:0 1px 3px rgba(0,0,0,.1)}.rk-st:disabled{opacity:.45;cursor:default}
.rk-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.rk-hd{display:flex;align-items:center;gap:10px;padding:12px 20px;border-bottom:1px solid var(--line,#E2E5E1)}
.rk-hd b{font-size:16px}.rk-hd small{font-size:12.5px;color:var(--ink-3,#7a857f);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rk-b{font:inherit;font-size:12.5px;font-weight:700;height:32px;padding:0 11px;border-radius:9px;border:1px solid var(--line,#E2E5E1);background:var(--surface,#fff);color:var(--ink-2,#3f4b45);cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.rk-b:hover:not(:disabled){border-color:var(--sb-green,#00704A)}.rk-b:disabled{opacity:.45;cursor:default}
.rk-b.p{background:var(--sb-green,#00704A);border-color:var(--sb-green,#00704A);color:#fff}
.rk-b.on{background:var(--sb-mint-2,#E8F3EF);border-color:#BFE0D2;color:var(--sb-green,#00704A)}
.rk-b i{font-style:normal;font-weight:900}
.rk-tl{display:flex;gap:6px;flex-wrap:wrap;padding:9px 20px;border-bottom:1px solid var(--line,#E2E5E1)}
.rk-warn{margin:8px 20px 0;padding:8px 12px;border-radius:10px;background:#FFF4D6;border:1px solid #EBCB7A;color:#5C4A12;font-size:12.5px;line-height:1.6}
.rk-body{flex:1 1 auto;min-height:0;overflow:auto;padding:18px 24px}
.rk-ed,.rk-pv{max-width:680px;font-size:15px;line-height:1.95;outline:none;min-height:100%;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;color:var(--ink,#1d2a24)}
.rk-ed b,.rk-pv b{font-weight:800}
.rk-ed:empty::before{content:'여기에 글을 써요';color:var(--ink-3,#7a857f)}
.rk-ft{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 20px;border-top:1px solid var(--line,#E2E5E1);font-size:12px;color:var(--ink-3,#7a857f)}
.rk-wait{opacity:.5}
.rk-ft .sp{flex:1}.rk-cnt .nm-warn{color:#B42318}
@media(max-width:760px){.rk-ov{padding:0}.rk-box{height:100%;border-radius:0;grid-template-columns:minmax(0,1fr)}.rk-list{display:none}.rk-body{padding:14px 16px}.rk-tl,.rk-hd,.rk-ft{padding-left:14px;padding-right:14px}.rk-b span.t{display:none}}
`;
function css(){ if(document.getElementById('rk-css')) return; const s = document.createElement('style'); s.id = 'rk-css'; s.textContent = CSS_TXT; document.head.appendChild(s); }
function load(ta){
  W.ta = ta; W.key = keyOf(ta); W.modal = ta.closest('.mm-ov'); W.locked = false; W.hold = false; W.force = false; W.comp = false;
  W.last = ta.value; W.taVal = ta.value; W.orig = ta.value; holdUI();
  W.ed.contentEditable = 'true'; toDom(W.ed, ta.value); warn('');
  const d = ta.dataset; const sid = d.nr != null ? d.nr : d.atx;
  W.box.querySelector('.rk-who').textContent = sid != null && O.stuName ? O.stuName(sid) : '';
  W.box.querySelector('.rk-what').textContent = labelOf(ta);
  W.box.querySelector('.rk-save').textContent = ta.closest('.mm-ov') ? '여기서 쓴 글은 뒤 창의 칸에 들어가요 — 창을 닫고 뒤 창의 «저장»을 눌러야 저장돼요' : '쓰는 대로 원래 칸에 들어가 저장돼요 (저장 표시는 화면 위쪽)';
  pv(false); paintCnt(ta.value); paintList();
  const rt = toText(W.ed); W.last = rt;      // 창이 읽은 모습이 기준 — 손대지 않으면 원래 칸에 아무것도 넣지 않는다
  if(O.C.richBody(rt) !== O.C.richBody(ta.value)){ lock('이 글은 «넓게 쓰기»로 열 수 없는 모양이에요 — 창을 닫고 원래 칸에서 고쳐 주세요. (글은 그대로예요)'); return; }
  setTimeout(() => { if(W && W.ta === ta){ W.ed.focus(); caretEnd(W.ed.lastChild || W.ed); } }, 30);
}
function pv(on){ W.pv = !!on; const p = W.box.querySelector('.rk-pv'); p.style.display = on ? '' : 'none'; W.ed.style.display = on ? 'none' : ''; W.box.querySelector('[data-rk="pv"]').classList.toggle('on', !!on);
  W.box.querySelectorAll('.rk-tl .rk-b').forEach(b => { b.disabled = !!on; });
  if(on) p.innerHTML = O.C.richHTML(toText(W.ed)) || '<span style="color:var(--ink-3)">(비어 있음)</span>'; }
function holdUI(){ if(!W || !W.box) return; W.box.querySelectorAll('[data-rk="go"],[data-rk="prev"],[data-rk="next"],[data-rk="close"]').forEach(b => { b.classList.toggle('rk-wait', !!W.hold); }); }
function leave(){ if(!W || W.locked) return; W.comp = false; sync(); const ta = W.ta; if(ta && ta.isConnected && ta.value !== W.orig) ta.dispatchEvent(new Event('change', { bubbles: true })); }      // 바꾼 것이 있을 때만 알림 (열었다 닫기만 하면 «고친 것이 있어요»가 뜨지 않게)
const held = () => { if(W && W.hold && !W.locked){ say('먼저 위 노란 띠에서 «바뀐 글 불러오기»나 «내가 쓴 글로 넣기»를 골라 주세요'); const w = W.box.querySelector('.rk-warn'); if(w) w.scrollIntoView({ block: 'nearest' }); return true; } return false; };
function drop(){ if(!W) return;
  if(W.hold || W.locked){ try{ const t = O.C.richBody(toText(W.ed)); if(t.trim() && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => say('넣지 못한 글을 복사해 두었어요 — 붙여넣기(Ctrl+V)로 되살릴 수 있어요'), () => {}); }catch(e){} }
  W.ov.remove(); document.removeEventListener('keydown', onEsc, true); window.removeEventListener('hashchange', drop); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); W = null; }      // 화면이 다른 칸으로 옮겨 감 — 더 쓰지 않고 닫기만
function onHide(){ if(W && !W.locked && !W.hold) sync(); }
export function close(){
  if(!W) return; if(held()) return; leave(); const ta = W.ta; window.removeEventListener('hashchange', drop); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); W.ov.remove(); document.removeEventListener('keydown', onEsc, true); W = null;
  if(ta && ta.isConnected){ try{ ta.focus(); }catch(e){} }
}
function onEsc(e){ if(e.key === 'Escape' && W && !e.isComposing){ e.preventDefault(); e.stopPropagation(); close(); } }
export function open(ta){
  if(!usable(ta) || W) return; css(); hideBtn(true);
  const ov = ce('div', 'rk-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '넓게 쓰기');
  const group = groupOf(ta);
  ov.innerHTML = `<div class="rk-box${group.length > 1 ? '' : ' solo'}">
    <div class="rk-list" role="navigation" aria-label="학생 목록"></div>
    <div class="rk-main">
      <div class="rk-hd"><b class="rk-who"></b><small class="rk-what"></small><span style="flex:1"></span><button type="button" class="rk-b" data-rk="pv" title="출력에 나갈 모양으로 보기">👀 <span class="t">출력 모양</span></button><button type="button" class="rk-b" data-rk="close" aria-label="닫기">✕ <span class="t">닫기</span></button></div>
      <div class="rk-tl" role="toolbar" aria-label="글 모양">
        <button type="button" class="rk-b" data-rk="num" title="번호 매기기"><i>1.</i> <span class="t">번호 매기기</span></button>
        <button type="button" class="rk-b" data-rk="bul" title="글머리표"><i>•</i> <span class="t">글머리표</span></button>
        <button type="button" class="rk-b" data-rk="in" title="들여쓰기 (Tab)"><i>→</i> <span class="t">들여쓰기</span></button>
        <button type="button" class="rk-b" data-rk="out" title="내어쓰기 (Shift+Tab)"><i>←</i> <span class="t">내어쓰기</span></button>
        <button type="button" class="rk-b" data-rk="bold" title="굵게 (Ctrl+B)"><i>가</i> <span class="t">굵게</span></button>
        <button type="button" class="rk-b" data-rk="und" title="밑줄 (Ctrl+U)"><i style="text-decoration:underline">가</i> <span class="t">밑줄</span></button>
        <button type="button" class="rk-b" data-rk="clr" title="고른 줄의 번호 · 굵게 · 밑줄을 지워요">↺ <span class="t">모양 지우기</span></button>
      </div>
      <div class="rk-warn" style="display:none" role="alert"></div>
      <div class="rk-body"><div class="rk-ed" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="글 쓰는 곳"></div><div class="rk-pv" style="display:none"></div></div>
      <div class="rk-ft"><span class="rk-save"></span><span class="sp"></span><span class="rk-cnt"></span>${group.length > 1 ? '<button type="button" class="rk-b" data-rk="prev">← 이전 학생</button><button type="button" class="rk-b p" data-rk="next">다음 학생 →</button>' : '<button type="button" class="rk-b p" data-rk="close">다 썼어요</button>'}</div>
    </div></div>`;
  document.body.appendChild(ov);
  W = { ov, box: ov.querySelector('.rk-box'), ed: ov.querySelector('.rk-ed'), group, hash: location.hash };
  window.addEventListener('hashchange', drop); document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', onHide);
  const ed = W.ed;
  ov.addEventListener('mousedown', e => { if(e.target.closest('.rk-tl')) e.preventDefault(); if(e.target === ov) e.preventDefault(); });      // 도구를 눌러도 고른 글이 풀리지 않게
  ov.addEventListener('click', e => { const b = e.target.closest('[data-rk]'); if(!b || b.disabled) return; const k = b.dataset.rk;
    if(k === 'close'){ close(); return; }
    if(k === 'pv'){ pv(!W.pv); return; }
    if(k === 'theirs'){ const ta = resolveTa(); if(ta) load(ta); else lock('화면이 바뀌어 이 글을 이어 쓸 수 없어요 — 창을 닫고 다시 열어 주세요.'); return; }
    if(k === 'mine'){ W.force = true; W.hold = false; W.last = null; holdUI(); sync(); ed.focus(); try{ caretEnd(ed.lastChild || ed); }catch(e2){} return; }
    if(k === 'go' || k === 'prev' || k === 'next'){ if(W.locked){ say('이 글을 먼저 복사해 두고 창을 닫아 주세요'); return; } if(held()) return; const g = W.group[Number(b.dataset.i)]; const t = g && grpTa(g); if(!usable(t)) return; leave(); load(t); return; }
    if(W.locked || W.pv) return; ed.focus();
    if(k === 'num') listCmd('n'); else if(k === 'bul') listCmd('b'); else if(k === 'in') indentCmd(1); else if(k === 'out') indentCmd(-1); else if(k === 'clr') clearCmd();
    else if(k === 'bold'){ document.execCommand('bold'); sync(); } else if(k === 'und'){ document.execCommand('underline'); sync(); } });
  ed.addEventListener('compositionstart', () => { W.comp = true; });
  ed.addEventListener('compositionend', () => { W.comp = false; after(); });
  const after = () => { if(!W || W.comp || W.locked) return; tidy(ed); mkOut(ed); renumber(ed); decorate(ed); sync(); };
  ed.addEventListener('beforeinput', e => { if(/^(formatItalic|formatStrikeThrough|formatSuperscript|formatSubscript|formatFontName|formatFontColor|formatBackColor|formatJustify\w*|insertFromDrop|insertHorizontalRule|insertLink)$/.test(e.inputType || '')) e.preventDefault(); });
  ed.addEventListener('input', e => {
    if(e.isComposing || W.comp){ sync(); return; }      // 조합 중 — 화면은 그대로 두고 원래 칸에만 넣음
    if(e.inputType === 'insertParagraph' && !W.pasting){ const r = selRange(); const cur = r && lineOf(ed, r.startContainer); const prev = cur && cur.previousElementSibling; const pl = prev && liOf(prev);
      if(pl){ const body = (prev.textContent || '').replace(MK, '');
        if(!body.trim() && !(cur.textContent || '').replace(MK, '').trim()){ stripMk(prev); cur.remove(); caretEnd(prev); }      // 빈 목록 줄에서 Enter — 목록 끝
        else { if(liOf(cur)) stripMk(cur); cur.dataset.lv = String(pl.lv); setMk(cur, pl.num ? (pl.n + 1) + '.' : '•'); }
        renumber(ed); } }
    after(); });
  ed.addEventListener('keydown', e => {
    if(e.isComposing || e.keyCode === 229) return;
    if((e.ctrlKey || e.metaKey) && /^[iI]$/.test(e.key)){ e.preventDefault(); return; }
    if(e.key === 'Tab'){ e.preventDefault(); if(selLines(ed).some(liOf)) indentCmd(e.shiftKey ? -1 : 1); return; }
    if(e.key === 'Backspace'){ const r = selRange(); if(!r || !r.collapsed) return; const d = lineOf(ed, r.startContainer); const li = d && liOf(d);
      if(li && caretOff(d) === li.mk.length + 1){ e.preventDefault(); setMk(d, null); renumber(ed); decorate(ed); sync(); } } });
  ed.addEventListener('paste', e => { e.preventDefault(); if(W.locked) return;
    let t = ((e.clipboardData || window.clipboardData).getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/\u200B/g, ''); if(!t) return; if(t.length > 20000) t = t.slice(0, 20000);
    W.pasting = true;
    try{ t.split('\n').forEach((l, i) => { if(i) document.execCommand('insertParagraph'); if(l) document.execCommand('insertText', false, l); }); } finally { W.pasting = false; }
    after(); });
  ed.addEventListener('drop', e => e.preventDefault());
  document.addEventListener('keydown', onEsc, true);
  load(ta);
}
/* ── «⤢ 넓게 쓰기» 단추 — 긴 글 칸에 커서가 있을 때 그 칸 오른쪽 위 ── */
function place(){ if(!BTN || !FOC || !FOC.isConnected){ hideBtn(true); return; } const r = FOC.getBoundingClientRect(); const w = BTN.offsetWidth || 96;
  if(r.bottom < 0 || r.top > innerHeight){ BTN.style.display = 'none'; return; } BTN.style.display = '';
  BTN.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.right - w - 6)) + 'px'; BTN.style.top = Math.max(4, r.top - 30) + 'px'; }
function showBtn(ta){ css(); clearTimeout(HIDE_T); FOC = ta;
  if(!BTN){ BTN = ce('button', 'rk-open', '⤢ 넓게 쓰기'); BTN.type = 'button'; BTN.title = '넓은 창에서 번호 매기기 · 글머리표 · 굵게 등을 쓰며 편하게 써요';
    BTN.addEventListener('mousedown', e => e.preventDefault());
    BTN.addEventListener('click', () => { const t = FOC; if(usable(t)) open(t); }); }
  const home = ta.closest('.mm-ov') || document.body;
  if(BTN.parentNode !== home){ if(home === document.body) home.insertBefore(BTN, home.firstChild); else home.appendChild(BTN); }
  place(); }
function hideBtn(now){ clearTimeout(HIDE_T); const go = () => { if(BTN) BTN.remove(); FOC = null; }; if(now) go(); else HIDE_T = setTimeout(go, 180); }
export function install(opt){
  if(O) return; O = opt || {};
  document.addEventListener('focusin', e => { if(W) return; if(usable(e.target)) showBtn(e.target); else if(!(BTN && e.target === BTN)) hideBtn(); });
  document.addEventListener('focusout', e => { if(e.target === FOC) hideBtn(); });
  window.addEventListener('scroll', () => { if(FOC) place(); }, true);
  window.addEventListener('resize', () => { if(FOC) place(); });
}
export const _t = { toDom, toText };
