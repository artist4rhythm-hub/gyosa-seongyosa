/* ═══════════════════════════════════════════════════════════
   🔒 rec-bookc.js — 생활기록부(고등부) 3단계: 학년 마감 · 다시 열기 (v287)
   · 단위: 학년도 × 학년 (10 · 11 · 12학년) — «이 학생만 마감»도 있음 (연중에 전학 · 자퇴하는 학생)
   · 마감 조건: 그 학년 학생이 모두 가져와져 있고 · 빈 칸 0 · 완료 전 칸 0  (쓸 것이 없는 칸은 «해당 없음»을 켜야 채운 것으로 셈)
   · 마감하면: 학생 문서에 closed = true → 그 학생의 칸은 아무도 고치지 못함 (보안 규칙) · 그때 글을 한 벌 굳혀 둠
       recBookConfig/{학년도}/books/{학생}/snaps/{판}  — 마감 때 전체 한 벌 (더하기만 · 고치기 · 지우기 없음)
       recBookConfig/{학년도}.close.g10 … g12          — 그 학년이 모두 마감되었는지 (가져오기 · 항목 구성 잠금의 기준)
   · 누가: 마감 = 최종 담당 · 수퍼관리자 / 다시 열기 = 수퍼관리자만 · 까닭 필수 (보안 규칙 v74)
   · 다시 열어 고친 뒤 다시 마감하면 판 번호가 하나 오르고 새 한 벌이 쌓임 (앞 판은 그대로 남음)
   · 기록: 마감 · 다시 열기 모두 «바꾼 기록»(log)에 한 줄 (누가 · 언제 · 까닭)
   · 계산(normClose · anyClosed · readyOf · checkGrade · snapOf · gradeIds)은 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
import * as W from './rec-bookw.js?v=287';
export const GRADES = [10, 11, 12];
export const gkey = g => 'g' + Number(g);
export const SNAP_MAX = 900000;      // 한 벌의 크기 한도 (문서 하나 1MB 안쪽)
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
const int = v => Math.max(0, Math.floor(Number(v) || 0));
const bytes = s => { let n = 0; for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xD800 && c <= 0xDBFF) ? (i++, 4) : 3; } return n; };

/* 저장된 마감 칸을 믿을 수 있는 모양으로 — g10 · g11 · g12 만 */
export function normClose(c){
  const o = {}; if(!c || typeof c !== 'object') return o;
  GRADES.forEach(g => { const v = c[gkey(g)]; if(!v || typeof v !== 'object') return;
    o[gkey(g)] = { closed: v.closed === true, ver: int(v.ver), at: Number(v.at) || 0, by: str(v.by, 60), byName: str(v.byName, 40), why: str(v.why, 200), n: int(v.n) }; });
  return o;
}
export const closeOf = (conf, g) => ((conf && conf.close) || {})[gkey(g)] || { closed: false, ver: 0, at: 0, by: '', byName: '', why: '', n: 0 };
export const anyClosed = conf => GRADES.some(g => closeOf(conf, g).closed);
/* 그 학년의 학생 — 반 명단 + 명단에는 없지만 그 학년으로 가져온 학생(전학 · 자퇴) */
export function gradeIds(hs, books, g){
  const ids = []; const seen = new Set();
  ((hs && hs.secs) || []).filter(s => Number(s.gradeNo) === Number(g)).forEach(s => (s.students || []).forEach(id => { if(!seen.has(id)){ seen.add(id); ids.push(id); } }));
  const inRoster = new Set(); ((hs && hs.secs) || []).forEach(s => (s.students || []).forEach(id => inRoster.add(id)));
  if(books) [...books.values()].filter(b => Number(b.gradeNo) === Number(g) && !inRoster.has(b.id)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko')).forEach(b => { if(!seen.has(b.id)){ seen.add(b.id); ids.push(b.id); } });
  return ids;
}
/* 학생 한 명 — 마감할 준비가 되었나 (p = 진행 숫자 { n, done, empty, err }) */
export function readyOf(book, p){
  if(!book) return { ok: false, why: 'none', empty: 0, wip: 0 };
  if(book.closed) return { ok: true, why: 'closed', empty: 0, wip: 0 };
  if(!p) return { ok: false, why: 'count', empty: 0, wip: 0 };
  if(p.err) return { ok: false, why: 'err', empty: 0, wip: 0 };
  if(!p.n) return { ok: false, why: 'nosec', empty: 0, wip: 0 };
  const wip = Math.max(0, p.n - p.done);
  if(p.empty) return { ok: false, why: 'empty', empty: p.empty, wip };
  if(wip) return { ok: false, why: 'wip', empty: 0, wip };
  return { ok: true, why: 'ready', empty: 0, wip: 0 };
}
/* 학년 하나의 점검 */
export function checkGrade(ids, books, prog){
  const o = { n: ids.length, got: 0, closed: 0, ready: 0, empty: 0, wip: 0, counting: 0, bad: 0, rows: [] };
  ids.forEach(id => { const b = books.get(id) || null; const r = readyOf(b, prog.get(id));
    if(b) o.got++; if(b && b.closed) o.closed++; else if(r.ok) o.ready++;
    if(r.why === 'count') o.counting++; if(r.why === 'err' || r.why === 'nosec') o.bad++;
    o.empty += r.empty; o.wip += r.wip; o.rows.push({ id, book: b, r }); });
  o.all = o.n > 0 && o.closed === o.n;                                                   // 모두 마감됨
  o.can = o.n > 0 && !o.counting && o.closed < o.n && o.ready + o.closed === o.n;        // 남은 학생을 마감할 수 있음
  return o;
}
/* 마감 때 굳혀 두는 한 벌 — 보이는 항목만 · 항목 구성 순서대로 */
export function snapOf(secs, conf){
  const ord = new Map(); conf.sections.forEach((s, i) => { if(!conf.trash[s.k]) ord.set(s.k, { i, name: s.name }); });
  const L = (secs || []).filter(x => x && ord.has(x.k)).sort((a, b) => ord.get(a.k).i - ord.get(b.k).i || String(a.sub || '').localeCompare(String(b.sub || ''), 'ko'))
    .map(x => ({ id: str(x.id, 100), k: str(x.k, 30), name: str(ord.get(x.k).name, 60), sub: str(x.sub, 80), text: x.na ? '' : str(x.text, W.TEXT_MAX), na: !!x.na, rev: int(x.rev) }));
  return { secs: L, bytes: bytes(JSON.stringify(L)) };
}
const WHY_KO = { none: '가져오기 전', count: '세는 중', err: '못 읽음', nosec: '칸 없음', ready: '준비됨', closed: '마감됨' };

/* ═══ 화면 ═══ */
let X = null, G = null, BUSY = false;
export function init(x, g){ X = x; G = g; }
export const busy = () => BUSY;      // 마감 · 다시 열기가 도는 동안 학년도 · 작은 탭을 바꾸지 못하게 (다른 학년도에 쓰는 일이 없게)
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
const errKo = e => denied(e) ? '권한이 없어요 (🔐 보안 규칙 v74를 게시했는지 확인해 주세요)' : ((e && e.message) || String(e));
const ring = (pct, label) => { const r = 26, c = 2 * Math.PI * r; const p = Math.max(0, Math.min(100, pct));
  return `<svg class="rk-ring" viewBox="0 0 64 64" role="img" aria-label="${label}"><circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--ivd)" stroke-width="7"/>${p > 0 ? `<circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--gm)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>` : ''}<text x="32" y="${p >= 100 ? 36.5 : 37}" text-anchor="middle" font-size="${p >= 100 ? 13 : 15}" font-weight="800" fill="var(--tx)">${Math.round(p)}%</text></svg>`; };
/* 작은 탭에 보이는 지금 상태 한 줄 */
export function stateLine(conf){ const n = GRADES.filter(g => closeOf(conf, g).closed).length; return n === 0 ? '열림' : n === GRADES.length ? '모두 마감' : `${n}개 학년 마감`; }

export function html(hs){
  const { esc } = X; const { ic, dw, fmt } = G; const conf = G.conf(); const st = W.ensure();
  if(!st.ready) return `<div class="rb-card"><div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div>`;
  if(st.denied) return `<div class="rb-card"><div class="rb-empty">${ic('lock')}<b>학생 자료를 읽을 수 없어요</b>보안 규칙을 확인해 주세요</div></div>`;
  const sup = X.isSuper(); const dis = BUSY ? 'disabled' : '';
  const stu = new Map((X.STUS() || []).map(s => [s.id, s]));
  let cards = '', drawers = '';
  GRADES.forEach(g => {
    const ids = gradeIds(hs, st.books, g); const c = checkGrade(ids, st.books, st.prog); const f = closeOf(conf, g);
    const ver = Math.max(0, ...c.rows.map(r => int(r.book && r.book.ver))); const stuck = f.closed && !c.all;      // 마감 표시는 켜져 있는데 열린 학생 · 새 학생이 있음
    const chip = !c.n ? '<span class="rb-ch gy auto">학생 없음</span>' : c.all ? `<span class="rb-ch gr auto">마감됨${ver ? ` · ${ver}판` : ''}</span>` : c.closed ? `<span class="rb-ch gold auto">일부 마감 ${c.closed} / ${c.n}</span>` : '<span class="rb-ch gy auto">열림</span>';
    const li = (ok, t, v) => `<li class="${ok ? 'ok' : 'no'}" aria-label="${t} ${v} — ${ok ? '됨' : '남음'}">${ic(ok ? 'check_circle' : 'error')}<span>${t}</span><b>${v}</b></li>`;
    const whyNot = c.can ? '' : c.counting ? '세는 중이에요' : c.got < c.n ? '아직 가져오지 않은 학생이 있어요' : c.empty ? '빈 칸이 남아 있어요' : c.wip ? '완료 전 칸이 남아 있어요' : c.bad ? '읽지 못한 학생이 있어요' : '';
    const wait = c.counting ? '…' : null;
    cards += `<section class="rb-card rk-g" data-rcg="${g}"><div class="rb-h">${ic('school')} ${g}학년 <span class="sp"></span>${chip}</div>
      ${c.n ? `<div class="rk-top">${ring((c.ready + c.closed) / c.n * 100, `준비된 학생 ${c.ready + c.closed} / ${c.n}`)}<div class="rk-nums"><div class="rb-tile"><small>학생</small><b>${c.n}</b></div><div class="rb-tile"><small>준비됨</small><b>${wait || c.ready}</b></div><div class="rb-tile"><small>마감</small><b>${c.closed}</b></div></div></div>
      <ul class="rk-chk">${li(c.got === c.n, '가져온 학생', `${c.got} / ${c.n}`)}${li(!c.counting && !c.empty, '빈 칸', wait || c.empty)}${li(!c.counting && !c.wip, '완료 전 칸', wait || c.wip)}</ul>
      <div class="rk-act">${c.all ? (f.closed ? `<span class="rb-ch gr auto">${esc(f.byName || '')} · ${esc(fmt(f.at))}</span>` : `<button class="btn sm" data-rcsync="${g}" ${dis}>${ic('sync')} 마감 표시 맞추기</button>`) : `<button class="btn g" data-rcclose="${g}" ${c.can && !BUSY ? '' : 'disabled'} title="${whyNot}">${ic('lock')} ${c.closed ? '남은 학생 마감' : '마감'}</button>`}
        ${sup && (c.closed || stuck) ? `<button class="btn" data-rcopen="${g}" ${dis}>${ic('lock_open')} 다시 열기</button>` : ''}</div>${stuck ? `<div class="rk-note">${ic('info')} 마감한 뒤 명단이 바뀌었어요 — 수퍼관리자가 다시 열어야 가져올 수 있어요</div>` : ''}` : `<div class="rb-empty">${ic('person_off')}이 학년의 학생이 없어요</div>`}</section>`;
    if(c.n) drawers += dw('c' + g, 'groups', `${g}학년 학생별`, c.all ? '모두 마감' : `준비 ${c.ready + c.closed} · 남음 ${c.n - c.ready - c.closed}`,
      `<div class="rb-tw"><table class="rb-t rk-t"><thead><tr><th style="width:44px">번호</th><th>이름</th><th>상태</th><th></th></tr></thead><tbody>${c.rows.map((r, i) => { const b = r.book; const w = r.r.why;
        const stc = w === 'closed' ? `<span class="rb-ch gr auto">마감됨${b.ver ? ` · ${int(b.ver)}판` : ''}</span>` : w === 'ready' ? '<span class="rb-ch bl auto">준비됨</span>' : (w === 'empty' || w === 'wip') ? `${r.r.empty ? `<span class="rb-ch red auto">빈 칸 ${r.r.empty}</span> ` : ''}${r.r.wip ? `<span class="rb-ch gold auto">완료 전 ${r.r.wip}</span>` : ''}` : `<span class="rb-ch ${w === 'err' ? 'red' : 'gy'} auto">${WHY_KO[w] || ''}</span>`;
        return `<tr><td>${i + 1}</td><td><b>${esc((stu.get(r.id) || {}).name || (b && b.name) || '(명단에 없는 학생)')}</b></td><td>${stc}</td><td style="text-align:right;white-space:nowrap">${b ? `<button class="btn sm" data-rcgo="${esc(r.id)}">열기</button>` : ''}${b && !b.closed && w === 'ready' ? ` <button class="btn sm" data-rcone="${esc(r.id)}" data-g="${g}" ${dis}>이 학생만 마감</button>` : ''}${sup && b && b.closed ? ` <button class="btn sm" data-rcre="${esc(r.id)}" data-g="${g}" ${dis}>다시 열기</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`);
  });
  const L = (G.logs() || []).filter(l => l.act === 'close' || l.act === 'reopen');
  let h = `<div class="rk-grid">${cards}</div>${drawers}`;
  h += dw('clog', 'history', '마감 기록', G.logs() == null ? '…' : (G.logs().length >= 40 ? `최근 기록 40개 중 ${L.length}개` : `${L.length}개`), G.logs() == null ? `<div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div>` : L.length ? L.map(l => `<div class="rb-log"><div>${esc(fmt(l.at))}</div><div><b>${esc(l.byName)}</b></div><div title="${esc(l.text)}">${esc(l.text)}</div></div>`).join('') : `<div class="rb-empty">${ic('history')}아직 마감한 적이 없어요</div>`);
  h += dw('cinfo', 'info', '설명', '4가지', `<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="rb-ch gy auto">빈 칸 0 · 완료 전 0이면 마감 단추가 켜져요</span><span class="rb-ch gy auto">쓸 것이 없는 칸은 «해당 없음»</span><span class="rb-ch gr auto">마감하면 그때 글을 한 벌 굳혀 둬요</span><span class="rb-ch gold auto">다시 열기는 수퍼관리자 · 까닭 필수</span></div>`);
  return h;
}

/* ── 마감 — 학생마다: 한 묶음(트랜잭션) 안에서 학생 문서 · 칸을 다시 읽어 확인 → 학생 문서 잠금 + 한 벌 굳히기 ── */
async function closeMany(g, ids){
  const { fs, db, toast, CU } = X; const conf = G.conf(); const y = G.year(); const col = W.booksRef(); const st = W.ensure(); if(!st.ready || BUSY) return;      // 학년도 · 모음은 시작할 때 것으로 고정
  BUSY = true; G.redraw(); window.showLoading && window.showLoading('마감하는 중…');
  const uid = CU().uid, me = str(CU().name, 40); const role = W.roleOf(conf, uid, X.isSuper()); const done = [], notReady = [], failed = []; let i = 0;
  try{
    for(const id of ids){ i++; if(G.year() !== y) break; const b = st.books.get(id); if(!b) continue;
      window.setLoadStep && window.setLoadStep(`마감하는 중… ${i}/${ids.length}`, Math.round(i / ids.length * 100));
      try{ const bref = fs.doc(col, id); const secIds = []; (await fs.getDocs(fs.collection(bref, 'secs'))).forEach(d => secIds.push(d.id)); let res = '';
        await fs.runTransaction(db, async tx => { res = '';
          const bs = await tx.get(bref); if(!bs.exists()){ res = 'gone'; return; } const cur = bs.data(); if(cur.closed){ res = 'already'; return; }
          const S = []; for(const k of secIds){ const d = await tx.get(fs.doc(fs.collection(bref, 'secs'), k)); if(d.exists()) S.push(Object.assign({}, d.data(), { id: k })); }
          if(!readyOf(cur, W.progOf(S, cur, role, uid, conf)).ok){ res = 'notready'; return; }      // 그 사이 칸이 바뀌었으면 마감하지 않음
          const snap = snapOf(S, conf); if(snap.bytes > SNAP_MAX || snap.secs.length > 80){ res = 'big'; return; }
          const ver = int(cur.ver) + 1; const stamp = { upAt: fs.serverTimestamp(), upBy: uid, upByName: me };
          tx.update(bref, Object.assign({ closed: true, ver, closeAt: fs.serverTimestamp(), closeBy: uid, closeByName: me }, stamp));
          tx.set(fs.doc(fs.collection(bref, 'snaps'), String(ver)), { ver, year: Number(y), sid: id, name: str(b.name, 60), secName: str(b.secName, 60), gradeNo: Number(b.gradeNo) || Number(g), n: snap.secs.length, secs: snap.secs, at: fs.serverTimestamp(), by: uid, byName: me });
          res = 'ok'; });
        if(res === 'ok') done.push(b.name || ''); else if(res === 'notready') notReady.push(b.name || ''); else if(res !== 'already') failed.push(b.name || '');
      }catch(e){ if(denied(e) && !done.length && !notReady.length && !failed.length) throw e; failed.push(b.name || ''); } }
    if(done.length && G.year() === y){
      // 학년이 모두 마감되었는지는 서버의 지금 목록으로 판단 (다른 분이 그 사이 다시 열었을 수 있음)
      let fresh = st.books; try{ const m = new Map(); (await fs.getDocs(col)).forEach(d => m.set(d.id, Object.assign({ id: d.id }, d.data()))); fresh = m; }catch(e){ fresh = null; }
      const all = fresh ? gradeIds(G.hs(), fresh, g) : []; const full = all.length > 0 && all.every(id => (fresh.get(id) || {}).closed === true);
      const text = full ? `마감 — ${g}학년 ${all.length}명` : `학생 마감 — ${g}학년 ${done.slice(0, 3).join(' · ')}${done.length > 3 ? ` 외 ${done.length - 3}명` : ''}`;
      const mk = cur => { const c = Object.assign({}, cur.close); const o = closeOf(cur, g); if(full && !o.closed) c[gkey(g)] = { closed: true, ver: o.ver + 1, at: Date.now(), by: uid, byName: me, why: '', n: all.length }; return { close: c }; };
      if(!(await G.save(mk, text, 'close', true)) && !(await G.save(mk, text, 'close', true))) toast('학생은 마감했지만 기록을 남기지 못했어요 — «마감» 탭을 다시 열어 «마감 표시 맞추기»를 눌러 주세요', 'err');
    }
    const rest = `${notReady.length ? ` · 마감하지 못한 학생 ${notReady.length}명 (빈 칸 · 완료 전 칸을 확인해 주세요)` : ''}${failed.length ? ` · 오류로 마감하지 못한 학생 ${failed.length}명 (다시 눌러 주세요)` : ''}`;
    if(done.length) toast(`${done.length}명을 마감했어요 ✓${rest}`, notReady.length || failed.length ? 'err' : '');
    else toast(notReady.length || failed.length ? '마감하지 못했어요' + rest : '마감할 학생이 없어요', 'err');
  }catch(e){ toast('마감하지 못했어요 — ' + errKo(e), 'err'); }
  finally{ BUSY = false; window.hideLoading && window.hideLoading(); W.reload(); G.redraw(); }
}
/* ── 다시 열기 (수퍼관리자) — 까닭을 기록에 남긴 뒤 학생 문서의 잠금을 품 ── */
async function reopen(g, ids, why, label){
  const { fs, toast, CU } = X; const st = W.ensure(); if(!st.ready || BUSY || !X.isSuper()) return; const y = G.year(); const col = W.booksRef();
  BUSY = true; G.redraw(); window.showLoading && window.showLoading('다시 여는 중…'); const uid = CU().uid, me = str(CU().name, 40); let n = 0, bad = 0;
  try{
    const mk = cur => { const c = Object.assign({}, cur.close); const o = closeOf(cur, g); if(o.closed) c[gkey(g)] = Object.assign({}, o, { closed: false, at: Date.now(), by: uid, byName: me, why: str(why, 200) }); return { close: c }; };
    const text = `다시 열기 — ${label} · ${why}`;
    if(!(await G.save(mk, text, 'reopen', true)) && !(await G.save(mk, text, 'reopen', true))) throw new Error('설정을 저장하지 못했어요');
    for(const id of ids){ if(G.year() !== y) break; const b = st.books.get(id); if(!b || !b.closed) continue;
      try{ await fs.updateDoc(fs.doc(col, id), { closed: false, openAt: fs.serverTimestamp(), openBy: uid, openByName: me, openWhy: str(why, 200), upAt: fs.serverTimestamp(), upBy: uid, upByName: me }); n++; }catch(e){ if(denied(e) && !n && !bad) throw e; bad++; } }
    toast(`${n ? `${n}명을 다시 열었어요` : '마감 표시를 풀었어요'}${bad ? ` · 열지 못한 학생 ${bad}명 (다시 눌러 주세요)` : n ? ' — 고칠 칸은 학생 화면에서 «다시 열기»' : ''}`, bad ? 'err' : '');
  }catch(e){ toast('다시 열지 못했어요 — ' + errKo(e), 'err'); }
  finally{ BUSY = false; window.hideLoading && window.hideLoading(); W.reload(); G.redraw(); }
}
export async function onClick(e){
  const t = e.target.closest('[data-rcclose],[data-rcopen],[data-rcone],[data-rcre],[data-rcgo],[data-rcsync]'); if(!t || t.disabled) return false;
  const d = t.dataset; const { ask, esc } = X; const st = W.ensure(); if(!st.ready || BUSY) return true;
  if(W.dirty()){ X.toast('저장하지 않은 글이 있어요 — 학생 화면에서 먼저 저장해 주세요', 'err'); return true; }      // 쓰던 글을 모르고 버리거나, 저장 전 글 없이 마감하지 않게
  if(d.rcgo){ G.go(d.rcgo); return true; }
  const g = Number(d.rcclose || d.rcopen || d.rcsync || d.g); if(!GRADES.includes(g)) return true;
  const ids = gradeIds(G.hs(), st.books, g); const nameOf = id => (st.books.get(id) || {}).name || '';
  if(d.rcclose){ const c = checkGrade(ids, st.books, st.prog); if(!c.can) return true; const left = c.n - c.closed;
    if(!(await ask(`${g}학년 마감`, `<b>${G.year()}학년도 ${g}학년</b> ${left}명을 마감해요.<br>· 마감하면 글 · 단계를 고칠 수 없어요<br>· 지금 글을 한 벌 굳혀 둬요<br>· 다시 열기는 수퍼관리자만 할 수 있어요 (까닭 필수)`, '마감'))) return true;
    closeMany(g, ids); return true; }
  if(d.rcone){ if(!(await ask('이 학생만 마감', `<b>${esc(nameOf(d.rcone))}</b> 학생을 먼저 마감해요 (전학 · 자퇴 등).<br>· 마감하면 글 · 단계를 고칠 수 없어요<br>· 다시 열기는 수퍼관리자만 할 수 있어요`, '마감'))) return true;
    closeMany(g, [d.rcone]); return true; }
  if(d.rcsync){ const full = ids.length > 0 && ids.every(id => (st.books.get(id) || {}).closed); if(!full) return true; const uid = X.CU().uid, me = str(X.CU().name, 40);
    if(await G.save(cur => { const c = Object.assign({}, cur.close); const o = closeOf(cur, g); if(o.closed) return null; c[gkey(g)] = { closed: true, ver: o.ver + 1, at: Date.now(), by: uid, byName: me, why: '', n: ids.length }; return { close: c }; }, `마감 — ${g}학년 ${ids.length}명`, 'close', true)) X.toast('마감 표시를 맞췄어요 ✓'); return true; }
  if(d.rcopen || d.rcre){ if(!X.isSuper()) return true; const one = d.rcre || ''; const label = one ? `${g}학년 ${nameOf(one)}` : `${g}학년`;
    const why = await G.prompt('다시 열기', `<b>${esc(label)}</b>의 마감을 풀어요 · 앞 판은 그대로 남아요 · 까닭`, '', '다시 열기', '까닭을 적어 주세요'); if(why == null) return true;
    reopen(g, one ? [one] : ids, why, label); return true; }
  return true;
}
export const CSS = `
.rk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px;align-items:stretch}
.rk-g{display:flex;flex-direction:column;gap:10px;margin:0;min-width:0}.rk-g .rb-h{margin-bottom:0}
.rk-top{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center}.rk-ring{width:72px;height:72px;display:block;flex:none}
.rk-nums{flex:1 1 186px;min-width:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.rk-nums .rb-tile{min-height:56px;padding:8px 10px;min-width:0}.rk-nums .rb-tile small{white-space:nowrap}
.rk-chk{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.rk-chk li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:6px;align-items:center;min-height:34px;padding:0 10px;border:1px solid var(--ivd);border-radius:10px;font-size:13px;font-weight:700;color:var(--tx)}
.rk-chk li b{font-variant-numeric:tabular-nums}.rk-chk li.ok .rb-ic{color:var(--gm)}.rk-chk li.no .rb-ic{color:var(--red)}.rk-chk li.no{background:var(--redp)}
.rk-note{display:flex;gap:6px;align-items:flex-start;font-size:12px;font-weight:700;color:var(--goldd);background:var(--goldp);border-radius:10px;padding:8px 10px}
.rk-t{min-width:560px}.rk-t th:nth-child(1){width:44px}.rk-t td:last-child{white-space:nowrap}
.rk-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:auto;min-height:38px}.rk-act .btn{flex:1 1 120px;justify-content:center}
@media (max-width:1100px){.rk-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.rk-grid{grid-template-columns:1fr}.rk-act .btn{height:40px}}
`;
