/* ═══════════════════════════════════════════════
   loading.js — 전체 화면 로딩 (밤하늘 궁창 · 은하수 · 별똥별)
   API:
     window.showLoading('문구')
     window.setLoadStep('문구', 퍼센트)
     window.hideLoading()
   ═══════════════════════════════════════════════ */
/* ⚡ v241 미리 연결 · 미리 받기 — 이 파일은 화면마다 가장 먼저 도는 스크립트라, 여기서 시작해 두면
   · 뒤따르는 스크립트들을 받는 동안 Firebase 도구(app · auth · firestore)를 함께 받기 시작하고 (예전: 앞 스크립트가 다 끝난 뒤에 시작)
   · 로그인 확인이 끝나자마자 자료를 읽을 수 있게 Firestore 서버와 미리 연결해 둠
   화면 동작은 그대로 — 받는 순서만 앞당김. 실패해도 예전처럼 돌아감 */
(function(){
  try{
    var h = document.head || document.documentElement, V = 'https://www.gstatic.com/firebasejs/10.12.0/firebase-';
    var add = function(rel, href, co){ var l = document.createElement('link'); l.rel = rel; l.href = href; if(co != null) l.crossOrigin = co; h.appendChild(l); };
    add('preconnect', 'https://firestore.googleapis.com', 'anonymous');
    add('preconnect', 'https://www.gstatic.com', 'anonymous');
    if(!/(^|\/)(about|install-guide|verify|share|share-family|share-letter|share-timetable|act-report-share|parent-expense)\.html/.test(location.pathname)){
      ['app', 'auth', 'firestore'].forEach(function(n){ add('modulepreload', V + n + '.js'); });
    }
  }catch(e){}
})();
(function(){
  const CSS = `
  #loadOverlay{
    position:fixed; inset:0; z-index:9999;
    display:flex; align-items:center; justify-content:center;
    overflow:hidden;
    visibility:hidden; pointer-events:none;
    background:
      radial-gradient(120% 90% at 78% 8%,  rgba(0,112,74,0.20) 0%, rgba(0,0,0,0) 55%),
      radial-gradient(110% 80% at 12% 92%, rgba(176,141,60,0.13) 0%, rgba(0,0,0,0) 55%),
      linear-gradient(170deg, #08130F 0%, #10241D 42%, #1E3932 100%);
    opacity:0; transition:opacity .16s ease, visibility 0s linear .16s;
  }
  #loadOverlay.on{ visibility:visible; pointer-events:auto; opacity:1; transition:opacity .16s ease, visibility 0s; }

  /* ── 은하수 띠 ── */
  #loadOverlay .sky-way{
    position:absolute; left:-25%; top:-15%;
    width:150%; height:130%;
    background:
      radial-gradient(closest-side at 50% 50%, rgba(212,233,226,0.16) 0%, rgba(212,233,226,0.07) 40%, rgba(0,0,0,0) 72%);
    transform:rotate(-24deg) scaleY(.30);
    filter:blur(14px);
    animation:skyDrift 16s ease-in-out infinite alternate;
  }
  #loadOverlay .sky-way.b{
    background:radial-gradient(closest-side at 50% 50%, rgba(176,141,60,0.13) 0%, rgba(0,0,0,0) 68%);
    transform:rotate(-24deg) scaleY(.16) translateY(-14px);
    animation-duration:22s;
  }
  @keyframes skyDrift{
    from{ opacity:.55; transform:rotate(-25deg) scaleY(.28) translateX(-1.5%); }
    to  { opacity:1;   transform:rotate(-22deg) scaleY(.34) translateX(1.5%); }
  }

  /* ── 별 ── */
  #loadOverlay .sky-stars{ position:absolute; inset:0; }
  #loadOverlay .star{
    position:absolute; border-radius:50%;
    background:#fff;
    animation:twinkle var(--tw,3s) ease-in-out infinite;
    animation-delay:var(--dl,0s);
  }
  @keyframes twinkle{
    0%,100%{ opacity:var(--o1,.25); transform:scale(.85); }
    50%    { opacity:var(--o2,1);   transform:scale(1.15); }
  }
  /* 큰 별 — 십자 반짝임 */
  #loadOverlay .star.big::before,
  #loadOverlay .star.big::after{
    content:''; position:absolute; left:50%; top:50%;
    background:linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.75) 50%, rgba(255,255,255,0) 100%);
    transform:translate(-50%,-50%);
  }
  #loadOverlay .star.big::before{ width:14px; height:1px; }
  #loadOverlay .star.big::after { width:1px; height:14px; }

  /* ── 별똥별 ── */
  #loadOverlay .shoot{
    position:absolute; width:3px; height:3px; border-radius:50%;
    background:#fff; box-shadow:0 0 10px 2px rgba(255,255,255,.9);
    opacity:0;
    transform:rotate(22deg);
    animation:shootFly var(--sd,1.9s) linear infinite;
    animation-delay:var(--sdl,0s);
  }
  #loadOverlay .shoot::after{
    content:''; position:absolute; right:2px; top:50%;
    width:var(--tail,170px); height:2px; transform:translateY(-50%);
    background:linear-gradient(270deg,
      rgba(255,255,255,1) 0%,
      rgba(232,217,168,.55) 30%,
      rgba(212,233,226,.25) 60%,
      rgba(255,255,255,0) 100%);
    border-radius:100px;
    filter:blur(.3px);
  }
  /* 뜨자마자 곧바로 날아가고, 끊김 없이 이어짐 */
  @keyframes shootFly{
    0%   { opacity:0;  transform:translate(-60px,-25px) rotate(22deg) scale(.6); }
    8%   { opacity:1;  }
    75%  { opacity:1;  }
    100% { opacity:0;  transform:translate(var(--dx,520px), var(--dy,215px)) rotate(22deg) scale(1); }
  }

  /* ── 가운데 내용 ── */
  #loadOverlay .lo-card{
    position:relative; z-index:2;
    display:flex; flex-direction:column; align-items:center; gap:18px;
    padding:30px 40px;
    transform:translateY(8px); transition:transform .3s cubic-bezier(.2,.8,.2,1);
  }
  #loadOverlay.on .lo-card{ transform:none; }

  /* 북극성 (가운데 큰 별) */
  .lo-north{ position:relative; width:84px; height:84px; }
  .lo-north svg{ width:84px; height:84px; display:block; overflow:visible; }
  .lo-halo{
    transform-origin:42px 42px;
    animation:haloPulse 2.6s ease-in-out infinite;
  }
  @keyframes haloPulse{
    0%,100%{ opacity:.35; transform:scale(.9); }
    50%    { opacity:.85; transform:scale(1.06); }
  }
  .lo-ray{ transform-origin:42px 42px; animation:raySpin 9s linear infinite; }
  @keyframes raySpin{ to{ transform:rotate(360deg); } }
  .lo-twinkle{ transform-origin:42px 42px; animation:starBeat 1.9s ease-in-out infinite; }
  @keyframes starBeat{
    0%,100%{ transform:scale(1);    opacity:1; }
    50%    { transform:scale(1.12); opacity:.9; }
  }

  /* 문구 */
  .lo-cap{
    font-size:15px; font-weight:700; color:#F2F0EB; letter-spacing:-.2px;
    min-height:20px; text-align:center; text-shadow:0 1px 12px rgba(0,0,0,.35);
    font-family:var(--font-ui,'Noto Sans KR',sans-serif);
  }
  .lo-sub{
    font-size:12px; color:rgba(212,233,226,.65); margin-top:-12px;
    min-height:16px; text-align:center; font-family:inherit; letter-spacing:.3px;
  }
  .lo-stall{
    margin-top:6px; font-size:11.5px; line-height:1.7; text-align:center;
    color:#F7D9A8; background:rgba(180,120,40,.18); border:1px solid rgba(247,217,168,.35);
    border-radius:10px; padding:9px 12px; max-width:300px; font-family:inherit;
  }
  .lo-retry{
    margin-top:6px; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.3);
    color:#fff; border-radius:8px; padding:6px 14px; font-size:12px; font-weight:800;
    cursor:pointer; font-family:inherit;
  }
  .lo-det{
    font-size:11px; color:rgba(212,233,226,.5); margin-top:-8px;
    min-height:15px; max-width:280px; text-align:center; font-family:inherit;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  }

  /* 진행 바 */
  .lo-bar{
    width:200px; height:3px; border-radius:100px;
    background:rgba(212,233,226,0.16); overflow:hidden; position:relative;
  }
  .lo-fill{
    height:100%; width:0%; border-radius:100px;
    background:linear-gradient(90deg, #D4E9E2, #FFFFFF 55%, #E8D9A8);
    box-shadow:0 0 10px rgba(255,255,255,.55);
    transition:width .45s cubic-bezier(.2,.8,.2,1);
  }
  .lo-bar.indet .lo-fill{
    width:36% !important; transition:none;
    animation:loSlide 1.35s cubic-bezier(.5,0,.5,1) infinite;
  }
  @keyframes loSlide{
    0%   { transform:translateX(-110%); }
    100% { transform:translateX(320%); }
  }

  @media (prefers-reduced-motion:reduce){
    #loadOverlay *{ animation:none !important; }
  }`;

  const st = document.createElement('style');
  st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);

  let ov = null;

  /* 별밭 생성 */
  function starsHTML(){
    let s = '';
    const N = 70;
    for(let i=0;i<N;i++){
      const x  = Math.random()*100;
      const y  = Math.random()*100;
      const r  = Math.random();
      const sz = r > 0.93 ? 2.6 : r > 0.75 ? 1.8 : 1.1;   // 대부분 작게
      const big = r > 0.955;
      const tw = (2.2 + Math.random()*3.4).toFixed(2);
      const dl = (Math.random()*4).toFixed(2);
      const o1 = (0.12 + Math.random()*0.25).toFixed(2);
      const o2 = (0.7 + Math.random()*0.3).toFixed(2);
      s += `<span class="star${big?' big':''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${sz}px;height:${sz}px;--tw:${tw}s;--dl:${dl}s;--o1:${o1};--o2:${o2}"></span>`;
    }
    return s;
  }

  /* 별똥별 — 뜨자마자 곧바로, 끊임없이 날아가도록 */
  function shootHTML(){
    // dl(지연)을 0부터 촘촘히 깔아 로딩이 짧아도 바로 보이게 함
    const conf = [
      { x:-6, y:-4, d:1.5, dl:0.00, tail:200, dx:640, dy:265 },
      { x:22, y:-8, d:1.9, dl:0.12, tail:160, dx:560, dy:230 },
      { x:48, y:-6, d:1.7, dl:0.30, tail:185, dx:600, dy:248 },
      { x:-2, y:16, d:2.1, dl:0.45, tail:150, dx:520, dy:215 },
      { x:66, y:-9, d:1.6, dl:0.62, tail:210, dx:660, dy:272 },
      { x:30, y:14, d:2.0, dl:0.80, tail:145, dx:500, dy:206 },
      { x:8,  y:34, d:1.8, dl:0.98, tail:175, dx:580, dy:240 },
      { x:54, y:20, d:2.2, dl:1.18, tail:130, dx:470, dy:194 },
      { x:76, y:10, d:1.7, dl:1.35, tail:195, dx:620, dy:256 },
      { x:38, y:38, d:1.9, dl:1.55, tail:165, dx:545, dy:225 },
    ];
    return conf.map(c =>
      `<span class="shoot" style="left:${c.x}%;top:${c.y}%;--sd:${c.d}s;--sdl:${c.dl}s;--tail:${c.tail}px;--dx:${c.dx}px;--dy:${c.dy}px"></span>`
    ).join('');
  }

  function build(){
    ov = document.createElement('div');
    ov.id = 'loadOverlay';
    ov.innerHTML = `
      <div class="sky-way"></div>
      <div class="sky-way b"></div>
      <div class="sky-stars">${starsHTML()}${shootHTML()}</div>

      <div class="lo-card">
        <div class="lo-north">
          <svg viewBox="0 0 84 84" aria-hidden="true">
            <defs>
              <radialGradient id="loGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%"   stop-color="#FFFFFF" stop-opacity="0.55"/>
                <stop offset="45%"  stop-color="#D4E9E2" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="#D4E9E2" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <!-- 후광 -->
            <circle class="lo-halo" cx="42" cy="42" r="38" fill="url(#loGlow)"/>
            <!-- 천천히 도는 빛살 -->
            <g class="lo-ray" opacity="0.5">
              <line x1="42" y1="6"  x2="42" y2="18" stroke="#D4E9E2" stroke-width="1" stroke-linecap="round"/>
              <line x1="42" y1="66" x2="42" y2="78" stroke="#D4E9E2" stroke-width="1" stroke-linecap="round"/>
              <line x1="6"  y1="42" x2="18" y2="42" stroke="#D4E9E2" stroke-width="1" stroke-linecap="round"/>
              <line x1="66" y1="42" x2="78" y2="42" stroke="#D4E9E2" stroke-width="1" stroke-linecap="round"/>
            </g>
            <!-- 북극성 (4방향 별) -->
            <g class="lo-twinkle">
              <path d="M42 14 L46.4 37.6 L70 42 L46.4 46.4 L42 70 L37.6 46.4 L14 42 L37.6 37.6 Z"
                    fill="#FFFFFF"/>
              <path d="M42 26 L44.2 39.8 L58 42 L44.2 44.2 L42 58 L39.8 44.2 L26 42 L39.8 39.8 Z"
                    fill="#E8D9A8"/>
              <circle cx="42" cy="42" r="3.4" fill="#FFFFFF"/>
            </g>
          </svg>
        </div>

        <div class="lo-cap" id="lo-cap">불러오는 중…</div>
        <div class="lo-sub" id="lo-sub"></div>
        <div class="lo-bar indet" id="lo-bar"><div class="lo-fill" id="lo-fill"></div></div>
        <div class="lo-det" id="lo-det"></div>
        <div class="lo-stall" id="lo-stall" style="display:none"></div>
      </div>`;
    document.body.appendChild(ov);
  }

  function ensure(){
    if(!document.body) return null;
    if(!ov || !document.body.contains(ov)) build();
    return ov;
  }

  /* ═══ 진행률 엔진 ═══
     · 네트워크 요청(fetch/XHR)을 세어 «진짜 진행률»을 만든다
     · 요청 사이 빈 시간에도 트리클(조금씩 전진)로 절대 멈춰 보이지 않는다
     · 지금 받는 것의 이름을 아래 작은 줄에 보여준다 */
  const NET = { total:0, done:0, active:new Map(), bg:new Set(), seq:0, shownAt:0,
    manual:null, timer:null, explicit:false, lastProg:0, detailManual:'',
    bytes:0, byteAt:0 };      // v133 — 실제로 받은 바이트 (실시간 연결로 흘러 들어오는 자료까지)

  function labelOf(url){
    try{
      const u = new URL(url, location.href);
      const h = u.hostname, path = u.pathname;
      if(h.includes('firestore.googleapis')) return '서버 자료';
      if(h.includes('identitytoolkit') || h.includes('securetoken')) return '로그인 확인';
      if(h.includes('gstatic') && path.includes('firebasejs')) return '프로그램 부품';
      if(h.includes('fonts.')) return '글꼴';
      if(h.includes('api.ipify')) return '';
      const file = decodeURIComponent(path.split('/').pop() || '');
      if(/\.(png|jpg|jpeg|webp|svg|ico)$/i.test(file)) return '그림 · ' + file;
      if(/\.(js|css|json|woff2?)$/i.test(file)) return file;
      return file || '';
    }catch(_){ return ''; }
  }
  function netStart(url){
    const id = ++NET.seq;
    NET.total++; NET.active.set(id, { lb: labelOf(url), t: Date.now() });
    paint();
    return id;
  }
  function netEnd(id){
    if(NET.bg.has(id)){ NET.bg.delete(id); return; }           // 배경(실시간 연결)은 세지 않는다
    if(NET.active.has(id)){ NET.active.delete(id); NET.done++; NET.lastProg = Date.now(); paint(); }
  }
  /* 8초 넘게 열려 있는 요청(실시간 수신 연결 등)은 «배경»으로 —
     진행률·완료 판정을 방해하지 않는다 */
  function sweepLongLived(){
    const now = Date.now();
    for(const [id, v] of NET.active){
      if(now - v.t > 8000){ NET.active.delete(id); NET.bg.add(id); NET.total = Math.max(NET.done, NET.total - 1); }
    }
  }

  /* fetch·XHR을 투명하게 감싼다 — 동작은 그대로, 세기만 한다 */
  const _fetch = window.fetch;
  window.fetch = function(input, init){
    const url = (typeof input === 'string') ? input : (input && input.url) || '';
    const id = netStart(url);
    return _fetch.apply(this, arguments).then(
      r => { netEnd(id); return r; },
      e => { netEnd(id); throw e; }
    );
  };
  const _open = XMLHttpRequest.prototype.open;
  const _send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(m, url){ this.__loUrl = url; return _open.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function(){
    const id = netStart(this.__loUrl || '');
    const end = () => netEnd(id);
    this.addEventListener('loadend', end, { once:true });
    /* v133 — 서버 자료는 «열어 둔 연결 하나»로 조금씩 흘러 들어온다(요청이 끝나지 않음).
       예전에는 끝난 요청만 세서, 자료를 잘 받고 있는데도 «멈췄다»고 보고 페이지를 다시 열었다.
       이제 바이트가 들어올 때마다 «진행 중»으로 센다. */
    let got = 0;
    this.addEventListener('progress', ev => {
      const l = (ev && ev.loaded) || 0;
      if(l > got){ NET.bytes += l - got; got = l; }
      NET.lastProg = NET.byteAt = Date.now();
    });
    return _send.apply(this, arguments);
  };

  /* 화면 그리기: 진짜 진행 + 트리클 */
  function calcPct(){
    const t = NET.shownAt ? (Date.now() - NET.shownAt) / 1000 : 0;
    // 시간 트리클: 처음엔 빠르게, 갈수록 천천히 (로그형) — 최대 38%
    const trickle = Math.min(38, 16 * Math.log2(1 + t * 1.6));
    // 네트워크 진행: 끝낸 요청 비율 — 최대 58%
    const netPart = NET.total ? (NET.done / NET.total) * 58 : 0;
    let pct = Math.min(95, trickle + netPart);
    // 페이지가 직접 정한 값이 있으면 그 아래로 내려가지 않는다
    if(NET.manual != null) pct = Math.max(pct, Math.min(95, NET.manual));
    return pct;
  }
  function paint(){
    if(!ov || !ov.classList.contains('on')) return;
    const fill = document.getElementById('lo-fill');
    const bar  = document.getElementById('lo-bar');
    const sub  = document.getElementById('lo-sub');
    const det  = document.getElementById('lo-det');
    const pct  = calcPct();
    if(bar) bar.classList.remove('indet');
    if(fill){
      const cur = parseFloat(fill.style.width) || 0;
      if(pct > cur) fill.style.width = pct.toFixed(1) + '%';   // 뒤로 가지 않는다
    }
    if(sub) sub.textContent = Math.round(Math.max(pct, parseFloat(fill?.style.width)||0)) + '%';
    if(det){
      if(NET.detailManual){ det.textContent = NET.detailManual; }   // 페이지가 정한 문구가 우선
      else {
        const labels = [...NET.active.values()].map(v=>v.lb).filter(Boolean);
        const n = NET.active.size;
        const t = NET.shownAt ? (Date.now() - NET.shownAt) / 1000 : 0;
        const flowing = NET.byteAt && (Date.now() - NET.byteAt < 4000);
        const kb = NET.bytes >= 200 * 1024 ? ' · ' + fmtBytes(NET.bytes) : '';
        if(labels.length) det.textContent = '받는 중 · ' + labels[labels.length-1] + (n>1 ? ` 외 ${n-1}개` : '') + kb;
        else if(flowing) det.textContent = '받는 중 · 서버 자료' + kb;
        else if(n) det.textContent = `받는 중 · ${n}개 요청`;
        else if(t > 7) det.textContent = '네트워크가 느린 것 같아요 — 조금만 기다려 주세요…';
        else det.textContent = '';
      }
    }
  }
  function fmtBytes(b){ return b >= 1048576 ? (b/1048576).toFixed(1) + 'MB' : Math.round(b/1024) + 'KB'; }

  /* ⏱ 정지 감시 (v133 다시 만듦)
     · «진행» = 요청이 끝남 · 자료(바이트)가 들어옴 · 화면이 다음 단계로 넘어감(setLoadStep) — 셋 중 하나라도 있으면 기다린다
     · 10초 넘게 아무것도 안 들어오면 → 띠로 알리고 «다시 시도» 단추 (저절로 다시 열지 않음)
     · 35초 넘게 완전히 조용할 때만 → 한 번 저절로 다시 연다. 같은 화면은 5분에 한 번까지 —
       예전에는 «한 번만» 표시가 화면이 뜨는 순간(pageshow) 지워져서, 느린 연결에서 끝없이 다시 열렸다 */
  const QUIET_WARN = 10000, QUIET_AUTO = 35000, AUTO_GAP = 5 * 60000;
  function autoKey(){ return location.pathname || '/'; }
  function autoUsed(){             // 이 화면에서 최근 5분 안에 저절로 다시 연 적이 있나 (기억 못 하면 «있음» — 절대 되풀이하지 않게)
    try{ const m = JSON.parse(sessionStorage.getItem('loAuto2') || '{}'); return Date.now() - (m[autoKey()] || 0) < AUTO_GAP; }
    catch(e){ return true; }
  }
  function markAuto(){
    try{ const m = JSON.parse(sessionStorage.getItem('loAuto2') || '{}'); m[autoKey()] = Date.now();
      sessionStorage.setItem('loAuto2', JSON.stringify(m));
      const back = JSON.parse(sessionStorage.getItem('loAuto2') || '{}');
      return back[autoKey()] === m[autoKey()]; }
    catch(e){ return false; }
  }
  /* 사람이 화면을 누르거나 글자를 친 뒤에는 저절로 다시 열지 않는다
     (저장하는 중 · 다른 화면으로 넘어가는 중에 다시 열면 하던 일이 날아감 — 띠와 단추만 보여 준다) */
  let USER_ACTED = false;
  const acted = () => { USER_ACTED = true; };
  try{ addEventListener('pointerdown', acted, { capture:true, passive:true }); addEventListener('keydown', acted, { capture:true, passive:true }); }catch(e){}
  window.__loAutoRetry = { used: autoUsed, acted: () => USER_ACTED };     // 진단 · 시험용
  function checkStall(){
    const st = document.getElementById('lo-stall'); if(!st) return;
    if(!ov || !ov.classList.contains('on')){ st.style.display='none'; st.__mode=''; return; }
    const now = Date.now();
    const prog = Math.max(NET.lastProg||0, NET.shownAt||0);
    const quiet = now - prog;
    if(!NET.shownAt || now - NET.shownAt < 15000 || quiet < QUIET_WARN){ st.style.display='none'; st.__mode=''; return; }
    const dead = quiet >= QUIET_AUTO;
    const used = autoUsed();
    if(dead && !used && !USER_ACTED && navigator.onLine !== false){
      if(markAuto()){ location.reload(); return; }   // 기억해 둘 수 있을 때만 다시 연다
    }
    const mode = dead ? 'dead' : 'slow';
    if(st.__mode === mode) return;                   // 같은 내용이면 다시 그리지 않음 (단추 누르는 중 깜빡임 방지)
    st.__mode = mode;
    st.style.display='block';
    st.innerHTML = dead
      ? '🔌 서버 응답이 없어요 — 와이파이·데이터 연결을 확인해 주세요.<br>' +
        '<button class="lo-retry" onclick="location.reload()">🔄 다시 시도</button> ' +
        '<button class="lo-retry" onclick="window.__cleanReload()">🧹 임시 저장 비우고 다시 열기</button>'
      : '🐢 서버 응답이 늦어요 — 계속 기다리는 중이에요.<br>' +
        '<button class="lo-retry" onclick="location.reload()">🔄 다시 시도</button>';
  }
  function startTicker(){
    if(NET.timer) return;
    NET.lastTick = 0;
    NET.timer = setInterval(()=>{
      /* v133 — 다른 앱 · 다른 탭으로 갔다 오거나(화면이 숨겨짐) 알림 창이 떠서 시계가 멈췄던 동안은
         «조용했던 시간»으로 치지 않는다 (돌아오자마자 저절로 다시 여는 일 막기) */
      const now = Date.now();
      if(document.hidden || (NET.lastTick && now - NET.lastTick > 1500)) NET.lastProg = Math.max(NET.lastProg||0, now);
      NET.lastTick = now;
      sweepLongLived(); paint(); checkStall();
    }, 220);
  }
  function stopTicker(){
    if(NET.timer){ clearInterval(NET.timer); NET.timer = null; }
  }

  window.showLoading = function(caption){
    const o = ensure(); if(!o) return;
    const cap = document.getElementById('lo-cap');
    if(cap) cap.textContent = caption || '불러오는 중…';
    NET.cap = caption || '';
    const sEl = document.getElementById('lo-sub'); if(sEl) sEl.textContent = '0%';
    const dEl = document.getElementById('lo-det'); if(dEl) dEl.textContent = '';
    const fill = document.getElementById('lo-fill');
    if(fill) fill.style.width = '0%';
    NET.shownAt = Date.now() || 1; NET.total = 0; NET.done = 0; NET.manual = null; NET.detailManual = '';
    NET.bytes = 0; NET.byteAt = 0;
    NET.explicit = true;
    o.classList.add('on');
    startTicker(); paint();
  };

  window.setLoadStep = function(caption, pct, detail){
    const o = ensure(); if(!o) return;
    if(!o.classList.contains('on')){ window.showLoading(caption || NET.cap); }   // v133 — 문구 없이 진행률만 바꿀 때는 앞 문구 그대로
    const cap = document.getElementById('lo-cap');
    if(cap && caption){ cap.textContent = caption; NET.cap = caption; }
    if(typeof pct === 'number' && !isNaN(pct)) NET.manual = pct;
    if(detail != null){ NET.detailManual = String(detail); }
    NET.lastProg = Date.now();                // 화면이 다음 단계로 넘어감 = 진행 중
    paint();
  };

  /* 아래 작은 줄만 바꾸고 싶을 때 — 예: setLoadDetail('학생 명단 12/47') */
  window.setLoadDetail = function(text){
    NET.detailManual = String(text || '');
    NET.lastProg = Date.now();
    const d = document.getElementById('lo-det'); if(d) d.textContent = NET.detailManual;
  };

  /* 🧹 임시 저장(서비스워커·캐시)이 꼬였을 때 — 비우고 새로 연다 */
  window.__cleanReload = async function(){
    try {
      if(navigator.serviceWorker){
        const rs = await navigator.serviceWorker.getRegistrations();
        for(const r of rs) await r.unregister();
      }
      if(window.caches){
        const ks = await caches.keys();
        for(const k of ks) await caches.delete(k);
      }
      sessionStorage.removeItem('loRetried'); sessionStorage.removeItem('loAuto2');
    } catch(e){}
    location.reload();
  };

  window.hideLoading = function(){
    // v133 — «저절로 다시 열기» 기록은 여기서 지우지 않는다 (5분이 지나면 저절로 풀림 · 되풀이 막기)
    const st = document.getElementById('lo-stall'); if(st){ st.style.display='none'; st.__mode=''; }
    if(ov) ov.classList.remove('on');
    NET.shownAt = 0; NET.manual = null; NET.explicit = false; NET.detailManual = '';
    stopTicker();
  };

  /* 페이지가 처음 열릴 때부터 표시 — 스크립트·자료 받는 과정이 그대로 보인다 */
  if(document.readyState === 'loading'){
    const boot = () => {
      if(NET.explicit) return;               // 페이지가 이미 직접 켰으면 그대로 둔다
      const o = ensure(); if(!o) return;
      const cap = document.getElementById('lo-cap');
      if(cap) cap.textContent = '화면을 여는 중…';
      NET.shownAt = Date.now() || 1;
      o.classList.add('on');
      startTicker(); paint();
    };
    if(document.body) boot();
    else document.addEventListener('DOMContentLoaded', boot, { once:true });
    /* 안전장치: 페이지가 hideLoading을 부르지 않는 화면(공유 보기 등)에서
       요청이 다 끝나고 1.2초가 지나면 스스로 사라진다 */
    const auto = setInterval(() => {
      if(!ov || !ov.classList.contains('on')){ return; }
      if(NET.explicit) return;               // 페이지가 관리 중이면 손대지 않는다
      if(NET.active.size === 0 && document.readyState === 'complete'){
        if(!NET.idleAt) NET.idleAt = Date.now();
        if(Date.now() - NET.idleAt > 1200){ window.hideLoading(); clearInterval(auto); }
      } else NET.idleAt = 0;
    }, 400);
  }

  /* 페이지 이동 시 자동 표시 */
  document.addEventListener('click', function(e){
    const a = e.target.closest && e.target.closest('a[href]');
    if(!a) return;
    const href = a.getAttribute('href') || '';
    if(!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    if(a.target === '_blank' || a.hasAttribute('download')) return;
    if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    try {
      const url = new URL(href, location.href);
      if(url.origin !== location.origin) return;
      if(url.pathname === location.pathname) return;
    } catch(err){ return; }
    window.showLoading('페이지를 여는 중…');
  }, true);

  /* 화면이 뜨면(뒤로 가기로 돌아온 화면 포함) 덮개를 걷는다 — 예전과 같음.
     v133 — 여기서 걷어도 «저절로 다시 열기» 기록은 지워지지 않는다 (예전에는 지워져서 끝없이 다시 열렸다) */
  window.addEventListener('pageshow', function(){ window.hideLoading(); });
})();

/* 🔐 (v-91) 교직원이 아닌 계정으로 로그인된 채 교사 화면을 열었을 때 — 멈춘 화면 대신 까닭과 다시 로그인
   · 학부모 사이트(같은 주소 artist4rhythm-hub.github.io)와 교사 선교사는 «로그인 한 자리»를 함께 씁니다.
     같은 브라우저에서 학부모 계정으로 로그인하면 교사 화면도 그 계정으로 열리고,
     보안 규칙이 교직원 명부(staff) 읽기를 막아 화면이 «권한 없음»으로 멈췄습니다.
   · «권한 없음»이 났을 때 지금 계정이 교직원인지 한 번만 확인하고, 아니면 안내 카드를 띄웁니다.
     (교직원이면 아무것도 하지 않습니다 — 다른 자료 권한 문제는 각 화면이 처리) */
(function(){
  var FB = 'https://www.gstatic.com/firebasejs/10.12.0/';
  var state = '';            // '' 아직 · 'busy' 확인 중 · 'staff' 교직원 확인됨 · 'shown' 카드 띄움
  function isPerm(r){ return !!r && (r.code === 'permission-denied' || /insufficient permissions/i.test(String(r.message || ''))); }
  function esc(s){ return String(s || '').replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }
  function trigger(){
    if(state) return;
    try { if(new URLSearchParams(location.search).get('share')) return; } catch(e){}   // 공유 링크 보기는 로그인과 상관없음
    state = 'busy';
    check().catch(function(){ state = ''; });
  }
  var PERM_TXT = /insufficient permissions|permission-denied/i;
  // ① 붙잡지 않은 오류 (홈·교직원 명부처럼 멈춰 버리던 화면)
  window.addEventListener('unhandledrejection', function(ev){ if(isPerm(ev && ev.reason)) trigger(); });
  // ② 붙잡아서 화면 글로 보여 주는 화면 — «오류: Missing or insufficient permissions» (학사일정·출근부 gate, 연혁 위 띠 등)
  function watchText(){
    if(!window.MutationObserver || !document.body) return;
    var until = Date.now() + 30000;          // 화면을 여는 동안만 봅니다
    var mo = new MutationObserver(function(list){
      if(state && state !== 'busy'){ mo.disconnect(); return; }
      if(Date.now() > until){ mo.disconnect(); return; }
      for(var i = 0; i < list.length; i++){
        var m = list[i], t = m.type === 'characterData' ? (m.target.textContent || '') : '';
        if(!t) for(var j = 0; j < m.addedNodes.length; j++){ t += (m.addedNodes[j].textContent || ''); if(t.length > 2000) break; }
        if(PERM_TXT.test(t)){ mo.disconnect(); trigger(); return; }
      }
    });
    var g = document.getElementById('gate-msg');
    if(g) mo.observe(g, { childList:true, characterData:true, subtree:true });
    mo.observe(document.body, { childList:true });   // 맨 위에 끼워 넣는 오류 띠
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchText, { once:true }); else watchText();
  async function check(){
    var mods = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    var AP = mods[0], AU = mods[1], FS = mods[2];
    var app; try { app = AP.getApp(); } catch(e){ state = ''; return; }
    var auth = AU.getAuth(app);
    var u = auth.currentUser;
    if(!u){ state = ''; return; }
    try { await FS.getDoc(FS.doc(FS.getFirestore(app), 'staff', u.uid)); state = 'staff'; return; }
    catch(e){ if(!isPerm(e)){ state = ''; return; } }
    state = 'shown';
    show(u.email || '', function(){ return AU.signOut(auth); });
  }
  function show(email, doSignOut){
    try { window.__BOOT_OK = true; window.__markAlive && window.__markAlive(); } catch(e){}
    try { window.hideLoading && window.hideLoading(); } catch(e){}
    // 🔐 v136 — 교직원이 아닌 계정이면 이 탭의 연합도 닫는다 (띠 · 열린 상태를 이어받지 않게)
    try {
      if(window.orgCore && orgCore.setUnion) orgCore.setUnion(false); else sessionStorage.removeItem('gyosa_union');
      sessionStorage.removeItem('gyosa_union_uid');
      var ub = document.getElementById('union-band'); if(ub) ub.remove();
      document.documentElement.classList.remove('union-on');
    } catch(e){}
    var old = document.getElementById('bootFix'); if(old) old.remove();
    var d = document.createElement('div'); d.id = 'staffGate';
    d.innerHTML = '<div style="position:fixed;inset:0;background:#F2F0EB;display:flex;align-items:center;justify-content:center;z-index:100000;padding:16px;font-family:var(--font-ui,sans-serif)">'
      + '<div style="background:#fff;border-radius:16px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.08)">'
      + '<div style="font-size:34px">🔐</div>'
      + '<div style="font-weight:900;font-size:16px;margin:10px 0 8px;color:#1E3932">교직원 계정이 아니에요</div>'
      + '<div style="font-size:13px;color:#3F4A45;line-height:1.7">지금 이 브라우저는<br><b style="color:#00704A;word-break:break-all">' + esc(email || '(이메일 없는 계정)') + '</b><br>계정으로 로그인되어 있어요.<br>이 계정은 교직원 명부에 없어서 교사 선교사를 열 수 없어요.</div>'
      + '<div style="font-size:11.5px;color:#5A6560;line-height:1.65;background:#F2F0EB;border-radius:10px;padding:10px 12px;margin-top:12px;text-align:left">'
      + '같은 브라우저에서 <b>학부모 사이트</b>에 학부모 계정으로 로그인하면, 교사 선교사도 그 계정으로 열려요. (두 사이트가 로그인 한 자리를 함께 써요)</div>'
      + '<button id="sgOut" style="margin-top:14px;width:100%;padding:12px;border:0;border-radius:10px;background:#00704A;color:#fff;font-weight:800;font-size:14px;font-family:inherit;cursor:pointer">🔑 로그아웃하고 교직원 계정으로 로그인</button>'
      + '<a href="' + location.origin + '/daniel-parents/" style="display:block;margin-top:8px;width:100%;box-sizing:border-box;padding:11px;border:1.5px solid #E3E1DA;border-radius:10px;background:#fff;color:#5A6560;font-weight:700;font-size:12.5px;text-decoration:none">학부모 사이트로 가기</a>'
      + '<div style="font-size:10.5px;color:#9AA29D;margin-top:10px;line-height:1.6">학부모 계정으로 확인할 때는 Chrome <b>시크릿 창</b>에서 열면 교사 로그인과 섞이지 않아요.</div>'
      + '</div></div>';
    var put = function(){
      document.body.appendChild(d);
      var b = document.getElementById('sgOut');
      if(b) b.onclick = async function(){
        b.disabled = true; b.textContent = '로그아웃하는 중…';
        try { await doSignOut(); } catch(e){}
        var base = location.pathname.replace(/[^\/]*$/, '');
        location.replace(base + 'index.html');
      };
    };
    if(document.body) put(); else document.addEventListener('DOMContentLoaded', put, { once:true });
  }
})();
