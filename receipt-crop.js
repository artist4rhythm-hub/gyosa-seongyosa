/* 🧾 영수증 편집(자르기 · 회전 · 자동 여백 제거) — 여러 화면이 함께 쓰는 판 (v226)
   ─────────────────────────────────────────────────────────────
   수행성 경비 · 경비 지급 요청서의 «영수증 편집» 화면과 같은 모양 · 같은 동작.
   처음 쓰는 곳: 활동 경비 (기록 문서 안에 담으므로 cap = CAP_INDOC)

     import { cropFile } from './receipt-crop.js?v=226';
     const url = await cropFile(file, { cap: RI.CAP_INDOC });   // 'data:image/jpeg;base64,…' · 취소하면 null

   · 원본 사진에서 바로 자르고 돌린다 (receipt-image.js encode — 글자가 깨지지 않게)
   · 다듬지 못하면 편집 화면 미리보기에서 잘라 넣는다 (멈추지 않게 · 알림) */
import * as R from './receipt-image.js?v=125';

const CSS = `
#rcOverlay{position:fixed;inset:0;z-index:6000;display:flex;flex-direction:column;background:rgba(15,18,40,0.92);padding:14px;box-sizing:border-box}
#rcOverlay .rc-top{display:flex;align-items:center;justify-content:space-between;color:#fff;margin-bottom:10px;flex-shrink:0}
#rcOverlay .rc-title{font-size:15px;font-weight:700}
#rcOverlay .rc-hint{font-size:12px;opacity:.75}
#rcOverlay .rc-stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;min-height:0}
#rcOverlay .rc-wrap{position:relative;touch-action:none}
#rcOverlay canvas{max-width:100%;max-height:100%;display:block;border-radius:8px;background:#000}
#rcOverlay .rc-box{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,0.5);cursor:move;box-sizing:border-box}
#rcOverlay .rc-h{position:absolute;width:26px;height:26px;background:rgba(255,255,255,0.95);border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.4)}
#rcOverlay .rc-h.tl{top:-13px;left:-13px;cursor:nwse-resize}#rcOverlay .rc-h.tr{top:-13px;right:-13px;cursor:nesw-resize}
#rcOverlay .rc-h.bl{bottom:-13px;left:-13px;cursor:nesw-resize}#rcOverlay .rc-h.br{bottom:-13px;right:-13px;cursor:nwse-resize}
#rcOverlay .rc-tools{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:12px 0;flex-shrink:0}
#rcOverlay .rc-acts{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;flex-shrink:0}
#rcOverlay .rc-acts .rc-r{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}
#rcOverlay button{font:inherit;font-size:14px;font-weight:700;background:rgba(255,255,255,0.15);color:#fff;border:1.5px solid rgba(255,255,255,0.3);border-radius:8px;padding:9px 14px;min-height:44px;cursor:pointer}
#rcOverlay button:hover{background:rgba(255,255,255,0.25)}
#rcOverlay button.p{background:#00704A;border-color:#00704A}#rcOverlay button.p:hover{background:#008558}
#rcOverlay button.g{background:transparent}
#rcOverlay button:disabled{opacity:.55;cursor:default}
#rcOverlay .rc-msg{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);background:#1E3932;color:#fff;font-size:13px;padding:8px 14px;border-radius:999px;max-width:90%;text-align:center;pointer-events:none}`;

function addCss(){
  if(document.getElementById('rc-css')) return;
  const st = document.createElement('style'); st.id = 'rc-css'; st.textContent = CSS; document.head.appendChild(st);
}
const readUrl = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('사진을 읽지 못했어요')); r.readAsDataURL(file); });

/* 한 장 편집 — 끝나면 dataURL, 취소하면 null */
export async function cropFile(file, { cap = R.CAP, title = '🧾 영수증 편집' } = {}){
  addCss();
  const img = await R.loadImage(await readUrl(file));
  return new Promise(resolve => {
    document.getElementById('rcOverlay')?.remove();
    const ov = document.createElement('div'); ov.id = 'rcOverlay';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '영수증 편집');
    ov.innerHTML = `<div class="rc-top"><span class="rc-title"></span><span class="rc-hint">모서리를 끌어 영수증만 남기세요</span></div>
      <div class="rc-stage"><div class="rc-wrap"><canvas></canvas><div class="rc-box"><div class="rc-h tl" data-h="tl"></div><div class="rc-h tr" data-h="tr"></div><div class="rc-h bl" data-h="bl"></div><div class="rc-h br" data-h="br"></div></div></div></div>
      <div class="rc-tools"><button type="button" data-a="rot">↻ 회전</button><button type="button" data-a="auto">✨ 자동 여백 제거</button><button type="button" class="g" data-a="all">↺ 전체선택</button></div>
      <div class="rc-acts"><button type="button" class="g" data-a="cancel">취소</button><span class="rc-r"><button type="button" class="g" data-a="skip">자르지 않고 사용</button><button type="button" class="p" data-a="ok">✓ 적용</button></span></div>`;
    ov.querySelector('.rc-title').textContent = title;
    document.body.appendChild(ov);
    const stage = ov.querySelector('.rc-stage'), wrap = ov.querySelector('.rc-wrap'), cv = ov.querySelector('canvas'), box = ov.querySelector('.rc-box');
    let rot = 0, size = { w: 0, h: 0 }, bx = { x: 0, y: 0, w: 0, h: 0 }, busy = false, done = false;
    const say = t => { ov.querySelector('.rc-msg')?.remove(); const m = document.createElement('div'); m.className = 'rc-msg'; m.textContent = t; stage.appendChild(m); setTimeout(() => m.remove(), 2600); };
    const lay = () => { wrap.style.width = size.w + 'px'; wrap.style.height = size.h + 'px'; Object.assign(box.style, { left: bx.x + 'px', top: bx.y + 'px', width: bx.w + 'px', height: bx.h + 'px' }); };
    function draw(){
      const iw = img.naturalWidth, ih = img.naturalHeight, swap = rot === 90 || rot === 270;
      const sw = swap ? ih : iw, sh = swap ? iw : ih;
      let W = stage.clientWidth, H = stage.clientHeight;
      if(W < 40) W = Math.min(window.innerWidth - 28, 900); if(H < 40) H = Math.max(240, window.innerHeight - 220);
      let k = Math.min((W - 8) / sw, (H - 8) / sh, 1); if(!isFinite(k) || k <= 0) k = 0.5;
      const cw = Math.round(sw * k), ch = Math.round(sh * k), pr = R.previewRatio(cw, sw);
      cv.width = Math.round(cw * pr); cv.height = Math.round(ch * pr); cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
      size = { w: cw, h: ch };
      const x = cv.getContext('2d'); x.save(); x.setTransform(pr, 0, 0, pr, 0, 0); x.imageSmoothingEnabled = true; try{ x.imageSmoothingQuality = 'high'; }catch(e){}
      x.clearRect(0, 0, cw, ch); x.translate(cw / 2, ch / 2); x.rotate(rot * Math.PI / 180); x.drawImage(img, -iw * k / 2, -ih * k / 2, iw * k, ih * k); x.restore();
      bx = { x: 0, y: 0, w: cw, h: ch }; lay();
    }
    function auto(){
      let data; try{ data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; }catch(e){ say('자동 감지를 쓸 수 없어요'); return; }
      const w = cv.width, h = cv.height, kk = size.w / w;
      const pb = R.paperBox(data, w, h);
      if(pb){ bx = { x: pb.x * kk, y: pb.y * kk, w: pb.w * kk, h: pb.h * kk }; lay(); say('영수증 종이를 찾아 맞췄어요 — 필요하면 조정하세요'); return; }
      let x0 = w, y0 = h, x1 = 0, y1 = 0, f = false; const st = Math.max(1, Math.floor(Math.min(w, h) / 300));
      for(let y = 0; y < h; y += st) for(let x = 0; x < w; x += st){ const i = (y * w + x) * 4; if(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] < 218){ f = true; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; } }
      if(!f){ say('내용을 찾지 못했어요 — 직접 조정해 주세요'); return; }
      const pad = Math.round(Math.min(w, h) * 0.015); x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad);
      bx = { x: x0 * kk, y: y0 * kk, w: (x1 - x0) * kk, h: (y1 - y0) * kk }; lay(); say('여백을 찾아 맞췄어요 — 필요하면 조정하세요');
    }
    function setBusy(on){ busy = on; ov.querySelectorAll('button').forEach(b => b.disabled = on); const p = ov.querySelector('button.p'); if(on){ p.dataset.t = p.textContent; p.textContent = '⏳ 다듬는 중…'; } else if(p.dataset.t) p.textContent = p.dataset.t; }
    async function enc(frac){
      setBusy(true);
      try{ return await R.encode(img, { rot, frac, cap }); }
      catch(err){
        try{   // 안전망 — 미리보기에서 잘라 넣는다
          const f = frac || { x: 0, y: 0, w: 1, h: 1 }, sx = Math.round(f.x * cv.width), sy = Math.round(f.y * cv.height), sw = Math.max(1, Math.round(f.w * cv.width)), sh = Math.max(1, Math.round(f.h * cv.height));
          const o = document.createElement('canvas'); o.width = sw; o.height = sh; const ox = o.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, sw, sh); ox.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
          const u = o.toDataURL('image/jpeg', 0.85); if(!u.startsWith('data:image/jpeg')) throw err; return u;
        }catch(e2){ say('사진을 다듬지 못했어요 — ' + (err.message || '')); return null; }
      }finally{ setBusy(false); }
    }
    const finish = v => { if(done) return; done = true; cleanup(); ov.remove(); resolve(v); };
    ov.addEventListener('click', async e => {
      const a = e.target.closest('button')?.dataset.a; if(!a || busy) return;
      if(a === 'rot'){ rot = (rot + 90) % 360; draw(); }
      else if(a === 'auto') auto();
      else if(a === 'all'){ bx = { x: 0, y: 0, w: size.w, h: size.h }; lay(); }
      else if(a === 'cancel') finish(null);
      else if(a === 'skip'){ const u = await enc(null); if(u) finish(u); }
      else if(a === 'ok'){
        const sx = Math.max(0, Math.round(bx.x)), sy = Math.max(0, Math.round(bx.y)), sw = Math.min(size.w - sx, Math.round(bx.w)), sh = Math.min(size.h - sy, Math.round(bx.h));
        if(sw <= 4 || sh <= 4){ say('고른 칸이 너무 작아요'); return; }
        const u = await enc({ x: sx / size.w, y: sy / size.h, w: sw / size.w, h: sh / size.h }); if(u) finish(u);
      }
    });
    /* 상자 끌기 · 모서리로 크기 바꾸기 (마우스 · 손가락) */
    let mode = null, s0 = null, o0 = null, hd = null;
    const pt = e => { const t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; };
    const down = e => { const h = e.target.getAttribute && e.target.getAttribute('data-h'); if(h){ mode = 'r'; hd = h; } else if(e.target === box) mode = 'm'; else return; s0 = pt(e); o0 = { ...bx }; e.preventDefault(); };
    const move = e => {
      if(!mode) return; const p = pt(e), dx = p.x - s0.x, dy = p.y - s0.y, CW = size.w, CH = size.h; const b = { ...o0 };
      if(mode === 'm'){ b.x = Math.max(0, Math.min(CW - b.w, o0.x + dx)); b.y = Math.max(0, Math.min(CH - b.h, o0.y + dy)); }
      else {
        if(hd.includes('l')){ const nx = Math.max(0, Math.min(o0.x + o0.w - 20, o0.x + dx)); b.w = o0.w + (o0.x - nx); b.x = nx; }
        if(hd.includes('r')) b.w = Math.max(20, Math.min(CW - o0.x, o0.w + dx));
        if(hd.includes('t')){ const ny = Math.max(0, Math.min(o0.y + o0.h - 20, o0.y + dy)); b.h = o0.h + (o0.y - ny); b.y = ny; }
        if(hd.includes('b')) b.h = Math.max(20, Math.min(CH - o0.y, o0.h + dy));
      }
      bx = b; lay(); e.preventDefault();
    };
    const up = () => { mode = null; };
    const key = e => { if(e.key === 'Escape'){ e.stopImmediatePropagation(); e.preventDefault(); if(!busy) finish(null); } };   // 아래 창(입력 창)까지 닫히지 않게
    const rs = () => { if(!busy) draw(); };
    ov.addEventListener('mousedown', down); ov.addEventListener('touchstart', down, { passive: false });
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    document.addEventListener('touchmove', move, { passive: false }); document.addEventListener('touchend', up);
    document.addEventListener('keydown', key, true); window.addEventListener('resize', rs);
    function cleanup(){ document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', up); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', rs); }
    requestAnimationFrame(() => { try{ draw(); ov.querySelector('button.p').focus(); }catch(e){ say('편집 화면을 그리지 못했어요 — «자르지 않고 사용»을 눌러 주세요'); } });
  });
}
