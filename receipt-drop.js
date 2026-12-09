/* 🧾 v254 영수증 끌어다 놓기 · 붙여넣기 (공사 경비 · 활동 경비 공용)
   · 사진을 영수증 칸에 끌어다 놓거나, 창이 열린 채 Ctrl+V(⌘V)로 붙여넣으면 «파일 고르기»로 고른 것과 똑같이 들어간다.
   · 하는 일은 파일 고르기 칸(input[type=file])에 사진을 넣고 change 를 일으키는 것뿐 — 줄이기 · 편집 · 장수 제한 · 저장은 각 화면의 원래 코드가 그대로 한다.
   · 사진이 아닌 파일은 넣지 않는다. 글 칸에서 글을 붙여넣을 때는 건드리지 않는다. 창이 닫히면(칸이 화면에서 사라지면) 저절로 쉰다. */
const isImg = f => !!f && /^image\//.test(f.type || '');
function put(input, files, say){
  const imgs = [...files].filter(isImg);
  if(!imgs.length){ if(files.length && say) say('사진 파일만 넣을 수 있어요', 'err'); return false; }
  if(!input || !input.isConnected || input.disabled) return false;
  const pick = input.multiple ? imgs : imgs.slice(0, 1);
  if(!input.multiple && imgs.length > 1 && say) say('여기는 한 장만 넣을 수 있어 첫 장만 넣었어요');
  try{
    const dt = new DataTransfer(); pick.forEach((f, i) => dt.items.add(f.name ? f : new File([f], `붙여넣은 영수증-${i + 1}.png`, { type: f.type || 'image/png' })));
    input.files = dt.files;
  }catch(e){ if(say) say('이 브라우저에서는 끌어다 놓기를 쓸 수 없어요 — «사진 고르기»를 눌러 주세요', 'err'); return false; }
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
let PASTE = null;      // 지금 붙여넣기를 받을 칸 (창 하나에 하나)
document.addEventListener('paste', e => {
  const P = PASTE; if(!P) return;
  if(!P.input.isConnected){ PASTE = null; return; }
  const cd = e.clipboardData; if(!cd) return;
  const files = [...(cd.files || [])].filter(isImg);
  if(!files.length) return;
  const t = e.target; const typing = t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(file|checkbox|radio|button|submit)$/i.test(t.type || 'text')));
  if(typing && (cd.getData('text/plain') || '').trim()) return;      // 글을 붙여넣는 중 — 그대로 둠
  e.preventDefault();
  put(P.input, files, P.say);
});
/* 칸을 벗어나 떨어뜨려도 브라우저가 사진을 열어 쓰던 창이 날아가지 않게 (영수증 창이 열린 동안만) */
const hasFiles = e => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
['dragover', 'drop'].forEach(t => document.addEventListener(t, e => {
  if(!PASTE || !PASTE.input.isConnected || !hasFiles(e)) return;
  if(e.defaultPrevented) return; e.preventDefault();
  if(t === 'drop' && PASTE.say) PASTE.say('영수증 칸 안에 놓아 주세요', 'err');
}));
/* zone: 사진을 놓을 곳 · input: 파일 고르기 칸 · opt.say(msg, type): 알림 · opt.hint: 안내 줄을 zone 아래에 붙일지 (기본 true) */
export function attach(zone, input, opt){
  opt = opt || {};
  if(!zone || !input) return;
  PASTE = { input, say: opt.say };
  if(zone.__rd) return; zone.__rd = 1;
  let n = 0;
  const on = v => zone.classList.toggle('rd-on', v);
  zone.addEventListener('dragenter', e => { if(![...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files')) return; e.preventDefault(); n++; on(true); });
  zone.addEventListener('dragover', e => { if(![...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files')) return; e.preventDefault(); try{ e.dataTransfer.dropEffect = 'copy'; }catch(x){} });
  zone.addEventListener('dragleave', () => { n = Math.max(0, n - 1); if(!n) on(false); });
  zone.addEventListener('drop', e => { e.preventDefault(); n = 0; on(false); put(input, (e.dataTransfer && e.dataTransfer.files) || [], opt.say); });
  if(opt.hint !== false && !zone.nextElementSibling?.classList?.contains('rd-hint')){
    const h = document.createElement('div'); h.className = 'rd-hint';
    h.textContent = matchMedia('(pointer:coarse)').matches ? '' : '💡 사진을 여기로 끌어다 놓거나, 복사한 사진을 Ctrl+V(⌘V)로 붙여넣어도 돼요';
    if(h.textContent) zone.insertAdjacentElement('afterend', h);
  }
}
if(!document.getElementById('rd-css')){
  const s = document.createElement('style'); s.id = 'rd-css';
  s.textContent = '.rd-on{outline:2.5px dashed #00704A!important;outline-offset:3px;background:rgba(0,112,74,.06)!important}.rd-hint{font-size:11.5px;color:var(--ts,#6b746f);margin:5px 2px 0}';
  document.head.appendChild(s);
}
