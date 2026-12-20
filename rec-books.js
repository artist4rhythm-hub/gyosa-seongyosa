/* ═══════════════════════════════════════════════════════════
   🔐 rec-books.js — 생활기록부: 주민등록번호 보관 (v288 · 현우님 12/20 — 학교 내규에 따라 전부 저장 · 개인 식별이 정확해야 함)
   · 어디에: recSecret/{학생}          — 암호문만 (AES-GCM 256 · 학생마다 다른 초기값 · 학생 열쇠로 묶음)
             recSecretKey/main         — 암호를 푸는 열쇠 (한 번 만들면 못 바꿈 · 손 백업 · 자동 백업에 넣지 않음)
             recSecret/{학생}/access   — 저장 · 전체 보기 · 전체 출력 · 지우기 기록 (더하기만)
             recSecretKey/admins       — 입력 · 전체 보기를 할 수 있는 관리자 명단 (수퍼관리자만 고침)
   · 누가 (보안 규칙 v75)
       ─ 입력 · 고치기 · 전체 보기: 수퍼관리자 · 수퍼관리자가 명단에 넣은 관리자 (역할 칸만으로는 열리지 않음)
       ─ 전체 출력: 그 학년도(올해 · 지난해)의 최종 담당 · 수퍼관리자 — «출력» 탭에서만
       ─ 그 밖의 선생님: 읽지 못함 → 화면 · 출력에는 «090315-3******»(생년월일 + 뒤 첫자리 + 별표)만
       ─ 지우기(파기): 수퍼관리자만 — 암호문을 비워 저장한다 (문서는 남아 저장 번호 · 기록이 이어짐)
   · 전체 번호는 화면에 늘 가린 채로 두고, «전체 보기»를 눌렀을 때만 잠깐(30초) 보인다 — 기록을 먼저 남기고 그 뒤에 암호를 푼다
   · 한계: 암호를 푸는 열쇠는 읽을 수 있는 분의 브라우저로 내려온다 (서버에서 푸는 방식이 아님) — 읽을 수 있는 분을 좁게 두는 것이 지키는 방법
   · 계산(rrnNorm · rrnFmt · rrnMask · rrnCheck · rrnMatch)은 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
/* 13자리 숫자로 — 줄표 · 빈칸은 떼고, 13자리가 아니면 null */
export function rrnNorm(s){ const d = String(s == null ? '' : s).replace(/[\s-]/g, ''); return /^\d{13}$/.test(d) ? d : null; }
export const rrnFmt = d => (rrnNorm(d) ? `${rrnNorm(d).slice(0, 6)}-${rrnNorm(d).slice(6)}` : '');
export const rrnMask = d => (rrnNorm(d) ? `${rrnNorm(d).slice(0, 6)}-${rrnNorm(d)[6]}******` : '');
/* 끝자리 검사 (2020년 10월 뒤에 받은 번호는 맞지 않을 수 있어 «알림»으로만 쓴다) */
export function rrnCheck(s){ const d = rrnNorm(s); if(!d) return false; const w = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5]; let t = 0; for(let i = 0; i < 12; i++) t += Number(d[i]) * w[i]; return (11 - (t % 11)) % 10 === Number(d[12]); }
/* 학생관리의 생년월일 · 성별과 맞는가 → 다른 점 목록 (비어 있으면 맞음) */
export function rrnMatch(s, birth, gender){
  const d = rrnNorm(s); if(!d) return ['13자리 숫자가 아니에요']; const out = [];
  if(/^\d{4}-\d{2}-\d{2}$/.test(birth || '')){ const y = Number(birth.slice(0, 4)); if(d.slice(0, 6) !== birth.slice(2, 4) + birth.slice(5, 7) + birth.slice(8, 10)) out.push('앞 6자리가 학생관리의 생년월일과 달라요');
    const g = (gender === '남' || gender === 'M') ? '남' : (gender === '여' || gender === 'F') ? '여' : ''; const c = d[6];
    if(g && ['1', '2', '3', '4'].includes(c)){ const want = g === '남' ? (y >= 2000 ? '3' : '1') : (y >= 2000 ? '4' : '2'); if(c !== want) out.push('뒤 첫자리가 학생관리의 성별 · 태어난 해와 달라요'); } }
  if(!rrnCheck(d)) out.push('끝자리 검사가 맞지 않아요 (잘못 적었을 수 있어요)');
  return out;
}

/* ═══ 암호 ═══ */
const b64 = u8 => { let s = ''; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let X = null, G = null, KEY = null, KID = '', ADMINS = null;
export function init(x, g){ X = x; G = g; KEY = null; KID = ''; ADMINS = null; loadAdmins(); }
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
const errKo = e => denied(e) ? '권한이 없어요 (🔐 보안 규칙 v75를 게시했는지 확인해 주세요)' : ((e && e.message) || String(e));
/* 입력 · 전체 보기를 할 수 있는 사람 — 수퍼관리자 · 수퍼관리자가 명단(recSecretKey/admins)에 넣은 분 */
async function loadAdmins(){ try{ const sn = await X.fs.getDoc(X.fs.doc(X.db, 'recSecretKey', 'admins')); ADMINS = sn.exists() && Array.isArray(sn.data().uids) ? sn.data().uids.filter(u => typeof u === 'string') : []; }catch(e){ ADMINS = []; } if(G && G.redraw) G.redraw(); }
export const isAdmin = () => { const u = X && X.CU(); return !!u && (u.role === 'super' || (Array.isArray(ADMINS) && ADMINS.includes(u.uid))); };
/* 열쇠 — 없으면 만들 수 있는 분만 만든다 · 열쇠 번호(kid)를 암호문에도 적어 두어 열쇠가 바뀌면 알 수 있게 */
async function key(make){
  if(KEY) return KEY; const { fs, db, CU } = X; const ref = fs.doc(db, 'recSecretKey', 'main');
  let sn = await fs.getDoc(ref);
  if(!sn.exists()){ if(!make) return null;
    const raw = crypto.getRandomValues(new Uint8Array(32)); const kid = b64(crypto.getRandomValues(new Uint8Array(6)));
    try{ await fs.setDoc(ref, { k: b64(raw), kid, at: fs.serverTimestamp(), by: CU().uid }); }catch(e){ /* 그 사이 다른 분이 만들었을 수 있음 — 아래에서 다시 읽음 */ }
    sn = await fs.getDoc(ref); if(!sn.exists()) throw new Error('열쇠를 만들지 못했어요'); }
  KID = str(sn.data().kid, 20);
  KEY = await crypto.subtle.importKey('raw', unb64(sn.data().k), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); return KEY;
}
const aad = sid => new TextEncoder().encode('recSecret/' + sid);      // 암호문을 그 학생에게 묶음 — 다른 학생 문서로 옮기면 풀리지 않음
async function seal(sid, d){ const k = await key(true); const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(sid) }, k, new TextEncoder().encode(d))); return { iv: b64(iv), ct: b64(ct), kid: KID }; }
const ref = sid => X.fs.doc(X.db, 'recSecret', sid);
const logDoc = (sid, id) => id ? X.fs.doc(X.fs.collection(ref(sid), 'access'), id) : X.fs.doc(X.fs.collection(ref(sid), 'access'));
const logData = (act, note) => ({ by: X.CU().uid, byName: str(X.CU().name, 40).replace(/\d{6,}/g, ''), at: X.fs.serverTimestamp(), act, note: str(note, 100).replace(/\d{6,}/g, '') });
/* 저장된 번호가 있는지만 — 암호는 풀지 않는다 → 'stored' 있음 · 'none' 없음 · 'denied' 내가 읽을 수 없음 · 'error' */
export async function has(sid){
  try{ const sn = await X.fs.getDoc(ref(sid)); return sn.exists() && sn.data().ct ? { state: 'stored', rev: Number(sn.data().rev) || 0, byName: str(sn.data().upByName, 40) } : { state: 'none', rev: sn.exists() ? Number(sn.data().rev) || 0 : 0 }; }
  catch(e){ return { state: denied(e) ? 'denied' : 'error' }; }
}
/* 기록 한 줄 — 남기지 못하면 false */
export async function log(sid, act, note){ try{ await X.fs.setDoc(logDoc(sid), logData(act, note)); return true; }catch(e){ return false; } }
/* 전체 번호 — 먼저 기록을 남기고, 남긴 뒤에만 암호를 푼다 → { rrn } 또는 { err: 'log' 기록 실패 | 'none' | 'key' 열쇠가 없거나 다름 | 'denied' | 'error' } */
export async function reveal(sid, act, note){
  if(!(await log(sid, act, note))) return { err: 'log' };
  try{ const sn = await X.fs.getDoc(ref(sid)); if(!sn.exists() || !sn.data().ct) return { err: 'none' }; const v = sn.data();
    const k = await key(false); if(!k || (v.kid && KID && v.kid !== KID)) return { err: 'key' };
    let pt; try{ pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv), additionalData: aad(sid) }, k, unb64(v.ct)); }catch(e){ return { err: 'key' }; }
    const d = rrnNorm(new TextDecoder().decode(pt)); return d ? { rrn: d } : { err: 'key' };
  }catch(e){ return { err: denied(e) ? 'denied' : 'error' }; }
}
export const revealKo = r => ({ log: '기록을 남기지 못해 보여 주지 않았어요', none: '저장된 번호가 없어요', key: '암호를 풀 수 없어요 — 열쇠가 없거나 저장할 때의 열쇠와 달라요 (수퍼관리자에게 알려 주세요)', denied: '권한이 없어요', error: '불러오지 못했어요' }[r && r.err] || '');
async function saveRrn(sid, d, baseRev){      // d = 13자리 · null이면 지우기(암호문 비움) · baseRev = 창을 열 때 본 저장 번호
  const { fs, db, CU } = X; const sn = await fs.getDoc(ref(sid)); const curRev = sn.exists() ? Number(sn.data().rev) || 0 : 0;
  if(baseRev != null && curRev !== baseRev) throw new Error('다른 분이 먼저 저장했어요 — 새로 불러왔어요. 다시 해 주세요');
  const rev = curRev + 1; const s = d ? await seal(sid, d) : { iv: '', ct: '', kid: '' };
  const bt = fs.writeBatch(db);
  bt.set(ref(sid), { sid, iv: s.iv, ct: s.ct, kid: s.kid, rev, upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40).replace(/\d{6,}/g, '') });
  bt.set(logDoc(sid, 's' + rev), logData(d ? 'save' : 'delete', d ? (sn.exists() && sn.data().ct ? '고침' : '새로 저장') : ''));
  await bt.commit();
}

/* ═══ 창 — 입력 · 고치기 · 전체 보기 · 지우기 (수퍼관리자 · 관리자) ═══ */
export const adminsLoaded = () => ADMINS != null;
export const btnHTML = sid => isAdmin() ? `<button class="btn sm" data-rsopen="${X.esc(sid)}">${G.ic('badge')} 주민등록번호</button>` : '';
export async function openModal(sid, onDone){
  const { modal, esc, toast, fs } = X; if(!isAdmin()) return; const stu = (X.STUS() || []).find(s => s.id === sid) || {}; const ic = G.ic;
  let cur = null, shown = '', busy = false, logs = null, typed = '', warn = null, delAsk = false, hideT = 0, pickAdm = false;      // cur = { state, rev } · shown = 지금 보이는 전체 번호(없으면 가림)      // 창은 한 번에 하나만 뜨므로 «확인»도 이 창 안에서 묻는다
  const m = modal(`<h3>${ic('badge')} 주민등록번호 — ${esc(stu.name || '')}</h3><div id="rs-body"><div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div>`);
  const body = m.box.querySelector('#rs-body'); let closed = false; const close = () => { if(closed) return; closed = true; cur = null; shown = ''; clearTimeout(hideT); body.innerHTML = ''; m.close(); if(onDone) onDone(); };
  const masked = () => (G.mask ? G.mask(stu) : '') || '가린 모양';
  const bk = m.box.parentNode.querySelector('.mbk'); if(bk) bk.onclick = close;
  const draw = () => { if(closed) return; const st = cur ? cur.state : ''; const stored = st === 'stored';
    const admL = pickAdm ? [...X.STAFF()].filter(([u, v]) => v.role !== 'super' && ((v.role === 'org_admin' && (v.orgs || [v.org]).includes('daniel')) || (ADMINS || []).includes(u))).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'ko')) : [];
    body.innerHTML = `<div class="rs-row"><b>지금</b><div>${stored ? `<span class="rs-num" id="rs-val">${esc(shown ? rrnFmt(shown) : masked())}</span><span class="rb-ch gr auto">저장됨${cur.byName ? ` · ${esc(cur.byName)}` : ''}</span>` : `<span class="rb-ch ${st === 'none' ? 'gy' : 'red'} auto">${st === 'none' ? '저장된 번호 없음' : st === 'denied' ? '읽을 권한이 없어요' : '불러오지 못했어요'}</span>`}</div>${stored ? `<button class="btn sm" data-rsshow ${busy ? 'disabled' : ''}>${ic(shown ? 'visibility_off' : 'visibility')} ${shown ? '가리기' : '전체 보기'}</button>` : '<span></span>'}</div>
      <div class="rs-row"><b><label for="rs-in">${stored ? '고치기' : '입력'}</label></b><input class="rb-in rs-in" id="rs-in" data-rsin inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="14" placeholder="13자리 (줄표는 없어도 돼요)" value="${esc(typed)}" ${busy || warn || !(stored || st === 'none') ? 'disabled' : ''}><button class="btn sm g" data-rssave ${busy || warn || !(stored || st === 'none') ? 'disabled' : ''}>저장</button></div>
      ${warn ? `<div class="rs-warn" role="alert"><b>${ic('warning')} 확인해 주세요</b>${warn.map(w => `<div>${esc(w)}</div>`).join('')}<div class="mact"><button class="btn sm" data-rsback>다시 적기</button><button class="btn sm g" data-rsforce>그대로 저장</button></div></div>` : ''}
      ${delAsk ? `<div class="rs-warn" role="alert"><b>${ic('warning')} 저장된 번호를 지워요</b><div>되돌릴 수 없어요 (기록은 남아요)</div><div class="mact"><button class="btn sm" data-rsback>그만두기</button><button class="btn sm r" data-rsdelyes>지우기</button></div></div>` : ''}
      <div class="rs-notes"><span class="rb-ch gy auto">암호로 바꿔 저장해요</span><span class="rb-ch gy auto">볼 때마다 기록이 남아요</span><span class="rb-ch gold auto">다른 선생님에게는 ${esc(masked())}만 보여요</span></div>
      ${logs ? `<details class="rs-log"><summary>${ic('history')} 기록 <span class="rb-ch gy auto">${logs.length}개</span></summary>${logs.map(l => `<div class="rb-log"><div>${esc(G.fmt(l.at))}</div><div><b>${esc(l.byName)}</b></div><div>${esc({ save: '저장', view: '전체 보기', print: '전체 출력', delete: '지우기' }[l.act] || l.act)}${l.note ? ' · ' + esc(l.note) : ''}</div></div>`).join('') || '<div class="rb-empty">아직 기록이 없어요</div>'}</details>` : ''}
      ${X.isSuper() ? `<details class="rs-log" data-rsadm ${pickAdm ? 'open' : ''}><summary data-rsadmt>${ic('admin_panel_settings')} 입력 · 전체 보기를 할 수 있는 관리자 <span class="rb-ch gy auto">수퍼관리자 + ${(ADMINS || []).length}명</span></summary>${pickAdm ? `<div class="rb-pick">${admL.map(([u, v]) => `<label><input type="checkbox" data-rsadmu value="${esc(u)}" ${(ADMINS || []).includes(u) ? 'checked' : ''}> <span>${esc(v.name || '')}</span></label>`).join('') || '<div class="rb-empty">다니엘아마츠학교 관리자가 없어요</div>'}</div><div class="mact"><button class="btn sm g" data-rsadmsave ${busy ? 'disabled' : ''}>명단 저장</button></div>` : ''}</details>` : ''}
      <div class="mact">${stored && X.isSuper() ? `<button class="btn r" data-rsdel ${busy ? 'disabled' : ''}>지우기</button>` : ''}<span style="flex:1"></span><button class="btn" data-rsclose>닫기</button></div>`; };
  const loadLogs = async () => { try{ const q = await fs.getDocs(fs.query(fs.collection(ref(sid), 'access'), fs.orderBy('at', 'desc'), fs.limit(20))); const L = []; q.forEach(d => { const v = d.data() || {}; L.push({ at: v.at && v.at.toMillis ? v.at.toMillis() : (v.at && v.at.seconds ? v.at.seconds * 1000 : 0), byName: str(v.byName, 40), act: str(v.act, 10), note: str(v.note, 100) }); }); logs = L; }catch(e){ logs = null; } };
  const reload = async () => { cur = await has(sid); shown = ''; clearTimeout(hideT); typed = ''; warn = null; delAsk = false; await loadLogs(); draw(); };
  const doSave = async d => { busy = true; warn = null; draw(); try{ await saveRrn(sid, d, cur && cur.rev != null ? cur.rev : null); toast(d ? '저장했어요 ✓' : '지웠어요'); }catch(er){ toast((d ? '저장하지 못했어요 — ' : '지우지 못했어요 — ') + errKo(er), 'err'); } busy = false; return reload(); };
  m.box.addEventListener('click', async e => {
    const t = e.target.closest('[data-rsshow],[data-rssave],[data-rsdel],[data-rsclose],[data-rsback],[data-rsforce],[data-rsdelyes],[data-rsadmt],[data-rsadmsave]'); if(!t || t.disabled || busy) return;
    const inp = m.box.querySelector('[data-rsin]'); if(inp && !inp.disabled) typed = inp.value;
    if('rsclose' in t.dataset) return close();
    if('rsback' in t.dataset){ warn = null; delAsk = false; return draw(); }
    if('rsadmt' in t.dataset){ e.preventDefault(); if(!X.isSuper()) return; pickAdm = !pickAdm; return draw(); }
    if('rsadmsave' in t.dataset){ if(!X.isSuper()) return; const uids = [...m.box.querySelectorAll('[data-rsadmu]:checked')].map(i => i.value).slice(0, 20);
      busy = true; draw(); try{ await fs.setDoc(fs.doc(X.db, 'recSecretKey', 'admins'), { uids, at: fs.serverTimestamp(), by: X.CU().uid }); ADMINS = uids; pickAdm = false; toast('명단을 저장했어요 ✓'); }catch(er){ toast('저장하지 못했어요 — ' + errKo(er), 'err'); } busy = false; return draw(); }
    if('rsshow' in t.dataset){ clearTimeout(hideT); if(shown){ shown = ''; return draw(); }
      busy = true; draw(); const r = await reveal(sid, 'view', '입력 창'); busy = false; if(closed) return; if(!r.rrn){ toast(revealKo(r), 'err'); return draw(); }
      shown = r.rrn; hideT = setTimeout(() => { shown = ''; draw(); }, 30000); await loadLogs(); return draw(); }      // 30초 뒤 저절로 가림
    if('rssave' in t.dataset){ const d = rrnNorm(typed); if(!d){ toast('13자리 숫자로 적어 주세요', 'err'); return; }
      const w = rrnMatch(d, stu.birth, stu.gender); if(w.length){ warn = w; delAsk = false; return draw(); } return doSave(d); }
    if('rsforce' in t.dataset){ const d = rrnNorm(typed); if(!d){ warn = null; return draw(); } return doSave(d); }
    if('rsdel' in t.dataset){ if(!X.isSuper()) return; delAsk = true; warn = null; return draw(); }
    if('rsdelyes' in t.dataset){ if(!X.isSuper()) return; return doSave(null); }
  });
  m.box.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing && e.target.matches('[data-rsin]')){ const b = m.box.querySelector('[data-rssave]'); if(b) b.click(); } });
  await reload();
}
export const CSS = `
.rs-row{display:grid;grid-template-columns:64px minmax(0,1fr) 116px;gap:10px;align-items:center;min-height:48px;padding:6px 0;border-top:1px solid var(--ivd)}.rs-row:first-child{border-top:0}
.rs-row>b{font-size:13px;color:var(--ts)}.rs-row>div{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0}.rs-row .btn{width:100%}
.rs-num{font-size:16px;font-weight:800;letter-spacing:.06em;font-variant-numeric:tabular-nums;color:var(--tx)}.rs-in{font-variant-numeric:tabular-nums;letter-spacing:.06em}
.rs-warn{border:1px solid var(--goldd);background:var(--goldp);border-radius:10px;padding:10px 12px;margin:8px 0;font-size:13px;color:var(--tx);display:flex;flex-direction:column;gap:4px}.rs-warn>b{display:flex;align-items:center;gap:6px;color:var(--goldd)}.rs-warn .mact{margin-top:6px}
.rs-notes{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.rs-log{border:1px solid var(--ivd);border-radius:10px;padding:0 12px;margin-bottom:10px}.rs-log>summary{display:flex;align-items:center;gap:8px;min-height:40px;cursor:pointer;font-size:13px;font-weight:800;color:var(--gd);list-style:none}.rs-log>summary::-webkit-details-marker{display:none}
@media (max-width:600px){.rs-row{grid-template-columns:1fr}.rs-row .btn{height:40px}}
`;
