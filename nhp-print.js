/* ═══════════════════════════════════════════════════════════
   🖨 nhp-print.js — 나학평 A4 쪽 나눔 · 인쇄 · PDF (v141)
   · 문서(ReportDoc)를 A4 쪽에 차례로 담는다 — 표가 쪽을 넘으면 «줄 단위»로 나누고 머리 줄을 다음 쪽에 다시 단다
     (범위 칸처럼 위아래로 묶인 줄은 함께 · 출결 · 시험 표는 통째로 · 제목만 쪽 끝에 홀로 남지 않게)
   · 아주 긴 글 한 칸은 문단 · 문장에서 나눠 다음 쪽으로 잇는다
   · 인쇄와 PDF가 같은 쪽을 쓴다 (화면에서 본 그대로 나온다)
   · v144 표지 모양(opt.cover) · 속지 모양(opt.inner: old · a · c) — A · C 는 쪽 머리 · 첫 쪽 학생 정보 줄 · 바닥 쪽 번호가 따로
   · v184 쪽 넘김 다듬기
       - v296 과목은 두 쪽에 걸치지 않음 — 다 안 들어가면 크기와 상관없이 통째로 다음 쪽 (한 쪽보다 긴 칸만 새 쪽부터 나눔)
       - 쪽을 넘겨 이어지는 칸은 새 쪽 맨 위에 «03 국어 · 이어서» 작은 제목 (어느 칸이 이어지는지 바로 보이게)
       - «교과 학습활동» 같은 큰 제목은 다음 칸과 함께 쪽을 넘김 (쪽 끝에 홀로 남지 않게)
       - 브라우저 인쇄에서 쪽 높이를 A4보다 아주 조금 작게 — 쪽 끝이 다음 장 맨 위로 밀려 잘리지 않게
   v294 쪽 안의 남는 자리를 고르게 (현우님 «B-2») + 교표 워터마크
       - 쪽을 다 나눈 뒤, 쪽마다 남는 자리를 과목 사이 → 긴 글 줄 사이 → 표 줄 높이 차례로 나눔 (글 · 글자 크기 · 차례 · 쪽 수는 그대로)
       - 많이 남는 쪽(5분의 1 넘게)은 위로 모으고 조금만 넉넉히, 나머지는 아래 여유로
       - 교표만 모든 속지 가운데에 아주 연하게 (opt.wm · 표지와 검토용 출력에는 없음)
   ═══════════════════════════════════════════════════════════ */
import * as C from './nhp-core.js?v=296';      // v283 핵심 계산 파일이 바뀌어 주소만 새로 (이 파일의 동작은 그대로)
const TH = C.TH;

export const PAGE = { w: 794, h: 1123, m: 57, foot: 22 };   // A4 · 여백 15mm
const INNER_H = PAGE.h - PAGE.m * 2 - PAGE.foot;

export const PAGE_CSS = `
.np-host{position:absolute;left:-12000px;top:0;width:${PAGE.w}px;visibility:hidden;pointer-events:none}
.np{width:${PAGE.w}px;height:${PAGE.h}px;background:#fff;position:relative;overflow:hidden;box-shadow:0 2px 14px rgba(0,0,0,.14);margin:0 auto 18px;color:#15181A}
.np .np-in{position:absolute;left:${PAGE.m}px;right:${PAGE.m}px;top:${PAGE.m}px;height:${INNER_H}px;overflow:hidden}
.np .np-cv{position:absolute;left:${PAGE.m}px;right:${PAGE.m}px;top:${PAGE.m}px;bottom:${PAGE.m}px}
.np .np-ft{position:absolute;left:${PAGE.m}px;right:${PAGE.m}px;bottom:${PAGE.m - 30}px;height:16px;display:flex;justify-content:space-between;font:600 9.5px/16px 'Noto Sans KR','Noto Sans',sans-serif;color:#8B948F;letter-spacing:.02em}
.np .np-in > .nb:last-child{margin-bottom:0}
/* v295 줄여 보기는 zoom 이 아니라 transform 으로 — 아이패드 사파리는 zoom 에서 쪽만 줄이고 글자는 그대로 두어 쪽 끝이 잘렸음 (transform 은 다 그린 쪽을 그림처럼 줄여 어디서나 같음) */
.np,.np-host{-webkit-text-size-adjust:100%;text-size-adjust:100%}
.np-pages{display:flex;flex-direction:column;align-items:center;width:max-content;min-width:100%}
.np-pages > .np{flex:none;transform:scale(var(--np-zoom,1));transform-origin:center;margin:calc(${PAGE.h / 2}px*(var(--np-zoom,1) - 1)) calc(${PAGE.w / 2}px*(var(--np-zoom,1) - 1)) calc(${PAGE.h / 2}px*(var(--np-zoom,1) - 1) + 18px*var(--np-zoom,1))}
.nr .nh.nhc,.nr.th-a .nh.nhc,.nr.th-c .nh.nhc{display:flex;align-items:baseline;gap:8px;margin:0 0 6px;padding:0;border:0;font-size:11.5px;font-weight:700;line-height:1.4;color:#5A6560;grid-template-columns:none}
.nr .nh.nhc:after,.nr.th-a .nh.nhc:after{display:none}
.nr .nh.nhc .t,.nr.th-a .nh.nhc .t,.nr.th-c .nh.nhc .t{font-family:inherit;font-size:11.5px;font-weight:800;letter-spacing:0;color:#1E3932;padding:0;display:inline}
.nr .nh.nhc .cn{font-size:10.5px;font-weight:700;color:#00704A}
.nr:not(.th-a):not(.th-c) .nh.nhc .t{color:#15181A}
.nr:not(.th-a):not(.th-c) .nh.nhc .cn{color:#3557A8}
@media print{
  @page{size:A4;margin:0}
  html,body{background:#fff!important}
  body.np-printing > *:not(#np-print-root){display:none!important}
  #np-print-root{display:block!important}
  #np-print-root .np{box-shadow:none;margin:0;page-break-after:always;break-after:page;height:296.6mm}
  #np-print-root .np:last-child{page-break-after:auto;break-after:auto}
}
#np-print-root{display:none}
.np .np-wm{position:absolute;left:${(PAGE.w - 420) / 2}px;top:${Math.round((PAGE.h - 452) / 2)}px;width:420px;height:auto;opacity:.055;pointer-events:none;z-index:3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.np .np-mk{position:absolute;left:-60px;right:-60px;top:44%;text-align:center;transform:rotate(-26deg);font:800 96px/1 'Noto Sans KR','Malgun Gothic',sans-serif;letter-spacing:14px;color:rgba(192,57,43,.11);pointer-events:none;z-index:4}
.np .np-mkb{position:absolute;right:${PAGE.m}px;top:${PAGE.m - 34}px;font:700 10px/18px 'Noto Sans KR','Malgun Gothic',sans-serif;color:#B03A2E;background:#FDEDEC;border:1px solid #E6B0AA;border-radius:4px;padding:0 8px;z-index:5}
` + TH.CHROME_CSS + TH.COVER_CSS;
export function ensureCSS(){
  if(!document.getElementById('nr-css')){ const s = document.createElement('style'); s.id = 'nr-css'; s.textContent = C.REPORT_CSS; document.head.appendChild(s); }
  if(!document.getElementById('np-css')){ const s = document.createElement('style'); s.id = 'np-css'; s.textContent = PAGE_CSS; document.head.appendChild(s); }
}
function el(html){ const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export async function fontsReady(){ try{ if(document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, TH.fontWait()))]); }catch(e){} }      // v295 글꼴이 안 와도 멈추지 않게 (기다림에 끝을 둠)
function imgsReady(root){
  const ims = Array.from(root.querySelectorAll('img'));
  return Promise.all(ims.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 6000); })));
}

/* v184 소제목 줄 — 표 가운데 머리 줄 · 한 칸짜리 굵은 짧은 줄(«1학기 암송» 같은) */
const isLead = (r, nc) => !!r && (!!r.hd || ((r.cells || []).length === 1 && nc > 1 && Math.max(1, Number(r.cells[0].cs) || 1) >= nc && !!r.cells[0].b && String(r.cells[0].x || '').length <= 40));
/* 표 줄 묶음 — 위아래로 묶인 칸(rowspan)이 걸친 줄은 한 묶음 · 머리 줄(hd)은 따로 */
export function rowGroups(t){
  const rows = t.rows || [];
  const heads = [], groups = [];
  let i = 0;
  while(i < rows.length && rows[i].hd){ heads.push(i); i++; }
  if(t.keep){ if(i < rows.length) groups.push(rows.slice(i).map((r, k) => i + k)); return { heads, groups }; }
  const nc = C.colCount(t);
  // v184 표 가운데 머리 줄 · 한 칸짜리 굵은 소제목 줄(«1학기 암송» 같은)은 다음 줄 묶음과 함께 — 쪽 끝에 소제목만 남지 않게
  const lead = r => isLead(r, nc);
  while(i < rows.length){
    const start = i;
    while(i < rows.length - 1 && lead(rows[i])) i++;
    let end = i;
    for(let j = start; j <= end; j++){
      (rows[j].cells || []).forEach(c => { const rs = Math.max(1, c.rs || 1); if(j + rs - 1 > end) end = Math.min(rows.length - 1, j + rs - 1); });
    }
    const g = []; for(let j = start; j <= end; j++) g.push(j);
    groups.push(g); i = end + 1;
  }
  return { heads, groups };
}
let THEME = 'old';      // 지금 쪽 나눔이 쓰는 속지 모양 (paginate 안에서만 바뀜)
let NOHD = false, NCOL = 0;       // v146 지금 그리는 표에 머리 줄이 없음 → 줄 첫 칸 음영 · 표의 칸 수
function tableShell(t){
  NOHD = !(t.rows || []).some(r => r.hd); NCOL = C.colCount(t);
  // v145 줄이 둘 이상인 표(몸 줄 ZEBRA_MIN 이상)는 모던 · 클래식 속지에서 한 줄 걸러 옅은 음영 — 쪽 나눔이 끝난 뒤 쪽 조각마다 칠함 (재는 높이는 그대로)
  const zb = THEME !== 'old' && (t.rows || []).filter(r => !r.hd).length >= TH.ZEBRA_MIN;
  return el(`<table class="${C.esc((t.cls || '') + (t.auto ? ' auto' : ''))}"${zb ? ' data-zb="1"' : ''}>${C.colgroupHTML(t, THEME)}<tbody></tbody></table>`);
}
function stripe(root){
  root.querySelectorAll('table[data-zb]').forEach(tb => { let k = 0; tb.querySelectorAll('tr').forEach(tr => { if(tr.classList.contains('hd')) return; if(k % 2 === 1) tr.classList.add('z'); k++; }); });
}
function rowEl(r){
  const tb = el(`<table><tbody>${`<tr${r.hd ? ' class="hd"' : ''}>${(r.cells || []).map((c, i) => {
    const cls = C.cellClass(c, false, r.hd, i, NOHD, C.rowFull(r, NCOL));
    return `<td${c.cs > 1 ? ` colspan="${Number(c.cs) | 0}"` : ''}${c.rs > 1 ? ` rowspan="${Number(c.rs) | 0}"` : ''}${cls ? ` class="${cls}"` : ''}>${C.cellText(c, false, THEME)}</td>`;
  }).join('')}</tr>`}</tbody></table>`);
  return tb.querySelector('tr');
}
/* 아주 긴 글 칸 나누기 — 문단 → 문장 → 글자 */
//   조각마다 뒤의 줄바꿈 · 띄어쓰기를 붙여 둔다 (이어 붙이면 원래 글 그대로) · 한 조각이 또 한 쪽보다 길면 그 조각을 다시 나눈다
function splitText(x){
  const s = String(x || '');
  const paras = s.split(/\n/);
  if(paras.length > 1) return { pieces: paras.map((p, i) => i < paras.length - 1 ? p + '\n' : p), sep: '' };
  const sent = s.match(/[^.!?。]+[.!?。]+["'”’)]*\s*|[^.!?。]+$/g);
  if(sent && sent.length > 1) return { pieces: sent, sep: '' };
  const out = []; for(let i = 0; i < s.length; i += 40) out.push(s.slice(i, i + 40));
  return { pieces: out.length ? out : [''], sep: '' };
}
const joinP = (ps, a, z) => ps.slice(a, z + 1).join('').replace(/\n+$/, '');
/* 더 나눌 수 있으면 조각 k 를 잘게 (줄바꿈은 마지막 조각에 그대로) */
function refine(ps, k){
  const raw = ps[k], tail = /\n$/.test(raw) ? '\n' : '';
  const sub = splitText(raw.replace(/\n$/, '')).pieces;
  if(sub.length < 2) return false;
  sub[sub.length - 1] += tail;
  ps.splice(k, 1, ...sub);
  return true;
}

/* v184 쪽을 넘겨 이어지는 칸의 작은 제목 — «03 국어 · 이어서» (교사 이름 · 곁 글은 빼고 이름만) */
function contHeadHTML(b, lang, no, theme){
  const h = b.h || {}, en = lang === 'en', KH = C.KEY_HEAD;
  let t = h.t === 'subj' ? (h.name || '') : h.t === 'hr' ? (h.name || (en ? KH.hr[1] : '담임평가'))
    : h.t === 'fixed' ? (h.x || (KH[h.key] || ['', ''])[en ? 1 : 0]) : String(h.x || '').replace(/\s*\([^)]*\)\s*$/, '');
  const n = no ? (theme === 'old' ? `${no}. ` : `${String(no).padStart(2, '0')}  `) : '';
  return `<div class="nh nhc"><span class="t">${C.esc(n + t)}</span><span class="cn">${en ? 'continued' : '이어서'}</span></div>`;
}

/* ═══ 쪽 나누기 — 문서 하나 → 쪽 요소들 ═══
   opt = { cover:true|false, coverKey:'cc1'…'old', inner:'old'|'a'|'c', shade:'0'|'1'|'2' (v145 음영), sign:{on,…}, draft, coverImg, logoImg, footL, footR(예전 모양), noStrip · mark · markBand (v255 검토용), wm:'그림 주소' (v294 교표 워터마크), even:false (v294 간격 나누기 끄기) } */
export async function paginate(doc, opt){
  doc = C.polish(doc);      // 🗂 v221 옮겨 온 원본은 그릴 때만 다듬음 (머리 줄 · 목록 제목 가운데 · 긴 서술 줄 나눔)
  opt = opt || {};
  ensureCSS();
  const theme = (opt.inner === 'a' || opt.inner === 'c') ? opt.inner : 'old';
  const coverKey = TH.coverOf(opt.coverKey || (theme === 'old' ? 'old' : TH.DEF.cover)).k;
  await fontsReady();
  await TH.fontsFor(coverKey, theme, Array.from(new Set(JSON.stringify(doc) + '교사담임이어서나의학교생활평가매우잘함보통부족노력요함')).join(''));      // v295 이 문서에 나오는 글자의 글꼴을 모두 받은 뒤에 높이를 잼
  const lang = doc.lang || 'ko';
  const G = TH.CHROME[theme] || TH.CHROME.old;
  const IH = G.innerH;
  const host = el('<div class="np-host"></div>');
  document.body.appendChild(host);
  const pages = [];
  const newPage = () => {
    if(pages.length > 300){ host.remove(); throw new Error('쪽이 너무 많아요 (300쪽 넘음) — 나학평 담당에게 알려 주세요'); }   // 혹시 모를 끝없는 쪽 나눔 막기
    const p = theme === 'old'
      ? el(`<div class="np"><div class="np-in nr${lang === 'en' ? ' en' : ''}"></div><div class="np-ft"><span></span><span></span></div></div>`)
      : el(`<div class="np np-th"><div class="np-in nr${lang === 'en' ? ' en' : ''}${C.themeClass(theme, opt.shade)}" style="top:${G.top}px;height:${IH}px"></div>${TH.runHeadHTML(theme, doc)}<div class="np-fx"></div></div>`);
    host.appendChild(p); pages.push(p); return p.querySelector('.np-in');
  };
  // 내용의 실제 아래 끝(여백 빼고)으로 잰다 · 6px 여유 — 화면 확대(미리보기) · 브라우저 인쇄에서 줄바꿈이 조금 달라져도 쪽 끝이 잘리지 않게
  const usedOf = inner => {
    const top = inner.getBoundingClientRect().top;
    let bot = top;
    for(const c of inner.children){ const b = c.getBoundingClientRect().bottom; if(b > bot) bot = b; }
    return bot - top;
  };
  const fits = inner => usedOf(inner) <= IH - 6;
  // v184 이 쪽에 «내용»이 몇 개인지 (첫 쪽 학생 정보 줄은 빼고)
  const contentN = inner => Array.from(inner.children).filter(c => !c.classList.contains('nis')).length;
  let carry = null;                 // 쪽 끝에 홀로 남으면 안 되는 큰 제목(«교과 학습활동») — 다음 칸이 새 쪽으로 가면 함께 감
  const toNewPage = () => {
    const old = inner;
    const take = carry && carry.parentNode === old && carry === old.lastElementChild && contentN(old) >= 2;
    if(take) carry.remove();
    inner = newPage();
    if(take) inner.appendChild(carry);
    return inner;
  };
  const freshPage = inner => { const n = contentN(inner); return n === 0 || (n === 1 && carry && carry.parentNode === inner && carry === inner.lastElementChild); };
  if(opt.cover !== false){
    const p = coverKey === 'old'
      ? el(`<div class="np np-cover"><div class="np-cv">${C.coverHTML(doc, { cover: opt.coverImg, logo: opt.logoImg })}</div></div>`)
      : el(`<div class="np np-cover">${TH.coverHTML(doc, coverKey, { emblem: opt.logoImg, contents: TH.contentsOf(doc, C.KEY_HEAD) })}</div>`);
    host.appendChild(p); pages.push(p);
    await imgsReady(p);
  }
  const wmImg = opt.wm && !opt.mark ? await wmLoad(opt.wm) : null;      // v294 교표 워터마크 (그림을 못 받으면 워터마크만 빠지고 출력은 그대로)
  THEME = theme;                    // v184 마지막 기다림 뒤에 — 두 번 겹쳐 그려도 속지 모양이 섞이지 않게 (여기부터 끝까지 기다림 없음)
  let inner = newPage();
  if(theme !== 'old' && !opt.noStrip) inner.appendChild(el(TH.infoStripHTML(doc, theme)));     // 🖨 v255 검토용 «칸마다» 출력은 학생 정보 줄 없음     // 첫 쪽 학생 정보 줄
  const nos = C.numbersFor(doc, theme);
  const blocks = doc.blocks || [];
  for(const b of blocks){
    const parts = C.blockParts(b, lang, nos[b.id], false, theme);
    const secCls = b.k === 'sec' ? 'nb ns' : b.k === 'subj' ? 'nb nsub' : 'nb';
    const hasBody = (b.tables || []).length > 0 || parts.notes.length > 0;
    // v296 과목은 두 쪽에 걸치지 않는다 (현우님) — 지금 쪽에 다 안 들어가면 언제나 다음 쪽에 통째로
    //      빈 쪽에도 조금 넘치면 줄 사이 · 칸 여백만 좁혀 한 쪽에 담고(글자 크기는 그대로), 한 쪽보다 훨씬 긴 칸만 새 쪽부터 «이어서»로 나눈다
    if(hasBody){
      const whole = el(`<section class="${secCls}">${parts.head}${(b.tables || []).map(t => C.tableHTML(t, false, theme)).join('')}${parts.notes.join('')}</section>`);
      inner.appendChild(whole);
      if(fits(inner)){ carry = null; continue; }
      whole.remove();
      if(!freshPage(inner)) toNewPage();
      inner.appendChild(whole);
      if(fits(inner) || tighten(whole, () => fits(inner), IH)){ carry = null; continue; }
      whole.remove();                 // 한 쪽보다 큰 칸 — 새 쪽에서부터 나눠 담는다
    }
    let sec = el(`<section class="${secCls}"></section>`);
    const head = el(parts.head);
    sec.appendChild(head);
    inner.appendChild(sec);
    // 제목만 있는 블록(교과 학습활동) — 다음 블록 제목과 함께 가도록, 넘치면 새 쪽
    if(!fits(inner)){ sec.remove(); toNewPage(); inner.appendChild(sec); }
    if(!hasBody){ carry = b.k === 'sec' ? sec : null; continue; }
    let headAlone = true;            // 이 쪽에서 제목 뒤에 아직 아무것도 없음
    // v184 이 쪽에 지금 칸 말고는 큰 제목(carry) · 첫 쪽 학생 정보 줄뿐인가 (= 새 쪽과 같음 — 또 넘기면 제목만 남은 쪽이 생김)
    const onlySec = () => Array.from(inner.children).every(c => c === sec || c === carry || c.classList.contains('nis'));
    const startNew = (withHead) => {
      if(headAlone && sec.childElementCount === 1 && withHead !== false){ sec.remove(); toNewPage(); inner.appendChild(sec); return sec; }
      inner = newPage();
      sec = el(`<section class="${secCls} cont"></section>`);
      sec.appendChild(el(contHeadHTML(b, lang, nos[b.id], theme)));     // v184 «03 국어 · 이어서»
      inner.appendChild(sec);
      return sec;
    };
    for(const t of (b.tables || [])){
      const { heads, groups } = rowGroups(t);
      let tbl = tableShell(t); sec.appendChild(tbl);
      let tb = tbl.querySelector('tbody');
      const addHeads = () => heads.forEach(i => tb.appendChild(rowEl(t.rows[i])));
      addHeads();
      let bodyRows = 0;
      if(!fits(inner)){ tbl.remove(); startNew(); tbl = tableShell(t); sec.appendChild(tbl); tb = tbl.querySelector('tbody'); addHeads(); }
      // 묶음 넣기 — ① 지금 쪽에 통째로 ② 작은 묶음(2줄 이하) · 통째 표는 새 쪽에 통째로 ③ 그래도 안 되면 줄 단위로 나눈다
      //   (범위 칸처럼 위아래로 묶인 칸은 쪽마다 다시 단다 · 한 줄이 한 쪽보다 길면 긴 글 칸을 문단 · 문장에서 나눈다)
      const put = rows => { const els = rows.map(rowEl); els.forEach(e => tb.appendChild(e)); if(fits(inner)) return true; els.forEach(e => e.remove()); return false; };
      const slice = (a, z) => { const drop = new Set(); (t.rows || []).forEach((r, i) => { if(i < a || i > z) drop.add(i); }); return C.dropRows(t, drop).rows; };
      const nextPage = () => { if(bodyRows === 0) tbl.remove(); startNew(); tbl = tableShell(t); sec.appendChild(tbl); tb = tbl.querySelector('tbody'); addHeads(); bodyRows = 0; };
      const fresh = () => bodyRows === 0 && onlySec() && sec.querySelectorAll('table').length === 1;
      const splitLong = r => {
        const li = (r.cells || []).reduce((m, c, i) => (String(c.x || '').length > String((r.cells[m] || {}).x || '').length ? i : m), 0);
        const ps = splitText(r.cells[li].x).pieces;
        const rich = C.richHas(r.cells[li].x);      // ✍️ v262 모양 넣은 글 — 쪽마다 나뉜 조각에도 모양 표시를 이어 붙임
        const mk = (txt, cont) => rowEl(Object.assign({}, r, { cells: r.cells.map((c, i) => i === li ? Object.assign({}, c, { x: rich && !C.richHas(txt) ? C.RICH_ON + txt : txt }) : ((cont && c.mk) ? Object.assign({}, c, { x: '' }) : c)) }));
        let k = 0, cont = false;
        while(k < ps.length){
          let fit = '', take = 0;
          for(let j = k; j < ps.length; j++){
            const txt = joinP(ps, k, j);
            const e = mk(txt, cont); tb.appendChild(e);
            const ok = fits(inner); e.remove();
            if(!ok) break;
            fit = txt; take = j - k + 1;
          }
          if(!take){
            if(!fresh()){ nextPage(); cont = true; continue; }
            if(refine(ps, k)) continue;                                                              // 빈 쪽에도 안 들어가는 조각 — 더 잘게
            tb.appendChild(mk(joinP(ps, k, k), cont)); k++; bodyRows++; headAlone = false;         // 더 못 나누는 조각 — 그대로
          } else { tb.appendChild(mk(fit, cont)); k += take; bodyRows++; headAlone = false; }
          if(k < ps.length){ nextPage(); cont = true; }
        }
      };
      for(const g of groups){
        if(put(g.map(i => t.rows[i]))){ bodyRows += g.length; headAlone = false; continue; }
        // 묶음 높이 — 쪽의 절반 아래면 새 쪽에 통째로 (범위 칸이 둘로 갈라지지 않게) · 더 크면 지금 쪽부터 나눠 채운다
        const gh = (() => { const els = g.map(i => rowEl(t.rows[i])); els.forEach(x => tb.appendChild(x)); const h = els[els.length - 1].getBoundingClientRect().bottom - els[0].getBoundingClientRect().top; els.forEach(x => x.remove()); return h; })();
        if((g.length <= 2 || t.keep || gh <= IH * 0.45) && !fresh()){
          nextPage();
          if(put(g.map(i => t.rows[i]))){ bodyRows += g.length; headAlone = false; continue; }
        }
        // 줄 단위로 — 지금 쪽부터 채운다
        let k = g[0]; const e = g[g.length - 1];
        while(k <= e){
          let best = -1;
          for(let j = k; j <= e; j++){
            const els = slice(k, j).map(rowEl); els.forEach(x => tb.appendChild(x));
            const ok = fits(inner); els.forEach(x => x.remove());
            if(!ok) break;
            best = j;
          }
          // v184 소제목 줄만 들어가면 넣지 않음 — 다음 쪽에서 내용과 함께
          if(best >= k && best < e && best - k < 2){
            let onlyLead = true; for(let j = k; j <= best; j++) if(!isLead(t.rows[j], NCOL)) { onlyLead = false; break; }
            if(onlyLead){
              if(!fresh()) best = -1;
              else {                                   // 빈 쪽 — 소제목 줄 + 다음 줄(한 쪽보다 긴 줄)을 이 쪽부터 나눠 잇는다
                slice(k, best).map(rowEl).forEach(x => tb.appendChild(x)); bodyRows += best - k + 1; headAlone = false; k = best + 1;
                splitLong(slice(k, k)[0]); k++;
                continue;
              }
            }
          }
          if(best >= k){
            slice(k, best).map(rowEl).forEach(x => tb.appendChild(x)); bodyRows += best - k + 1; headAlone = false; k = best + 1;
            if(k <= e) nextPage();
            continue;
          }
          if(!fresh()){ nextPage(); continue; }       // 한 줄도 안 들어감 — 새 쪽에서 다시
          splitLong(slice(k, k)[0]); k++;            // 빈 쪽에도 안 들어가는 한 줄 — 긴 글 칸을 나눠 잇는다
        }
      }
    }
    // 아래 설명(휴교 사유 등) — 안 들어가면 새 쪽 · 한 쪽보다 길면 문단 · 문장에서 나눠 잇는다
    const pageFresh = () => onlySec() && sec.childElementCount <= 1;
    for(const n0 of (b.notes || [])){
      const nh = C.noteHTML(n0, false); if(!nh) continue;
      let n = el(nh); sec.appendChild(n);
      if(fits(inner)){ headAlone = false; continue; }
      n.remove();
      if(!pageFresh()){ startNew(); n = el(nh); sec.appendChild(n); if(fits(inner)){ headAlone = false; continue; } n.remove(); }
      const ps = splitText(n0.p).pieces; let k = 0, first = true;
      const mkN = txt => el(C.noteHTML({ h: first ? n0.h : '', p: txt }, false) || '<div></div>');
      while(k < ps.length){
        let fit = -1;
        for(let j = k; j < ps.length; j++){ const e = mkN(joinP(ps, k, j)); sec.appendChild(e); const ok = fits(inner); e.remove(); if(!ok) break; fit = j; }
        if(fit < k){
          if(!pageFresh()){ startNew(); continue; }
          if(refine(ps, k)) continue;
          fit = k;
        }
        sec.appendChild(mkN(joinP(ps, k, fit))); headAlone = false; first = false; k = fit + 1;
        if(k < ps.length) startNew();
      }
    }
    carry = null;
  }
  // v144 마지막 «확인» 칸 (학기 설정 › 출력 모양에서 켰을 때) — 안 들어가면 새 쪽
  const sg = TH.signHTML(doc, theme === 'old' ? 'c' : theme, opt.sign);
  if(sg){ let x = el(sg); inner.appendChild(x); if(!fits(inner)){ x.remove(); inner = newPage(); inner.appendChild(el(sg)); } }
  // v184 «이어서» 제목만 남은 조각 · 빈 쪽 지우기 (마지막 쪽뿐 아니라 어디든)
  for(let i = pages.length - 1; i >= 0; i--){
    const p = pages[i]; if(p.classList.contains('np-cover')) continue;
    const pin = p.querySelector('.np-in');
    pin.querySelectorAll(':scope > section.cont').forEach(s => { if(s.childElementCount === 1 && s.firstElementChild.classList.contains('nhc')) s.remove(); });
    if(!pin.childElementCount){ p.remove(); pages.splice(i, 1); }
  }
  const body = pages.filter(p => !p.classList.contains('np-cover'));
  if(opt.even !== false) body.forEach(p => evenOut(p.querySelector('.np-in'), IH - 30, usedOf));      // v294 남는 자리 고르게 — 한 줄(24px)은 늘 남겨 둠 (다른 컴퓨터 · 인쇄에서 줄이 하나 늘어도 쪽 끝이 잘리지 않게)
  if(wmImg) body.forEach(p => p.appendChild(wmImg.cloneNode()));
  // 쪽 번호
  body.forEach((p, i) => {
    if(theme !== 'old'){ const fx = p.querySelector('.np-fx'); if(fx) fx.outerHTML = TH.footHTML(theme, doc, i + 1, body.length, { draft: opt.draft }); return; }
    const f = p.querySelectorAll('.np-ft span');
    if(f[0]) f[0].textContent = opt.footL || '';
    if(f[1]) f[1].textContent = `${opt.footR ? opt.footR + '  ·  ' : ''}${i + 1} / ${body.length}`;
  });
  // 🖨 v255 검토용 출력 — 쪽마다 흐린 «검토용» 글씨 + 위 오른쪽 띠 (학부모 원본과 섞이지 않게)
  if(opt.mark) body.forEach(p => { p.appendChild(el(`<div class="np-mk">${C.esc(opt.mark)}</div>`)); p.appendChild(el(`<div class="np-mkb">${C.esc(opt.markBand || opt.mark)}</div>`)); });
  if(theme !== 'old') stripe(host);
  host.remove();
  pages.forEach(p => p.remove());
  THEME = 'old';
  return pages;
}

/* 워터마크 그림 — 한 번만 받아 모든 학생이 함께 씀 · 6초 안에 못 받으면 이번에는 빼고, 다음 출력 때 다시 받아 봄 */
const WM = new Map();
function wmLoad(src){
  const c = WM.get(src); if(c && Date.now() < c.until) return c.p;
  const im = new Image(); im.className = 'np-wm'; im.alt = ''; im.src = src; const e = { until: Infinity };
  e.p = Promise.race([im.decode().then(() => im, () => null), new Promise(r => setTimeout(() => r(null), 6000))]).then(x => { if(!x) e.until = Date.now() + 60000; return x; });
  WM.set(src, e); return e.p;
}
/* v296 한 쪽을 조금 넘는 과목 — 칸 위아래 여백과 줄 사이만 차례로 좁혀 한 쪽에 담아 봄 (안 되면 처음 모습으로) */
function tighten(sec, ok, IH){
  const h0 = sec.getBoundingClientRect().height; if(h0 > IH * 1.35) return false;
  const T = Array.from(sec.querySelectorAll('td,.nn')).map(e => { const cs = getComputedStyle(e); return { e, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0, l: (parseFloat(cs.lineHeight) || 0) / (parseFloat(cs.fontSize) || 1), s: [e.style.paddingTop, e.style.paddingBottom, e.style.lineHeight] }; });
  for(const [p, l] of [[.7, 1.5], [.45, 1.42], [.25, 1.35]].concat(h0 <= IH - 6 ? [[.1, 1.28]] : [])){      // 혼자면 한 쪽에 들어가는 칸(첫 쪽 학생 정보 줄 때문에 넘침)은 한 번 더
    T.forEach(x => { x.e.style.paddingTop = (x.t * p).toFixed(2) + 'px'; x.e.style.paddingBottom = (x.b * p).toFixed(2) + 'px'; if(x.l > l) x.e.style.lineHeight = String(l); });
    if(ok()){ sec.dataset.tight = '1'; return true; }
  }
  T.forEach(x => { [x.e.style.paddingTop, x.e.style.paddingBottom, x.e.style.lineHeight] = x.s; });
  return false;
}
/* v294 쪽 안의 남는 자리 나누기 — 과목 사이 → 긴 글의 줄 사이 → 표 줄 높이 → (꽉 채울 쪽만) 과목 사이 한 번 더
   한 가지를 넓힐 때마다 다시 재고, 조금이라도 넘치면 그 쪽은 처음 모습으로 되돌린다 (쪽 끝이 잘리는 일은 없게) */
const EVEN = { few: { gap: 32, lh: .25, row: 6, more: 0 }, mid: { gap: 50, row: 9 }, full: { gap: 22, lh: .25, row: 9, more: 62 }, strip: .35 };
function evenOut(inner, lim, usedOf){
  const start = lim - usedOf(inner); if(start < 8) return;
  const undo = [], set = (e, k, v) => { undo.push([e, k, e.style[k]]); e.style[k] = v; };
  const back = n => { while(undo.length > n){ const [e, k, v] = undo.pop(); e.style[k] = v; } };
  // v296 다음 과목이 통째로 넘어가 남은 자리 — 5분의 1을 막 넘으면 넉넉히(50px), 절반 가까이 비면 덜(32px) 벌림 (갑자기 달라지지 않게)
  const q = Math.min(1, Math.max(0, (start / lim - .2) / .25)), few = EVEN.few, mid = EVEN.mid;
  const M = start > lim * .2 ? { gap: mid.gap + (few.gap - mid.gap) * q, lh: few.lh, row: mid.row + (few.row - mid.row) * q, more: 0 } : EVEN.full;
  let S = start; const again = () => { S = lim - usedOf(inner); return S; };
  // 큰 제목(«교과 학습활동») 바로 아래는 벌리지 않음 · 첫 쪽 학생 정보 줄 아래는 조금만
  const gaps = Array.from(inner.children).slice(0, -1).filter(c => !c.classList.contains('ns')).map(c => ({ c, w: c.classList.contains('nis') ? EVEN.strip : 1 }));
  const W = gaps.reduce((a, g) => a + g.w, 0);
  const gap = cap => { if(!W || S <= 1 || !cap) return; const g = Math.min(cap, S / W); gaps.map(x => parseFloat(getComputedStyle(x.c).marginBottom) || 0).forEach((m, i) => set(gaps[i].c, 'marginBottom', (m + g * gaps[i].w).toFixed(2) + 'px')); again(); };
  gap(M.gap);
  const long = Array.from(inner.querySelectorAll('tr:not(.hd) td, .nn')).filter(e => e.textContent.trim().length >= 80 && !e.closest('[data-tight]'));
  if(long.length && S > 12){
    const base = long.map(e => { const cs = getComputedStyle(e); return (parseFloat(cs.lineHeight) || 0) / (parseFloat(cs.fontSize) || 1); });
    for(const add of [M.lh, M.lh / 2]){ const n = undo.length; long.forEach((e, i) => { if(base[i]) set(e, 'lineHeight', (base[i] + add).toFixed(3)); }); if(again() >= 0) break; back(n); again(); }
  }
  const rows = Array.from(inner.querySelectorAll('tr:not(.hd)'));
  if(rows.length && S > 1){ const r = Math.min(M.row, S / rows.length); rows.map(t => t.getBoundingClientRect().height).forEach((h, i) => set(rows[i], 'height', (h + r).toFixed(2) + 'px')); again(); }
  gap(M.more);
  if(S < -.5) back(0);
}

/* v295 마지막 안전장치 — 화면 · 인쇄 · PDF 에 놓은 뒤 쪽마다 다시 재서, 혹시 넘치면 그 쪽 내용만 조금 줄여 모두 보이게 (잘리는 일은 없게) */
export function fitPages(list){
  let n = 0;
  Array.from(list || []).forEach(p => { const inn = p.querySelector && p.querySelector('.np-in'); if(!inn) return;
    if(inn.dataset.fit){ inn.style.transform = ''; inn.style.overflow = ''; delete inn.dataset.fit; }
    const r = inn.getBoundingClientRect(), H = inn.offsetHeight; if(!r.height || !H) return;
    const k = r.height / H; let bot = r.top, right = r.left; for(const c of inn.children){ const b = c.getBoundingClientRect(); if(b.bottom > bot) bot = b.bottom; if(b.right > right) right = b.right; }
    const used = (bot - r.top) / k, W = inn.clientWidth, wide = Math.max(inn.scrollWidth, (right - r.left) / k); if(used <= H + .5 && wide <= W + 1.5) return;
    inn.style.transformOrigin = wide > W + 1.5 ? '0 0' : 'top center'; inn.style.transform = `scale(${Math.min(used > H ? (H - 1) / used : 1, wide > W ? W / wide : 1).toFixed(4)})`; inn.style.overflow = 'visible'; inn.dataset.fit = '1'; n++; });
  if(n) console.warn('나학평 출력 — 넘친 쪽을 줄여 맞춤', n);
  return n;
}
/* 화면에 놓은 쪽 — 바로 한 번, 글꼴이 다 들어온 뒤 한 번 더 */
export function fitSoon(holder){ const go = () => { if(holder.isConnected) fitPages(holder.querySelectorAll('.np')); }; go(); try{ document.fonts.ready.then(go); }catch(e){} setTimeout(go, 1500); }

/* v295 보기 크기 — 컴퓨터 · 아이패드는 작게 · 보통 · 크게 / 좁은 화면(휴대폰 · 세로 아이패드)은 «화면에 맞춤»이 기본이고 더 크게 볼 수 있음 (돌리면 다시 맞춤) */
export function viewZoom(holder, sel){
  const pv = holder.parentElement, wide = Array.from(sel.options).map(o => [o.value, o.textContent]), narrow = [['1', '화면에 맞춤'], ['1.6', '크게'], ['2.4', '아주 크게']]; let mode = '', last = 0;
  const apply = () => {
    const cs = getComputedStyle(pv), W = pv.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0); if(W <= 0) return;
    const fit = Math.max(.25, Math.min(1, W / PAGE.w)), m = fit < .8 ? 'n' : 'w';
    if(m !== mode){ mode = m; sel.innerHTML = (m === 'n' ? narrow : wide).map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); sel.value = m === 'n' ? '1' : '0.8'; }
    const z = m === 'n' ? fit * Number(sel.value) : Number(sel.value);
    if(Math.abs(z - last) < .0005) return;
    const x = (pv.scrollLeft + pv.clientWidth / 2) / Math.max(1, pv.scrollWidth); last = z; holder.style.setProperty('--np-zoom', z.toFixed(4)); pv.scrollLeft = pv.scrollWidth * x - pv.clientWidth / 2;
  };
  sel.onchange = apply; apply();
  const on = () => { if(holder.isConnected) apply(); else window.removeEventListener('resize', on); };
  window.addEventListener('resize', on);
}

/* 인쇄 — 쪽 요소들을 인쇄 전용 자리에 놓고 브라우저 인쇄 */
let PR_DONE = null;
export function printPages(pages, name){
  ensureCSS();
  let root = document.getElementById('np-print-root');
  if(!root){ root = document.createElement('div'); root.id = 'np-print-root'; document.body.appendChild(root); }
  root.innerHTML = '';
  pages.forEach(p => root.appendChild(p.cloneNode(true)));
  root.style.cssText = 'display:block;position:absolute;left:-12000px;top:0;width:794px'; fitPages(root.children); root.style.cssText = '';      // v295 인쇄 직전에 한 번 더 재기
  document.body.classList.add('np-printing');
  if(PR_DONE) window.removeEventListener('afterprint', PR_DONE);
  const done = () => { window.removeEventListener('afterprint', done); if(PR_DONE !== done) return; PR_DONE = null; document.body.classList.remove('np-printing'); root.innerHTML = ''; }; PR_DONE = done;
  window.addEventListener('afterprint', done);
  const go = () => { try{ window.print(); }catch(e){} setTimeout(done, 120000); };      // v295 끝났다는 신호(afterprint)를 받고 지움 — 신호가 없는 기기는 2분 뒤 (아이패드는 준비 중에 1.5초 만에 지워질 수 있었음)
  if(window.FN && FN.printAs) FN.printAs(name || ['나학평'], go); else go();
}

/* PDF — 쪽마다 그림으로 (html2canvas → jsPDF) · onStep(지금, 모두) */
export async function pdfPages(pageSets, fileName, opt){
  opt = opt || {};
  if(window.ensureJsPDF) await window.ensureJsPDF();
  if(window.ensureH2C) await window.ensureH2C();
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
  const all = pageSets.flat();
  const stage = el('<div style="position:fixed;left:-12000px;top:0;width:794px;background:#fff"></div>');
  document.body.appendChild(stage);
  const scale = opt.scale || (all.length > 60 ? 1.4 : all.length > 12 ? 1.6 : 2);   // 반 전체(수십 ~ 수백 쪽)는 조금 가볍게
  try {
    for(let i = 0; i < all.length; i++){
      if(opt.onStep) opt.onStep(i + 1, all.length);
      const pg = all[i].cloneNode(true);
      pg.style.boxShadow = 'none'; pg.style.margin = '0';
      stage.innerHTML = ''; stage.appendChild(pg);
      await imgsReady(pg); await fontsReady(); fitPages([pg]);
      const cv = await window.html2canvas(pg, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false, width: PAGE.w, height: PAGE.h, windowWidth: PAGE.w });
      if(i) pdf.addPage('a4', 'p');
      pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
      await new Promise(r => setTimeout(r, 0));
    }
  } finally { stage.remove(); }
  if(opt.blob) return pdf.output('blob');
  pdf.save(fileName || '나학평.pdf');
  return null;
}
