/* ═══════════════════════════════════════════════════════════
   🖨 print-paper.js — v297 종이 쪽 나누기 공통 부품
   가정통신문 · 공유 가정통신문 · 공사 경비 · 활동 경비 · 출결 현황 · 학부모 연결 코드가 함께 씁니다.
   왜: 화면마다 브라우저에 쪽 나누기를 맡겨 넓은 표의 오른쪽이 잘리고, 둘째 쪽부터 위아래 여백이 없고,
       아이패드는 인쇄 준비 중에 내용이 먼저 지워질 수 있었습니다.
   지킬 것 (claude/00-출력-지킴-규칙.md)
     · 어떤 내용도 잘리지 않는다 — 넓은 표는 칸을 줄이고, 그래도 넘치면 그 덩어리만 줄여 모두 보이게
     · 덩어리는 통째로 다음 쪽 — 한 쪽보다 긴 표 · 글만 «줄 사이»에서 나누고 제목 · 머리줄을 다시 적는다
     · 줄이기는 transform 으로만 (zoom 은 아이패드에서 글자가 안 줄어 넘침)
     · 끝났다는 신호(afterprint)를 받고 지운다
   쓰는 법: Paper.print({ items:[요소 | 글 | {html, full}], name, css, cls, one, each, foot })  — each: 하나에 한 쪽 · one: 한 장에 담기(가장 작은 배율)
   ═══════════════════════════════════════════════════════════ */
(function(){
  if(window.Paper) return;
  const MM = 96 / 25.4;
  const CSS = `
#pz-root{display:none;color:#1F2320;color-scheme:light;font-family:'Noto Sans KR',-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;line-height:1.5}
#pz-root *{-webkit-print-color-adjust:exact;print-color-adjust:exact;animation:none!important;transition:none!important}
.pz-page{position:relative;width:210mm;height:296.4mm;box-sizing:border-box;background:#fff;overflow:hidden;break-inside:avoid;page-break-inside:avoid;break-after:page;page-break-after:always;-webkit-text-size-adjust:100%;text-size-adjust:100%}
.pz-page:last-child{break-after:auto;page-break-after:auto}
.pz-in{position:absolute;left:12mm;right:12mm;top:12mm;bottom:14mm}
.pz-in>*:first-child{margin-top:0!important}
.pz-foot{position:absolute;left:12mm;right:12mm;bottom:6mm;text-align:center;font-size:9.5px;line-height:1.3;color:#5A6560;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pz-wrap th{white-space:normal!important;word-break:keep-all}
.pz-more{font-size:.72em;font-weight:600;color:#5A6560;margin-left:6px}
@media print{
  body.pz-on{background:#fff!important;margin:0!important;padding:0!important;min-height:0!important;height:auto!important;display:block!important}
  body.pz-on>*:not(#pz-root){display:none!important}
  body.pz-on>#pz-root{display:block!important;position:static!important;left:auto!important}
  body.pz-on>#pz-root,body.pz-on>#pz-root *{visibility:visible!important}
}`;
  let root = null, DONE = null, TIMER = 0;
  const mk = (cls, html) => { const d = document.createElement('div'); if(cls) d.className = cls; if(html != null) d.innerHTML = html; return d; };
  function style(id, css){ let s = document.getElementById(id); if(!s){ s = document.createElement('style'); s.id = id; document.head.appendChild(s); } s.textContent = css; }

  /* 어둡게 보기에서도 종이는 밝은 색 — 화면이 정해 둔 «밝은» 색 이름표(:root)를 그대로 옮겨 온다 */
  function lightVars(el){
    for(const sh of document.styleSheets){ let rs; try{ rs = sh.cssRules; }catch(e){ continue; }
      for(const r of rs || []) if(r.selectorText && /^(:root|html)$/.test(r.selectorText.trim())) for(const p of r.style) if(p.startsWith('--')) el.style.setProperty(p, r.style.getPropertyValue(p)); }
  }
  const box = n => n.getBoundingClientRect();

  /* 배율로 줄이기 — 자리를 차지하는 겉상자 + transform 속상자 */
  function scale(node, k, w){
    const W = w || node.offsetWidth, out = mk('pz-sc'), inn = mk();
    inn.style.cssText = `width:${W}px;transform:scale(${k});transform-origin:0 0`;
    node.parentNode.insertBefore(out, node); out.appendChild(inn); inn.appendChild(node);
    const h = inn.offsetHeight; out.style.cssText = `width:${W * k}px;height:${Math.ceil(h * k)}px;overflow:visible`;
    return out;
  }
  /* 표 글씨 · 칸 여백만 줄이기 — 줄 단위로 나눌 수 있게 흐름은 그대로 */
  function shrink(t, k){
    const L = [...t.querySelectorAll('*')].map(e => { const c = getComputedStyle(e); return [e, parseFloat(c.fontSize), /^T[HD]$/.test(e.tagName) ? [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat) : null, parseFloat(c.minWidth) || 0]; });
    L.forEach(([e, f, p, m]) => { e.style.setProperty('font-size', (f * k).toFixed(2) + 'px', 'important'); if(p) e.style.setProperty('padding', p.map(x => (x * k).toFixed(1) + 'px').join(' '), 'important'); if(m) e.style.setProperty('min-width', (m * k).toFixed(1) + 'px', 'important'); });
  }

  /* 종이 너비에 맞추기 — 옆으로 밀어 보던 표가 종이에서는 잘렸다 */
  function fitWide(el){
    [el, ...el.querySelectorAll('*')].forEach(n => { const c = getComputedStyle(n); if(/auto|scroll/.test(c.overflowX + c.overflowY)) n.style.setProperty('overflow', 'visible', 'important'); });
    el.querySelectorAll('table').forEach(t => {
      const W = box(t.parentNode).width; if(!W) return;
      if(box(t).width > W + 1){ t.style.minWidth = '0'; }
      if(box(t).width > W + 1) t.classList.add('pz-wrap');
      for(let i = 0; i < 3 && box(t).width > W + 1; i++) shrink(t, Math.max(.7, W / box(t).width * .985));
      const w = box(t).width; if(w > W + 1) scale(t, W / w, w);
    });
    el.querySelectorAll('.rv-tg').forEach(t => { const W = box(t.parentNode).width, w = box(t).width;
      t.querySelectorAll('.tg-card').forEach(c => { for(let i = 0; i < 8 && (c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1); i++) [...c.children].forEach(x => { x.style.fontSize = (parseFloat(getComputedStyle(x).fontSize) * .92).toFixed(2) + 'px'; x.style.lineHeight = '1.15'; }); });
      const ax = t.querySelector('.tg-bd'); if(ax) t.querySelectorAll('.tg-hl').forEach(l => { const a = box(ax), q = box(l); if(q.top < a.top) l.style.transform = 'translateY(1px)'; else if(q.bottom > a.bottom) l.style.transform = 'translateY(-14px)'; });      // 맨 위 · 맨 아래 시각이 반쪽만 보이던 것
      if(w > W + 1) scale(t, W / w, w); });
  }

  /* 표 나누기 — 줄 사이에서만 · 머리줄 다시 적기 · 묶은 칸(rowspan)은 이어 붙이기 */
  function grid(t){ const occ = [], pos = new Map();
    [...t.rows].forEach((r, i) => { occ[i] = occ[i] || []; let c = 0; [...r.cells].forEach(x => { while(occ[i][c]) c++; pos.set(x, [i, c]); for(let a = 0; a < x.rowSpan; a++){ occ[i + a] = occ[i + a] || []; for(let b = 0; b < x.colSpan; b++) occ[i + a][c + b] = x; } c += x.colSpan; }); });
    return { occ, pos }; }
  function freeze(t){ if(t.dataset.pzw || t.querySelector('colgroup')) return; const { occ } = grid(t), n = Math.max(...occ.map(r => r.length)), w = [];
    occ.forEach(r => r.forEach((x, c) => { if(x && x.colSpan === 1 && !w[c]) w[c] = x.offsetWidth; }));
    const W = t.offsetWidth; for(let c = 0; c < n; c++) if(!w[c]) return;
    const g = document.createElement('colgroup'); w.forEach(x => { const k = document.createElement('col'); k.style.width = x + 'px'; g.appendChild(k); });
    t.insertBefore(g, t.firstChild); t.style.tableLayout = 'fixed'; t.style.width = W + 'px'; t.dataset.pzw = '1'; }
  function splitTable(t, lim){
    freeze(t); const rows = [...t.rows]; let hd = 0; while(hd < rows.length && [...rows[hd].cells].every(c => c.tagName === 'TH' || c.colSpan === 1 && c.closest('thead'))) hd++;
    if(hd >= rows.length) hd = 0;
    const { occ, pos } = grid(t); let cut = -1; for(let i = 0; i < rows.length; i++){ if(box(rows[i]).bottom > lim + .5) break; cut = i + 1; }
    /* 마지막 줄 옆으로 뻗은 묶은 칸이 넘칠 때도 있어 줄 아래쪽만 본다 */
    if(cut <= hd) return splitRow(t, rows, hd, lim);
    if(cut >= rows.length) return null;
    if(rows.length - cut < 2 && cut - 1 > hd) cut--;                       // 합계 한 줄만 다음 쪽에 남지 않게
    const cross = i => (occ[i] || []).some((x, c) => x && occ[i - 1] && occ[i - 1][c] === x);
    const isHead = i => i > 0 && [...rows[i - 1].cells].every(c => c.tagName === 'TH');          // 중간 제목줄이 쪽 끝에 홀로 남지 않게
    const top = box(t).top, full = box(rows[cut - 1]).bottom - top;
    for(let i = cut; i > hd + 1; i--){ if(box(rows[i - 1]).bottom - top < full * .6) break; if(!cross(i) && !isHead(i)){ cut = i; break; } }
    const rest = t.cloneNode(false), g = t.querySelector(':scope>colgroup'); if(g) rest.appendChild(g.cloneNode(true));
    const tb = document.createElement('tbody'); rest.appendChild(tb); for(let i = 0; i < hd; i++) tb.appendChild(rows[i].cloneNode(true));
    const carry = []; new Set((occ[cut] || []).filter((x, c) => x && occ[cut - 1] && occ[cut - 1][c] === x)).forEach(x => { const [i, c] = pos.get(x), s = x.rowSpan, y = x.cloneNode(true); x.rowSpan = cut - i; y.rowSpan = i + s - cut; carry.push([c, y]); });
    const first = rows[cut]; carry.sort((a, b) => a[0] - b[0]).forEach(([c, y]) => { const nx = [...first.cells].find(x => pos.has(x) && pos.get(x)[1] > c); first.insertBefore(y, nx || null); });
    for(let i = cut; i < rows.length; i++) tb.appendChild(rows[i]);
    return rest;
  }
  /* 한 줄이 종이보다 긴 표 — 그 줄의 긴 글만 나눠 이어 적는다 (못 나누면 그 줄만 떼어 줄인다 · 뒤의 줄까지 작아지지 않게) */
  function splitRow(t, rows, hd, lim){
    const r = rows[hd]; if(!r || [...r.cells].some(c => c.rowSpan > 1)) return null;
    const rest = t.cloneNode(false), g = t.querySelector(':scope>colgroup'); if(g) rest.appendChild(g.cloneNode(true));
    const tb = document.createElement('tbody'); rest.appendChild(tb); for(let i = 0; i < hd; i++) tb.appendChild(rows[i].cloneNode(true));
    const nr = r.cloneNode(false); let ok = false;
    [...r.cells].forEach(c => { const p = splitText(c, lim - (parseFloat(getComputedStyle(c).paddingBottom) || 0) - 1); if(p) ok = true; const e = p || c.cloneNode(false); nr.appendChild(e); });
    if(ok) tb.appendChild(nr); else if(rows.length - hd < 2) return null;
    for(let i = hd + 1; i < rows.length; i++) tb.appendChild(rows[i]);
    return rest;
  }
  /* 긴 글 나누기 — 글줄 사이에서만 */
  function splitText(n, lim){
    const tx = n.firstChild; if(n.childNodes.length !== 1 || tx.nodeType !== 3) return null;
    const s = tx.data, r = document.createRange(), fit = i => { r.setStart(tx, 0); r.setEnd(tx, i); return box(r).bottom <= lim; };
    let a = 0, b = s.length; while(a < b){ const m = (a + b + 1) >> 1; if(fit(m)) a = m; else b = m - 1; }
    if(a < 20 || a >= s.length) return null;
    const nl = s.lastIndexOf('\n', a - 1), sp = s.lastIndexOf(' ', a - 1); let c = s[a] === '\n' || s[a] === ' ' ? a : Math.max(nl, sp) + 1; if(c < 20) c = a;
    const rest = n.cloneNode(false); rest.textContent = s.slice(c).replace(/^[ \n]/, ''); tx.data = s.slice(0, c).replace(/\s+$/, ''); return rest;
  }
  const HEAD = '.ph,.blkhead,.st,h1,h2,h3';
  function split(n, lim){
    if(n.tagName === 'TABLE') return splitTable(n, lim);
    if(n.childNodes.length === 1 && n.firstChild.nodeType === 3) return splitText(n, lim);
    if(/flex|grid/.test(getComputedStyle(n).display) || n.matches('.rv-tg,.pz-sc,svg,img')) return null;
    const ch = [...n.children]; if(!ch.length || [...n.childNodes].some(x => x.nodeType === 3 && x.data.trim())) return null;
    const i = ch.findIndex(c => box(c).bottom > lim + .5); if(i < 0) return null;
    let part = split(ch[i], lim), mv = ch.slice(i + 1);
    if(!part){ if(!ch.slice(0, i).some(c => box(c).height && !c.matches(HEAD))) return null; let j = i; while(j > 0 && ch[j - 1].matches(HEAD)) j--; if(j < 1) return null; mv = ch.slice(j); }
    const rest = n.cloneNode(false); if(part) rest.appendChild(part); mv.forEach(x => rest.appendChild(x)); return rest;
  }

  /* 시간표 카드 — 좁은 칸에서 «…»으로 잘리던 과목 · 선생님 이름을 줄여서 모두 보이게 */
  function cards(h){
    h.querySelectorAll('.tv-card .tv-body').forEach(b => {
      const L = [...b.querySelectorAll('.tv-c-name,.tv-c-who')].filter(x => x.offsetHeight || x.offsetWidth); if(!L.length || !b.clientHeight) return;
      const cut = () => b.scrollHeight > b.clientHeight + 1 || L.some(x => x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1);
      if(!cut()) return;
      L.forEach(x => { x.style.cssText += ';display:block;-webkit-line-clamp:none;white-space:normal;overflow:visible;overflow-wrap:anywhere;line-height:1.12;margin-top:0;flex:none;max-width:100%'; });
      b.style.paddingTop = b.style.paddingBottom = '1px';
      for(let i = 0; i < 16 && cut(); i++) L.forEach(x => { x.style.fontSize = Math.max(5.5, parseFloat(getComputedStyle(x).fontSize) * .94).toFixed(2) + 'px'; });
    });
  }
  /* 어둡게 보기 — 재고 찍는 동안만 밝은 모양 (어두운 카드 · 표가 종이에 찍히지 않게) */
  let DARK = false; const HT = document.documentElement;
  const light = on => { if(on){ if(HT.getAttribute('data-theme') === 'dark'){ DARK = true; HT.setAttribute('data-theme', 'light'); } } else if(DARK){ DARK = false; HT.setAttribute('data-theme', 'dark'); } };

  function build(o){
    done(); light(true);
    try{ return lay(o); }finally{ if(!document.body.classList.contains('pz-on')) light(false); }
  }
  function lay(o){
    style('pz-css', CSS + (o.css || ''));
    root = mk(); root.id = 'pz-root'; lightVars(root);
    root.style.cssText += ';display:block;position:absolute;left:-12000px;top:0;width:210mm'; document.body.appendChild(root);
    let pg = null, inn = null, lim = 0;
    const page = full => { pg = mk('pz-page' + (full ? ' pz-full' : '')); inn = mk('pz-in' + (o.cls ? ' ' + o.cls : '')); pg.appendChild(inn); root.appendChild(pg); lim = box(inn).bottom; };
    const over = el => box(el).bottom > lim + .5;
    const items = (o.items || []).filter(Boolean).map(x => { if(x instanceof Element) return { el: x.cloneNode(true) }; if(typeof x === 'string') return { el: mk('', x).firstElementChild }; return Object.assign({ el: x.el ? x.el.cloneNode(true) : mk('', x.html).firstElementChild }, x.full ? { full: 1 } : {}); }).filter(x => x.el);
    items.forEach(x => x.el.querySelectorAll('.rv-t').forEach(n => { if(n.childNodes.length === 1 && n.firstChild.nodeType === 3) n.firstChild.data = n.firstChild.data.replace(/^\s*\n/, '').replace(/\s+$/, '').replace(/\n[ \t]*(\n[ \t]*){4,}/g, '\n\n\n'); }));      // 빈 줄만 길게 이어져 제목만 있는 쪽이 생기지 않게
    items.forEach(x => [x.el, ...x.el.querySelectorAll('[id]')].forEach(n => n.removeAttribute('id')));
    /* 한 장 보고서 — 조금 넘치면 한 장에 담는다 (너무 작아질 것 같으면 원래 크기로 여러 장) */
    if(o.one){
      page(); const all = mk(o.cls || ''); items.forEach(x => all.appendChild(x.el.cloneNode(true))); inn.className = 'pz-in'; inn.appendChild(all); fitWide(all);
      const W = box(inn).width, H = box(inn).height; let z = 1;
      for(let i = 0; i < 5; i++){ all.style.width = W / z + 'px'; const h = box(all).height; if(h * z <= H) break; z = Math.min(z * .985, H / h); }
      all.style.width = W / z + 'px';
      if(z >= o.one && box(all).height * z <= H + .5){ if(z < 1) scale(all, z, W / z); inn = null; items.length = 0; } else { pg.remove(); pg = inn = null; }
    }
    for(const it of items){
      let el = it.el;
      if(it.full){ page(true); inn.appendChild(el); pg = inn = null; continue; }
      if(!inn || o.each) page();
      inn.appendChild(el); fitWide(el); cards(el);
      if(!over(el)) continue;
      /* 어차피 한 쪽보다 긴 덩어리는 남은 자리가 넉넉하면 여기서부터 적는다 (앞 쪽이 텅 비지 않게) */
      const H = box(inn).height, here = box(el).height > H && lim - box(el).top > H * .3;
      if(!here && inn.children.length > 1){ const prev = el.previousElementSibling, hd = prev && prev.matches(HEAD) && inn.children.length > 2 ? prev : null; page(); if(hd) inn.appendChild(hd); inn.appendChild(el); }      // 통째로 다음 쪽 (작은 제목은 따라간다)
      for(let g = 0; g < 200 && over(el); g++){
        const rest = o.each ? null : split(el, lim);      // 시간표처럼 «하나에 한 쪽»이면 나누지 않고 조금 줄인다
        if(!rest && g === 0 && inn.children.length > 1 && here){ page(); inn.appendChild(el); if(!over(el)) break; continue; }
        if(!rest){ const k = (lim - box(el).top) / box(el).height; scale(el, Math.min(1, k * .998), el.offsetWidth); break; }      // 나눌 수 없는 덩어리는 줄여서 한 쪽에
        if(over(el)) scale(el, Math.min(1, (lim - box(el).top) / box(el).height * .998), el.offsetWidth);
        const h = el.querySelector(':scope>.ph') || el.querySelector(':scope>*>.ph'); if(h && !rest.querySelector(':scope>.ph')){ const h2 = h.cloneNode(true); if(!h2.querySelector('.pz-more')) h2.insertAdjacentHTML('beforeend', '<span class="pz-more">(이어서)</span>'); rest.insertBefore(h2, rest.firstChild); }
        page(); inn.appendChild(rest); el = rest;
      }
    }
    const ps = [...root.children], nf = ps.filter(p => !p.classList.contains('pz-full'));
    if(o.foot != null) nf.forEach((p, i) => { const f = mk('pz-foot'); f.textContent = [o.foot, nf.length > 1 ? `${i + 1} / ${nf.length}` : ''].filter(Boolean).join(' · '); p.appendChild(f); });
    check(true);
    root.style.cssText += ';display:none;left:auto;position:static'; return root;
  }
  /* 마지막 안전장치 — 쪽마다 다시 재서 넘치면 그 쪽만 줄인다 · 돌려주는 값 = 넘친 쪽 수 */
  function check(fix){
    if(!root) return 0; let n = 0; const st = root.style.cssText; if(getComputedStyle(root).display === 'none') root.style.cssText += ';display:block;position:absolute;left:-12000px;top:0;width:210mm';
    root.querySelectorAll('.pz-in').forEach(p => { const was = p.style.transform; p.style.transform = ''; const R = box(p); let b = R.bottom, r = R.right; 
      p.querySelectorAll('*').forEach(x => { const q = box(x); if(!q.width || !q.height || x.closest('.rv-cover')) return; if(q.bottom > b) b = q.bottom; if(q.right > r) r = q.right; });
      const k = Math.min(R.height / (b - R.top), R.width / (r - R.left)); if(k < .9985){ n++; if(fix){ p.style.transformOrigin = '0 0'; p.style.transform = `scale(${(k * .999).toFixed(4)})`; } } if(!fix) p.style.transform = was; });
    root.style.cssText = st; if(n && fix) console.warn('종이 출력 — 넘친 쪽을 줄여 맞춤', n); return n;
  }
  function on(){ light(true); style('pz-page', '@page{size:A4 portrait;margin:0}'); document.body.classList.add('pz-on'); }
  function done(){ clearTimeout(TIMER); light(false); if(DONE){ window.removeEventListener('afterprint', DONE); DONE = null; } document.body.classList.remove('pz-on'); const s = document.getElementById('pz-page'); if(s) s.remove(); if(root){ root.remove(); root = null; } }
  function arm(){ DONE = () => done(); window.addEventListener('afterprint', DONE); clearTimeout(TIMER); TIMER = setTimeout(done, 180000); }      // 신호가 없는 기기는 3분 뒤
  const soon = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  async function print(o){
    build(o); const r = root;
    /* 글꼴 · 그림이 다 들어온 뒤 다시 짠다 — 늦게 들어오면 줄 수가 달라져 넘칠 수 있다 */
    const fam = getComputedStyle(root).fontFamily, tx = [...new Set(root.textContent)].join('').slice(0, 1500);
    if(document.fonts) await soon(Promise.all(['400', '700', '800', '900'].map(w => document.fonts.load(`${w} 12px ${fam}`, tx))).then(() => document.fonts.ready), 2500);
    await soon(Promise.all([...root.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(k => { i.onload = i.onerror = k; }))), 3000);
    if(root !== r) return;                      // 그새 다시 눌렀으면 뒤의 것만
    build(o); on(); arm(); const r2 = root, go = () => window.print();
    await new Promise(k => setTimeout(k, 60)); if(root !== r2) return;
    if(window.FN && FN.printAs) FN.printAs(o.name || null, go); else go();
  }
  /* 가정통신문 모양 — 작성 화면과 공유 화면이 같은 종이로 나오게 한곳에 */
  const FAMILY = `
#pz-root .pblk{margin:0 0 8mm}
#pz-root .ph{font-size:16px;font-weight:900;color:var(--gd);border-bottom:2.5px solid var(--gd);padding-bottom:5px;margin-bottom:9px}
#pz-root .m-alt,#pz-root .m-hint,#pz-root .kv-copy{display:none!important}
#pz-root .tbwrap.has-malt>.rv-tbwrap{display:block!important}
#pz-root .rv-tb th,#pz-root .rv-tb td{padding:8px 9px}
#pz-root .rv-tb td.nwc{white-space:nowrap}
#pz-root .rv-tb td:empty{min-width:42px}
#pz-root .rv-tb.rv-bg{font-size:12px}#pz-root .rv-tb.rv-bg .acc{min-width:88px;gap:6px;justify-content:space-between}#pz-root .rv-tb.rv-bg .accq{min-width:52px}
#pz-root .rv-kv th{max-width:none}
#pz-root .rv-t{overflow-wrap:anywhere}
#pz-root .pcover{height:100%;margin:0}
#pz-root .pz-full .pz-in{bottom:12mm}
#pz-root .pcover .rv-cover{width:100%;height:100%;box-sizing:border-box;margin:0;display:flex;flex-direction:column;justify-content:center}
#pz-root .pcover .rv-cover.cv-band,#pz-root .pcover .rv-cover.cv-duotone{justify-content:stretch}
#pz-root .pcover .cbig{font-size:42px;letter-spacing:4px;line-height:1.4}
#pz-root .pcover .csub{font-size:17px;margin-top:14px}
#pz-root .pcover .cmeta{font-size:14px;margin-top:26px;line-height:2.1}
#pz-root .pcover .clogo{height:84px;max-width:260px;margin-bottom:22px}
#pz-root .pcover .cv-band .cband{padding:22px}
#pz-root .pcover .cv-band .cband .clogo{height:52px;margin:0}
#pz-root .pcover .cv-band .cbody,#pz-root .pcover .cv-duotone .cbody,#pz-root .pcover .cv-elegant .cinner{flex:1;display:flex;flex-direction:column;justify-content:center}
#pz-root .pcover .rv-cover.cv-ribbon{flex-direction:row}
#pz-root .pcover .cv-ribbon .rb-body{display:flex;flex-direction:column;justify-content:center}`;
  window.Paper = { print, build, on, done, check, cards, FAMILY, get root(){ return root; } };
})();
