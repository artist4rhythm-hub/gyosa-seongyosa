/* ═══════════════════════════════════════════════════════════
   ✍️ rec-bookw.js — 생활기록부(고등부) 2단계: 나학평에서 가져오기 · 학생별 작성 · 단계 넘기기 · 기록 (v285)
   v286 화면 정리(«더 보기» 서랍 · 패드 배치) · 진행 현황(학생마다 단계 막대 · 빈 칸 · 내 차례)
   v289 사진 — 학생 화면의 «사진» 항목에서 올리기 · 바꾸기 · 지우기 (3:4로 잘라 600×800 JPG · books/{학생}/photo/main)
   v287 마감(rec-bookc.js)과 연결 — 마감된 학생 표시 · 마감된 학년은 가져오기 잠금 · 학생이 없는 반 상자는 숨김
   · 자료: recBookConfig/{학년도}/books/{학생}            — 학생 한 명 × 한 학년도 (이름 · 반 · 가져온 때 · 쓰는 선생님들)
           recBookConfig/{학년도}/books/{학생}/secs/{칸}  — 칸 하나 (글 · 나학평 원본 · 단계 · 쓰는 선생님 · 저장 번호)
           recBookConfig/{학년도}/books/{학생}/hist/{자동} — 저장할 때마다 앞 글 · 뒤 글 (더하기만)
           recBookPeople/{학년도}                         — 이 학년도에 맡은 일이 있는 분들 (메뉴 · 화면을 여는 기준)
   · 가져오기: 그해 나학평 학기들의 칸을 «출력에 나가는 모습»(nhp-core blockFor)으로 읽어 글로 옮긴다 — 나학평은 읽기만
     ─ 세부능력 및 특기사항은 과목마다 칸 하나 (그 과목 선생님이 쓰는 분) · 그 밖은 담임부터
     ─ 다시 가져오기: 손대지 않은 칸(글 = 나학평 원본 · 처음 단계)만 새로 · 손으로 고친 칸은 그대로 두고 원본만 새로
   · 단계: 과목 선생님(write) → 담임(home) → 검토(review) → 최종(final) → 완료(done)
     ─ 넘기기 = 지금 단계 담당 · 되돌려 보내기 = 검토 · 최종 담당 (까닭)
   · 저장: 칸마다 저장 번호(rev) — 내가 읽은 번호와 다르면 저장하지 않고 새로 불러온다 · 앞 글은 기록(hist)에 남는다
   · 계산(tableText · blockText · attLine · pullStudent · mergeSec · roleOf · canWrite · nextStage)은 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
export const STAGES = ['write', 'home', 'review', 'final', 'done'];
export const STAGE_KO = { write: '과목 선생님', home: '담임', review: '검토', final: '최종', done: '완료' };
export const STAGE_CH = { write: 'gy', home: 'bl', review: 'gold', final: 'gr', done: 'gr' };
export const TEXT_MAX = 6000;
export const NO_DOC = { grade: '«성적 증명»에 굳혀 둔 과목 · 점수가 출력할 때 표로 들어가요', photo: '' };
export const PHOTO_MAX = 300000, PHOTO_W = 600, PHOTO_H = 800;      // 사진 — 3:4 · 600×800 · 자료 글 30만 자 안쪽
/* 원본 크기 → 가운데를 3:4로 자를 자리 { sx, sy, sw, sh } */
export function cropBox(w, h){ w = Number(w) || 0; h = Number(h) || 0; if(w <= 0 || h <= 0) return null; const r = PHOTO_W / PHOTO_H; let sw = w, sh = Math.round(w / r); if(sh > h){ sh = h; sw = Math.round(h * r); } return { sx: Math.round((w - sw) / 2), sy: Math.round((h - sh) * 0.35), sw, sh }; }      // 세로로 남으면 위쪽을 조금 더 살림 (얼굴이 위에 있음)      // 글 칸이 없는 항목
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
const clean = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
export const nextStage = st => STAGES[Math.min(STAGES.length - 1, Math.max(0, STAGES.indexOf(st)) + 1)];
export const subId = (C, name) => 'subj_' + C.normKey(name).replace(/[\/.#$\[\]\s]+/g, '_').slice(0, 60);

/* 출력 표 → 글 (머리 줄은 빼고 · 줄마다 칸을 « · »로) */
export function tableText(t, onlyTx){
  return ((t && t.rows) || []).filter(r => !r.hd).map(r => (r.cells || []).filter(c => onlyTx ? c.kd === 'tx' : (c.kd === 'tx' || c.kd === 'dt' || c.kd === 'num')).map(c => clean(c.x)).filter(Boolean).join(' · ')).filter(Boolean).join('\n');
}
export function blockText(b, cls){
  if(!b) return '';
  const T = (b.tables || []).filter(t => !cls || t.cls === cls).map(t => tableText(t, cls === 'narr')).filter(Boolean);
  const N = cls ? [] : (b.notes || []).map(n => clean(n.p)).filter(Boolean);
  return T.concat(N).join('\n');
}
/* 출결 한 줄 — 나학평 출결 칸의 그 학생 줄 */
export function attLine(C, row, meta){
  const a = (row && row.a) || {}; const m = meta || {};
  const days = a.days != null ? Number(a.days) : Number(m.days || 0); const s3 = x => (Array.isArray(x) ? x : []).reduce((p, v) => p + (Number(v) || 0), 0);
  const present = a.present != null ? Number(a.present) : Math.max(0, days - s3(a.ab));
  const parts = C.ATT_GROUPS.map(g => { const v = [0, 1, 2].map(i => Number((a[g.k] || [])[i]) || 0); return `${g.ko} ${v[0] + v[1] + v[2]}${v[0] + v[1] + v[2] ? ` (${g.subs.map((s, i) => `${s} ${v[i]}`).join(' · ')})` : ''}`; });
  return days || parts.some(p => /[1-9]/.test(p)) ? `출석 ${present}일 / 총 ${days}일 · ${parts.join(' · ')}` : '';
}
/* 학생 한 명의 그해 칸들 — terms: [{ term, subs, entries, lists }] (학기 순) → [{ id, k, sub, text, writers }]
   세부능력 및 특기사항은 과목마다 · 그 밖은 항목마다 하나 (학기가 여럿이면 «[1학기]» 머리로 이어 붙임) */
export function pullStudent(C, stu, terms, staffName, errs){
  const acc = new Map(); const order = [];
  const put = (id, k, sub, label, text, writers) => { text = clean(text); if(!acc.has(id)){ acc.set(id, { id, k, sub: sub || '', parts: [], writers: [] }); order.push(id); } const o = acc.get(id);
    if(text) o.parts.push({ label, text }); (writers || []).forEach(u => { if(u && !o.writers.includes(u)) o.writers.push(u); }); };
  (terms || []).forEach(T => {
    const term = T.term; const label = term.term ? `${term.term}학기` : (term.name || '');
    const inS = (term.sections || []).filter(s => (s.students || []).includes(stu.id));
    const sec = inS.find(s => s.gradeNo >= 10 && s.gradeNo <= 12) || inS[0] || null;      // 고등부 반을 먼저 (같은 학생이 두 반에 적혀 있어도 다른 반 과목이 섞이지 않게)
    const mine = (T.subs || []).filter(s => s && !s.removed && (s.grp ? (s.studentIds || []).includes(stu.id) : (!!sec && s.secId === sec.id && (!(s.studentIds || []).length || s.studentIds.includes(stu.id)))))
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    mine.forEach(s => {
      const entry = (T.entries || {})[s.id] || null; const row = ((entry && entry.rows) || {})[stu.id] || {};
      if(row.off) return;
      let b = null; try{ b = C.blockFor(s, { stu, sec, entry, lists: T.lists || {}, staffName: staffName || (u => u), term }); }catch(e){ if(errs) errs.push(s.id); return; }      // 읽다 오류가 난 칸은 건너뜀 (빈 글로 덮어쓰지 않게) — 몇 칸인지 알려 줌
      if(s.kind === 'subj'){ const st = C.studentTeachers ? (C.studentTeachers(s, stu.id) || null) : null; put(subId(C, s.name), 'seteuk', s.name, label, blockText(b, 'narr'), st || s.teacherUids || []); return; }
      if(s.kind === 'hr') return put('opinion', 'opinion', '', label, blockText(b, 'narr'));
      if(s.kind === 'att') return put('att', 'att', '', label, attLine(C, row, entry && entry.meta));
      if(s.kind === 'book') return put('read', 'read', '', label, b ? ((s.setup || {}).books || []).filter(x => x && String(x.t || '').trim() && !(row.no || {})[x.id]).map(x => clean(x.t) + (x.p ? ` (${clean(x.p)})` : '')).join('\n') : '');
      if(s.kind === 'serve') return put('cre_serve', 'cre_serve', '', label, blockText(b));
      if(s.kind === 'act'){ const rows = b ? ((b.tables[0] || {}).rows || []).filter(r => !r.hd) : [];
        const line = r => (r.cells || []).map(c => clean(c.x)).filter(Boolean).join(' · ');
        put('cre_auto', 'cre_auto', '', label, rows.filter(r => !/:c:/.test(r.id)).map(line).join('\n'));
        put('cre_club', 'cre_club', '', label, rows.filter(r => /:c:/.test(r.id)).map(line).join('\n')); return; }
      if(s.kind === 'vision' || s.kind === 'camp') return put('cre_career', 'cre_career', '', `${label} · ${s.kind === 'vision' ? '비전트립' : '캠프'}`, blockText(b));
    });
  });
  const multi = (terms || []).length > 1;
  return order.map(id => { const o = acc.get(id); const text = o.parts.map(p => (multi || /·/.test(p.label)) && p.label ? `[${p.label}]\n${p.text}` : p.text).join('\n\n');
    return { id: o.id, k: o.k, sub: o.sub, text: text.slice(0, TEXT_MAX), writers: o.writers.slice(0, 10) }; });
}
/* 가져온 칸과 저장된 칸을 맞춤 → 'new'(새로 만듦) · 'fresh'(손대지 않아 새로 바꿈) · 'keep'(손으로 고쳐 그대로 · 원본만 새로) · 'same'(달라진 것 없음) */
export function mergeSec(old, pulled){
  const first = pulled.k === 'seteuk' && pulled.writers.length ? 'write' : 'home';
  if(!old) return { how: 'new', doc: { k: pulled.k, sub: pulled.sub, text: pulled.text, pulled: pulled.text, src: pulled.text ? 'nhp' : 'hand', stage: first, writers: pulled.writers, na: false, rev: 1, irev: 1 } };
  const sameW = JSON.stringify((old.writers || []).slice().sort()) === JSON.stringify(pulled.writers.slice().sort());
  if((old.pulled || '') === pulled.text && sameW) return { how: 'same' };
  // 손대지 않은 칸 = 마지막으로 가져온 뒤 아무도 저장 · 넘기기를 하지 않은 칸 (저장 번호 = 가져올 때 번호 · 사람이 손대면 번호만 오름) — 단계는 건드리지 않는다
  const untouched = (old.rev || 0) === (old.irev || 1) && (old.text || '') === (old.pulled || '') && !old.na;
  if(untouched) return { how: 'fresh', doc: { text: pulled.text, pulled: pulled.text, src: pulled.text ? 'nhp' : 'hand', writers: pulled.writers, rev: (old.rev || 0) + 1, irev: (old.rev || 0) + 1 } };
  return { how: 'keep', doc: { pulled: pulled.text, writers: pulled.writers, rev: (old.rev || 0) + 1 } };
}
/* 이 학년도에서 내가 맡은 일 */
export function roleOf(conf, uid, isSuper){
  const R = (conf && conf.roles) || {}; const hs = new Set(Object.keys(R.homeroom || {}).filter(k => R.homeroom[k] === uid));
  return { sup: !!isSuper, fin: !!isSuper || (!!uid && R.final === uid), rev: (R.reviewers || []).includes(uid), homeSecs: hs, wide: !!isSuper || R.final === uid || (R.reviewers || []).includes(uid) };
}
/* 이 칸을 지금 내가 고칠 수 있는가 · 넘길 수 있는가 · 되돌려 보낼 수 있는가 */
export function canWrite(sec, book, role, uid){
  if(!sec || (book && book.closed)) return { edit: false, turn: false, pass: false, back: false };
  const st = sec.stage || 'home';
  const mine = (st === 'write' && (sec.writers || []).includes(uid)) || (st === 'home' && role.homeSecs.has(book.secId)) || (st === 'review' && role.rev) || (st === 'final' && role.fin);
  const edit = st !== 'done' && (role.fin || mine);
  return { edit, turn: mine && st !== 'done', pass: st !== 'done' && (role.fin || mine), back: st !== 'write' && st !== 'done' && (role.fin || (role.rev && (st === 'review' || st === 'final'))) && !(st === 'home' && !(sec.writers || []).length) };
}
/* 학생 한 명의 진행 — 칸 목록에서 단계별 수 · 빈 칸 · 내 차례 (v286 진행 현황) */
export function progOf(secs, book, role, uid, conf){
  const by = { write: 0, home: 0, review: 0, final: 0, done: 0 }; let n = 0, empty = 0, mine = 0;
  const ok = conf ? new Set(conf.sections.filter(s => !conf.trash[s.k]).map(s => s.k)) : null;      // 휴지통에 든 항목 · 지금 구성에 없는 항목은 세지 않음 (학생 화면과 같은 기준)
  (secs || []).forEach(x => { if(!x || (ok && !ok.has(x.k))) return; if(!(x.stage in by)) x = Object.assign({}, x, { stage: 'home' }); n++; by[x.stage]++; if(!x.na && !String(x.text || '').trim()) empty++; if(canWrite(x, book, role, uid).turn) mine++; });
  return { n, by, empty, mine, done: by.done };
}
export const prevStage = sec => { const i = STAGES.indexOf(sec.stage || 'home'); const p = STAGES[Math.max(0, i - 1)]; return p === 'write' && !(sec.writers || []).length ? 'home' : p; };
export const peopleOf = (conf, writers) => [...new Set([conf.roles.final].concat(conf.roles.reviewers, Object.values(conf.roles.homeroom), writers || []).filter(Boolean))].slice(0, 300);

/* ═══ 화면 ═══ */
let X = null, G = null;      // X = record.html 이 준 것 · G = rec-book.js 가 준 것 { year(), conf(), hs(), redraw(), ic, fmt }
let OTHER = null, TOOLS = false, PROG = new Map(), PLOAD = 0; let PCONF = -1;
let BOOKS = null, BY = 0, CUR = null, SECS = null, SEL = '', HIST = null, BUSY = false, DIRTY = false, DRAFT = { text: '', na: false }, SHOWP = false;
let PHOTO = undefined;      // 지금 연 학생의 사진 — undefined 불러오는 중 · null 없음(또는 볼 수 없음) · { data, upAt, upByName }
export function init(x, g){ X = x; G = g; }
export function reset(){ PROG = new Map(); PLOAD++; BOOKS = null; CUR = null; SECS = null; SEL = ''; HIST = null; DIRTY = false; SHOWP = false; }
export const dirty = () => DIRTY;
export const busy = () => BUSY;      // 가져오기 · 저장 · 사진 올리기가 도는 동안 학년도 · 작은 탭을 바꾸지 못하게
/* v287 마감 화면(rec-bookc.js)이 쓰는 것 — 학생 목록 · 진행 숫자를 같이 씀 */
export function ensure(){ if(BOOKS == null || BY !== G.year()){ loadBooks(); return { ready: false }; }
  if(!BOOKS.denied && PCONF !== (G.conf() || {}).rev){ PCONF = (G.conf() || {}).rev; PROG = new Map(); loadProg(); }
  return { ready: true, denied: !!BOOKS.denied, books: BOOKS, prog: PROG }; }
export function reload(){ BOOKS = null; PROG = new Map(); PLOAD++; }
export const booksRef = () => booksCol();
export const open = sid => openBook(sid);
/* 맡은 분 명단을 새로 — 담당자를 바꾼 뒤 (쓰는 선생님 목록은 그대로 두고 담당자만 다시 합침) */
export async function syncPeople(conf){
  const { fs, db, CU } = X; const y = conf.year;
  try{ const pref = fs.doc(db, 'recBookPeople', String(y)); const ps = await fs.getDoc(pref); const wr = ps.exists() ? (ps.data().writers || []) : [];
    await fs.setDoc(pref, { year: Number(y), writers: wr, uids: peopleOf(conf, wr), upAt: fs.serverTimestamp(), upBy: CU().uid }); }catch(e){}
}
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
const errKo = e => denied(e) ? '권한이 없어요 (🔐 보안 규칙 v74를 게시했는지 확인해 주세요 — 마감된 학생이면 수퍼관리자가 다시 열어야 해요)' : ((e && e.message) || String(e));
const role = () => roleOf(G.conf(), X.CU().uid, X.isSuper());
const booksCol = () => X.fs.collection(X.db, 'recBookConfig', String(G.year()), 'books');
const nameOf = u => { const s = X.STAFF().get(u); return s ? s.name : ''; };
const msOf = t => { try{ return t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : (+t || 0); }catch(e){ return 0; } };

let LOADING = 0;
export async function loadBooks(){
  const { fs, CU } = X; const y = G.year(); if(LOADING === y) return; LOADING = y; const r = role(); const m = new Map();
  try{
    const add = q => q.forEach(d => m.set(d.id, Object.assign({ id: d.id }, d.data())));
    if(r.wide) add(await fs.getDocs(booksCol()));
    else { for(const s of r.homeSecs) add(await fs.getDocs(fs.query(booksCol(), fs.where('secId', '==', s))));
      add(await fs.getDocs(fs.query(booksCol(), fs.where('writerUids', 'array-contains', CU().uid)))); }
    LOADING = 0; if(y !== G.year()) return; BOOKS = m; BY = y; PCONF = (G.conf() || {}).rev; loadProg();
  }catch(e){ LOADING = 0; if(y !== G.year()) return; BOOKS = new Map(); BY = y; if(!denied(e)) X.toast('학생 자료를 불러오지 못했어요 — ' + errKo(e), 'err'); else BOOKS.denied = true; }
  G.redraw();
}
/* 진행 현황 — 보이는 학생들의 칸을 읽어 단계별 수를 셈 (읽기만 · 학생마다 한 번) */
async function loadProg(){
  const { fs, CU } = X; const y = G.year(); const r = role(); const uid = CU().uid; const L = [...(BOOKS || new Map()).values()]; const tok = ++PLOAD; let i = 0;
  const one = async () => { while(i < L.length){ const b = L[i++]; if(tok !== PLOAD || y !== G.year()) return;
    try{ const col = fs.collection(fs.doc(booksCol(), b.id), 'secs'); const q = await fs.getDocs((r.wide || r.homeSecs.has(b.secId)) ? col : fs.query(col, fs.where('writers', 'array-contains', uid)));
      const S = []; q.forEach(d => S.push(d.data())); if(tok !== PLOAD || y !== G.year()) return; PROG.set(b.id, progOf(S, b, r, uid, G.conf())); }catch(e){ if(tok === PLOAD && y === G.year()) PROG.set(b.id, { err: 1, n: 0, by: {}, empty: 0, mine: 0, done: 0 }); } } };
  await Promise.all([one(), one(), one(), one()]);
  if(tok === PLOAD && y === G.year() && !CUR) G.redraw();
}
const BARC = { write: '#B8C2BD', home: '#8FB1E3', review: '#D9B45A', final: '#7CC4A4', done: '#00704A' };
function barHTML(p){
  if(!p) return '<span class="rb-ch gy">세는 중</span>';
  if(p.err) return '<span class="rb-ch red">못 읽음</span>';
  const t = Math.max(1, p.n); const lab = STAGES.filter(k => p.by[k]).map(k => `${STAGE_KO[k]} ${p.by[k]}`).join(' · ');
  return `<div class="rw-bar" role="img" aria-label="${lab || '칸 없음'}" title="${lab}">${STAGES.map(k => p.by[k] ? `<i style="width:${p.by[k] / t * 100}%;background:${BARC[k]}"></i>` : '').join('')}</div><small class="rw-bn"${role().wide || !CUR ? '' : ''}>완료 ${p.done} / ${p.n}</small>`;
}
export function html(hs){
  const { esc } = X; const { ic } = G; const r = role();
  if(CUR) return editorHTML();
  if(BOOKS == null || BY !== G.year()){ loadBooks(); return `<div class="rb-card"><div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div>`; }
  if(!BOOKS.denied && PCONF !== (G.conf() || {}).rev){ PCONF = (G.conf() || {}).rev; PROG = new Map(); loadProg(); }      // 항목 구성이 바뀌면(빼기 · 되살리기) 다시 셈
  if(BOOKS.denied) return `<div class="rb-card"><div class="rb-empty">${ic('lock')}<b>🔐 보안 규칙 v73을 게시하면 열려요</b>학생별 작성 자료를 아직 읽을 수 없어요<button class="btn" data-rwreload>다시 불러오기</button></div></div>`;
  const stu = new Map((X.STUS() || []).map(s => [s.id, s]));
  const secs = r.wide ? hs.secs : hs.secs.filter(s => r.homeSecs.has(s.id));
  const shown = new Set(); let h = '';
  const all = [...BOOKS.values()]; const nGot = all.length, nTot = hs.secs.reduce((a, s) => a + s.students.length, 0);
  if(r.wide) h += `<div class="rb-tiles"><div class="rb-tile"><small>고등부 학생</small><b>${nTot}</b></div><div class="rb-tile"><small>가져온 학생</small><b>${nGot}</b><div class="rb-meter" role="img" aria-label="가져온 학생 ${nGot} / ${nTot}"><i style="width:${nTot ? Math.min(100, nGot / nTot * 100) : 0}%"></i></div></div><div class="rb-tile"><small>모두 완료한 학생</small><b>${all.every(b => PROG.has(b.id)) ? all.filter(b => { const p = PROG.get(b.id); return p && p.n && p.done === p.n; }).length : '…'}</b></div><div class="rb-tile"><small>빈 칸</small><b class="gold">${all.every(b => PROG.has(b.id)) ? all.reduce((a, b) => a + ((PROG.get(b.id) || {}).empty || 0), 0) : '…'}</b></div></div>`;
  const row = (id, i, secName) => { const b = BOOKS.get(id); shown.add(id); return `<tr><td>${i + 1}</td><td><b>${esc((stu.get(id) || {}).name || (b && b.name) || '(명단에 없는 학생)')}</b>${secName ? ` <small style="color:var(--ts)">${esc(secName)}</small>` : ''}</td><td>${b ? barHTML(PROG.get(id)) : '<span class="rb-ch gy">가져오기 전</span>'}</td><td>${b && b.closed ? `<span class="rb-ch gr auto">마감됨${b.ver ? ` · ${Number(b.ver)}판` : ''}</span>` : ''}${b && !b.closed && PROG.get(id) ? `${PROG.get(id).empty ? `<span class="rb-ch red auto">빈 칸 ${PROG.get(id).empty}</span>` : ''}${PROG.get(id).mine ? ` <span class="rb-ch gold auto">내 차례 ${PROG.get(id).mine}</span>` : ''}` : ''}</td><td style="text-align:right">${b ? `<button class="btn sm" data-rwopen="${esc(id)}">열기</button>` : ''}</td></tr>`; };
  const table = rows => `<div class="rb-tw"><table class="rb-t"><thead><tr><th style="width:44px">번호</th><th>이름</th><th style="width:220px">진행</th><th style="width:170px">할 일</th><th style="width:90px"></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  if(all.length) h += `<div class="rw-legend" aria-hidden="true">${STAGES.map(k => `<span><i style="background:${BARC[k]}"></i>${STAGE_KO[k]}</span>`).join('')}</div>`;
  const gClosed = s => !!((((G.conf() || {}).close || {})['g' + s.gradeNo] || {}).closed);
  h += secs.filter(s => s.students.length || !secs.some(o => o.students.length)).map(s => `<div class="rb-card"><div class="rb-h">${ic('school')} ${esc(s.name)} <small>${esc(s.grade)} · ${s.students.length}명</small><span class="sp"></span>${gClosed(s) ? '<span class="rb-ch gr auto">마감된 학년</span>' : r.fin ? `<button class="btn sm ${s.students.every(id => BOOKS.has(id)) ? '' : 'g'}" data-rwpull="${esc(s.id)}" ${BUSY || !s.students.length ? 'disabled' : ''}>${ic('download')} ${s.students.every(id => BOOKS.has(id)) ? '다시 가져오기' : '나학평에서 가져오기'}</button>` : ''}</div>
    ${s.students.length ? table(s.students.map((id, i) => row(id, i)).join('')) : `<div class="rb-empty">${ic('person_off')}학생이 없어요</div>`}</div>`).join('');
  const rest = all.filter(b => !shown.has(b.id)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
  if(rest.length) h += `<div class="rb-card"><div class="rb-h">${ic('edit_note')} ${r.wide ? '반 명단에 없는 학생' : '내가 쓰는 칸이 있는 학생'} <small>${rest.length}명${r.wide ? '' : ' · 막대는 내 칸만 셈'}</small></div>${table(rest.map((b, i) => row(b.id, i, b.secName)).join(''))}</div>`;
  if(!h) h = `<div class="rb-card"><div class="rb-empty">${ic('inbox')}${hs.term ? '아직 내가 맡은 학생이 없어요 — 최종 담당이 «나학평에서 가져오기»를 하면 나와요' : '이 학년도의 나학평 학기가 없어요'}</div></div>`;
  return h;
}
/* 다시 가져올 때 마감 · 다시 열기 흔적(판 번호 · 누가 · 언제)은 그대로 둔다 */
export const CLOSE_KEYS = ['ver', 'closeAt', 'closeBy', 'closeByName', 'openAt', 'openBy', 'openByName', 'openWhy'];
export function keepClose(old){ const o = {}; if(old) CLOSE_KEYS.forEach(k => { if(old[k] != null) o[k] = old[k]; }); return o; }
/* ── 가져오기 (최종 담당 · 수퍼관리자) — 반 하나 ── */
async function pull(secId){
  const { fs, db, toast, ask, CU, C, esc } = X; if(BUSY) return; const y = G.year(); const hs = G.hs(); const sec = hs.secs.find(s => s.id === secId); if(!sec) return;
  const terms = (X.TERMS() || []).filter(t => Number(t.year) === Number(y)).sort((a, b) => (a.term || 0) - (b.term || 0));
  if((((G.conf() || {}).close || {})['g' + sec.gradeNo] || {}).closed){ toast('마감된 학년이에요 — 다시 연 뒤에 가져올 수 있어요', 'err'); return; }
  if(!(await ask('나학평에서 가져오기', `<b>${esc(sec.name)}</b> ${sec.students.length}명 · ${terms.length}개 학기<br>· 나학평은 읽기만 해요<br>· 이미 가져온 학생: 손대지 않은 칸만 새로 바꾸고, 손으로 고친 칸은 그대로 둬요`, '가져오기'))) return;
  BUSY = true; G.redraw(); window.showLoading && window.showLoading('나학평에서 가져오는 중…');
  const cnt = { stu: 0, n: 0, fresh: 0, keep: 0, wip: 0, bad: 0, closed: 0 }; const allW = new Set(); const errs = []; let got = false;
  try{
    const TD = [];
    for(const term of terms){ const subs = []; const q = await fs.getDocs(fs.query(fs.collection(db, 'nhpSubjects'), fs.where('termId', '==', term.id))); q.forEach(d => subs.push(Object.assign({ id: d.id }, d.data())));
      const ids = new Set(sec.students); const tin = (term.sections || []).filter(s => (s.students || []).some(id => ids.has(id))); const thi = tin.filter(s => s.gradeNo >= 10 && s.gradeNo <= 12); const tsec = (thi.length ? thi : tin).map(s => s.id);      // 고등부 반의 칸만 읽음
      const use = subs.filter(s => !s.removed && (s.grp ? (s.studentIds || []).some(id => ids.has(id)) : tsec.includes(s.secId)));
      const entries = {}; for(const s of use){ const e = await fs.getDoc(fs.doc(db, 'nhpEntries', s.id)); if(e.exists()) entries[s.id] = e.data(); }
      let lists = {}; const l = await fs.getDoc(fs.doc(db, 'nhpLists', term.id)); if(l.exists()) lists = l.data();      // 못 읽으면 멈춘다 (목록 없이 가져와 빈 글이 되지 않게)
      cnt.wip += use.filter(s => s.state !== 'done').length; TD.push({ term, subs: use, entries, lists }); }
    const stuMap = new Map((X.STUS() || []).map(s => [s.id, s])); let i = 0;
    for(const sid of sec.students){ i++; window.setLoadStep && window.setLoadStep(`가져오는 중… ${i}/${sec.students.length}`, Math.round(i / sec.students.length * 100));
      const name = (stuMap.get(sid) || {}).name || ''; const P = pullStudent(C, { id: sid, name }, TD, nameOf, errs);
      const bref = fs.doc(booksCol(), sid); const old = new Map(); (await fs.getDocs(fs.collection(bref, 'secs'))).forEach(d => old.set(d.id, d.data()));
      const bsn = await fs.getDoc(bref); if(bsn.exists() && bsn.data().closed){ cnt.closed++; continue; }
      const bt = fs.writeBatch(db); const W = new Set(); const c1 = { n: 0, fresh: 0, keep: 0 };
      const hset = (id, rev, from, to, stage) => bt.set(fs.doc(fs.collection(bref, 'hist'), `${id}__${rev}`), { k: id, secId, act: '가져오기', from: str(from, TEXT_MAX), to: str(to, TEXT_MAX), stage, why: '', by: CU().uid, byName: str(CU().name, 40), at: fs.serverTimestamp(), rev });
      // 항목마다 칸 하나는 늘 있게 (가져올 것이 없어도 담임이 쓸 수 있게) — 글 칸이 없는 항목(성적 · 사진)은 빼고
      const have = new Set(P.map(p => p.id)); G.conf().sections.forEach(s => { if(!(s.k in NO_DOC) && s.k !== 'seteuk' && !have.has(s.k)) P.push({ id: s.k, k: s.k, sub: '', text: '', writers: [] }); });
      const stamp = { upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40) };
      P.forEach(p => { p.writers.forEach(u => W.add(u)); const m = mergeSec(old.get(p.id), p); const ref = fs.doc(fs.collection(bref, 'secs'), p.id);
        const o = old.get(p.id);
        if(m.how === 'new'){ bt.set(ref, Object.assign({ year: Number(y), sid, secId }, m.doc, stamp)); c1.n++; }
        else if(m.how === 'fresh'){ bt.update(ref, Object.assign({}, m.doc, stamp)); hset(p.id, m.doc.rev, o.text || '', m.doc.text, o.stage); c1.fresh++; }
        else if(m.how === 'keep'){ bt.update(ref, Object.assign({}, m.doc, stamp)); hset(p.id, m.doc.rev, o.text || '', o.text || '', o.stage); c1.keep++; } });
      W.forEach(u => allW.add(u));
      bt.set(bref, Object.assign({ year: Number(y), sid, name: str(name, 60), secId, secName: str(sec.name, 60), gradeNo: sec.gradeNo, writerUids: [...W].slice(0, 60), closed: !!(bsn.exists() && bsn.data().closed), pulledAt: fs.serverTimestamp(), pulledBy: CU().uid }, keepClose(bsn.exists() ? bsn.data() : null), stamp));
      try{ await bt.commit(); cnt.stu++; cnt.n += c1.n; cnt.fresh += c1.fresh; cnt.keep += c1.keep; got = true; }catch(e){ if(denied(e) && !cnt.stu && !cnt.bad && i === 1) throw e; cnt.bad++; W.forEach(u => allW.add(u)); } }      // 한 학생이 안 되어도(그 사이 다른 분이 저장 등) 다음 학생은 계속
    toast(`${sec.name} ${cnt.stu}명을 가져왔어요 ✓ — 새 칸 ${cnt.n} · 새로 바꿈 ${cnt.fresh} · 손댄 칸 ${cnt.keep}은 그대로${cnt.wip ? ` · 승인 전 나학평 칸 ${cnt.wip}` : ''}${cnt.bad ? ` · 못 가져온 학생 ${cnt.bad}명(다시 눌러 주세요)` : ''}${cnt.closed ? ` · 마감된 학생 ${cnt.closed}명은 건너뜀` : ''}${errs.length ? ` · 읽지 못한 나학평 칸 ${new Set(errs).size}` : ''}`, cnt.bad || errs.length ? 'err' : '');
  }catch(e){ toast('가져오지 못했어요 — ' + errKo(e), 'err'); }
  finally{
    // 이 학년도에 맡은 일이 있는 분들 — 메뉴 · 화면을 여는 기준 (중간에 멈춰도 이미 가져온 학생의 선생님은 들어가게)
    if(got || allW.size){ try{ const pref = fs.doc(db, 'recBookPeople', String(y)); const ps = await fs.getDoc(pref); const prevW = ps.exists() ? (ps.data().writers || []) : []; const wr = [...new Set(prevW.concat([...allW]))].slice(0, 250);
      await fs.setDoc(pref, { year: Number(y), writers: wr, uids: peopleOf(G.conf(), wr), upAt: fs.serverTimestamp(), upBy: CU().uid }); }catch(e){ toast('맡은 분 명단을 고치지 못했어요 — 과목 선생님 메뉴가 늦게 보일 수 있어요', 'err'); } }
    BUSY = false; window.hideLoading && window.hideLoading(); BOOKS = null; G.redraw(); }
}
/* ── 학생 한 명 ── */
async function openBook(sid){
  const { fs, CU, toast } = X; const b = BOOKS && BOOKS.get(sid); if(!b) return; const r = role();
  CUR = b; SECS = null; SEL = ''; HIST = null; DIRTY = false; SHOWP = false; PHOTO = undefined; G.redraw();
  try{ const col = fs.collection(fs.doc(booksCol(), sid), 'secs'); const m = new Map();
    const wideHere = r.wide || r.homeSecs.has(b.secId);
    const q = await fs.getDocs(wideHere ? col : fs.query(col, fs.where('writers', 'array-contains', CU().uid))); q.forEach(d => m.set(d.id, Object.assign({ id: d.id }, d.data())));
    if(CUR !== b) return; SECS = m; if(wideHere) loadPhoto(b); else PHOTO = null; const L = listOf(); pick(L.find(x => x.mine) ? L.find(x => x.mine).id : (L[0] || {}).id || '');
  }catch(e){ if(CUR !== b) return; SECS = new Map(); toast('불러오지 못했어요 — ' + errKo(e), 'err'); }
  G.redraw();
}
/* ── 사진 (그 반 담임 · 최종 담당 · 수퍼관리자가 올림 · 마감된 학생은 잠김) ── */
const photoRef = b => X.fs.doc(X.fs.collection(X.fs.doc(booksCol(), b.id), 'photo'), 'main');
async function loadPhoto(b){ try{ const sn = await X.fs.getDoc(photoRef(b)); if(CUR !== b || PHOTO !== undefined) return; PHOTO = sn.exists() && sn.data().data ? { data: String(sn.data().data), upAt: msOf(sn.data().upAt), upByName: str(sn.data().upByName, 40) } : null; }catch(e){ if(CUR !== b || PHOTO !== undefined) return; PHOTO = null; } G.redraw(); }      // 읽는 사이 사진을 올렸으면 덮지 않음
const canPhoto = () => { const r = role(); return !!CUR && !CUR.closed && (r.fin || r.homeSecs.has(CUR.secId)); };
/* 고른 그림 파일 → 가운데를 3:4로 잘라 600×800 JPG 자료 글 (30만 자 안쪽이 될 때까지 화질을 낮춤) */
async function shrink(file){
  const url = URL.createObjectURL(file);
  try{ const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('그림을 읽지 못했어요 (JPG · PNG로 올려 주세요)')); i.src = url; });
    const c = cropBox(img.naturalWidth, img.naturalHeight); if(!c) throw new Error('그림 크기를 알 수 없어요');
    const cv = document.createElement('canvas'); cv.width = PHOTO_W; cv.height = PHOTO_H; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PHOTO_W, PHOTO_H); g.imageSmoothingQuality = 'high'; g.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, PHOTO_W, PHOTO_H);
    for(const q of [0.86, 0.78, 0.7, 0.6, 0.5, 0.4]){ const d = cv.toDataURL('image/jpeg', q); if(d.length <= PHOTO_MAX) return d; }
    throw new Error('사진이 너무 커요 — 더 작은 사진으로 올려 주세요');
  }finally{ URL.revokeObjectURL(url); }
}
async function savePhoto(file){
  const { fs, toast, CU } = X; const b = CUR; if(!b || BUSY || !canPhoto()) return; if(!file) return;
  if(!/^image\//.test(file.type || '')){ toast('그림 파일을 골라 주세요 (JPG · PNG)', 'err'); return; } if(file.size > 15 * 1024 * 1024){ toast('15MB보다 작은 사진으로 올려 주세요', 'err'); return; }
  const ref = photoRef(b);      // 학년도 · 학생은 시작할 때 것으로 고정
  BUSY = true; G.redraw();
  try{ const data = await shrink(file); await fs.setDoc(ref, { data, w: PHOTO_W, h: PHOTO_H, upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40) });
    if(CUR === b) PHOTO = { data, upAt: Date.now(), upByName: str(CU().name, 40) }; toast('사진을 올렸어요 ✓');
  }catch(e){ toast('사진을 올리지 못했어요 — ' + (denied(e) ? '권한이 없어요 (🔐 보안 규칙 v76을 게시했는지 확인해 주세요)' : ((e && e.message) || e)), 'err'); }
  finally{ BUSY = false; G.redraw(); }
}
async function removePhoto(){
  const { fs, toast, ask } = X; const b = CUR; if(!b || BUSY || !canPhoto() || !PHOTO) return;
  const ref = photoRef(b);
  if(!(await ask('사진 지우기', '이 학년도의 사진을 지워요. 다시 올릴 수 있어요.', '지우기'))) return;
  if(CUR !== b || BUSY || !canPhoto()) return;
  BUSY = true; G.redraw();
  try{ await fs.deleteDoc(ref); if(CUR === b) PHOTO = null; toast('사진을 지웠어요'); }catch(e){ toast('지우지 못했어요 — ' + errKo(e), 'err'); }
  finally{ BUSY = false; G.redraw(); }
}
function photoHTML(name){
  const { esc } = X; const { ic } = G; const can = canPhoto();
  return `<div class="rb-h">${ic('photo_camera')} ${esc(name)} <span class="rb-ch ${PHOTO ? 'gr' : 'gy'} auto">${PHOTO === undefined ? '불러오는 중' : PHOTO ? '있음' : '없음'}</span>${CUR.closed ? '<span class="rb-ch gy auto">마감되어 잠김</span>' : can ? '' : '<span class="rb-ch gy auto">보기 전용</span>'}</div>
    <div class="rw-ph"><div class="rw-phbox">${PHOTO ? `<img src="${esc(PHOTO.data)}" alt="${esc(CUR.name || '')} 사진">` : `<div class="rb-empty">${ic('account_box')}${PHOTO === undefined ? '불러오는 중…' : '아직 사진이 없어요'}</div>`}</div>
      <div class="rw-phside"><div class="rw-phnote"><span class="rb-ch gy auto">세로 사진(3:4)</span><span class="rb-ch gy auto">가운데를 잘라 넣어요</span><span class="rb-ch gy auto">출력 첫 쪽 오른쪽 위</span></div>
        ${PHOTO && PHOTO.upByName ? `<div class="rw-who">${ic('person')} ${esc(PHOTO.upByName)} · ${esc(G.fmt(PHOTO.upAt))}</div>` : ''}
        ${can ? `<div class="rw-row"><label class="btn g rw-phpick ${BUSY ? 'dis' : ''}">${ic('upload')} ${PHOTO ? '사진 바꾸기' : '사진 올리기'}<input type="file" accept="image/jpeg,image/png,image/webp" data-rwphoto ${BUSY ? 'disabled' : ''} hidden></label>${PHOTO ? `<button class="btn" data-rwphdel ${BUSY ? 'disabled' : ''}>${ic('delete')} 지우기</button>` : ''}</div>` : ''}</div></div>`;
}
/* 왼쪽 목록 — 항목 구성 순서대로 · 세부능력 및 특기사항은 과목마다 */
function listOf(){
  const conf = G.conf(); const r = role(); const uid = X.CU().uid; const out = [];
  conf.sections.filter(s => !conf.trash[s.k]).forEach(s => {
    if(s.k in NO_DOC){ if(r.wide || r.homeSecs.has(CUR.secId)) out.push({ id: '__' + s.k, name: s.name, note: NO_DOC[s.k] }); return; }
    const L = s.k === 'seteuk' ? [...SECS.values()].filter(x => x.k === 'seteuk').sort((a, b) => String(a.sub).localeCompare(String(b.sub), 'ko')) : (SECS.has(s.k) ? [SECS.get(s.k)] : []);
    L.forEach(x => { const c = canWrite(x, CUR, r, uid); out.push({ id: x.id, name: s.k === 'seteuk' ? `${s.name} — ${x.sub}` : s.name, sec: x, mine: c.turn }); });
  });
  return out;
}
function pick(id){ OTHER = null; SEL = id || ''; const s = SECS && SECS.get(SEL); DRAFT = { text: s ? (s.text || '') : '', na: !!(s && s.na) }; DIRTY = false; HIST = null; SHOWP = false; }
function editorHTML(){
  const { esc } = X; const { ic } = G; const r = role(); const uid = X.CU().uid;
  let h = `<div class="rb-card"><div class="rb-h"><button class="btn sm" data-rwback>${ic('arrow_back')} 목록</button> ${esc(CUR.name || '')} <small>${esc(CUR.secName || '')} · ${G.year()}학년도</small><span class="sp"></span>${G.secretBtn ? G.secretBtn(CUR.id) : ''}${CUR.closed ? '<span class="rb-ch red auto">마감됨</span>' : ''}</div>`;
  if(SECS == null) return h + `<div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div>`;
  const L = listOf(); if(!L.length) return h + `<div class="rb-empty">${ic('inbox')}볼 수 있는 칸이 없어요</div></div>`;
  const nDone = L.filter(x => x.sec && x.sec.stage === 'done').length, nSec = L.filter(x => x.sec).length, nEmpty = L.filter(x => x.sec && !x.sec.na && !String(x.sec.text || '').trim()).length;
  h += `<div class="rw-sum"><div class="rb-tile"><small>칸</small><b>${nSec}</b></div><div class="rb-tile"><small>완료</small><b>${nDone}</b><div class="rb-meter" role="img" aria-label="완료 ${nDone} / ${nSec}"><i style="width:${nSec ? nDone / nSec * 100 : 0}%"></i></div></div><div class="rb-tile"><small>빈 칸</small><b class="gold">${nEmpty}</b></div><div class="rb-tile"><small>내 차례</small><b>${L.filter(x => x.mine).length}</b></div></div>
    <div class="rw-grid"><nav class="rw-list" aria-label="항목">${L.map(x => { const s = x.sec; const st = s ? (s.na ? '해당 없음' : String(s.text || '').trim() ? '' : '빈 칸') : '';
      return `<button class="rw-it ${SEL === x.id ? 'on' : ''}" data-rwsel="${esc(x.id)}"><b title="${esc(x.name)}">${esc(x.name)}</b><span>${s ? `<i class="rb-ch ${STAGE_CH[s.stage] || 'gy'} auto">${STAGE_KO[s.stage] || ''}</i>` : '<i class="rb-ch gy auto">' + (x.id === '__photo' ? (PHOTO ? '있음' : '없음') : '출력 때') + '</i>'}${st ? `<i class="rb-ch ${st === '빈 칸' ? 'red' : 'gy'} auto">${st}</i>` : ''}${x.mine ? '<i class="rb-ch gold auto">내 차례</i>' : ''}</span></button>`; }).join('')}</nav><section class="rw-ed">`;
  const cur = L.find(x => x.id === SEL) || L[0]; const s = cur.sec;
  if(!s && cur.id === '__photo') h += photoHTML(cur.name);
  else if(!s) h += `<div class="rb-h">${ic('info')} ${esc(cur.name)}</div><div class="rb-empty">${ic('table_chart')}${esc(cur.note || '')}</div>`;
  else { const c = canWrite(s, CUR, r, uid); const dis = c.edit && !BUSY ? '' : 'disabled'; const changed = (s.text || '') !== (s.pulled || '');
    h += `<div class="rb-h">${ic('edit_note')} <span class="rw-ttl" title="${esc(cur.name)}">${esc(cur.name)}</span> <span class="rb-ch ${STAGE_CH[s.stage] || 'gy'} auto">${STAGE_KO[s.stage] || ''} 단계</span><span class="rb-ch ${s.src === 'nhp' ? (changed ? 'gold' : 'gr') : 'gy'} auto">${s.src === 'nhp' ? (changed ? '손으로 고침' : '나학평에서 가져옴') : '직접 입력'}</span>${c.edit ? '' : '<span class="rb-ch gy auto">보기 전용</span>'}</div>
      <div class="rw-steps" role="img" aria-label="단계: ${STAGE_KO[s.stage]}">${STAGES.filter(k => k !== 'write' || (s.writers || []).length).map(k => `<span class="${STAGES.indexOf(k) < STAGES.indexOf(s.stage) ? 'ok' : k === s.stage ? 'on' : ''}">${STAGE_KO[k]}</span>`).join('')}</div>
      ${(s.writers || []).length ? `<div class="rw-who">${ic('person')} 쓰는 분 — ${esc(s.writers.map(nameOf).filter(Boolean).join(' · ') || '없는 계정')}</div>` : ''}
      <textarea class="rw-ta" id="rw-text" data-rwtext maxlength="${TEXT_MAX}" rows="8" ${dis} ${DRAFT.na ? 'disabled' : ''} placeholder="${c.edit ? '여기에 적어요' : ''}">${esc(DRAFT.text)}</textarea>
      <div class="rw-row"><label class="rw-na"><input type="checkbox" data-rwna ${DRAFT.na ? 'checked' : ''} ${dis}> 해당 없음</label><span class="rb-ch gy auto" id="rw-len">${DRAFT.text.length} / ${TEXT_MAX}자</span><span class="rb-ch gold auto" id="rw-dirty" ${DIRTY ? '' : 'hidden'}>저장 전</span><span class="sp"></span>
        <button class="btn sm" data-rwtools aria-expanded="${TOOLS || !!HIST || SHOWP}">${ic('more_horiz')} 더 보기</button></div>
      ${TOOLS || HIST || SHOWP ? `<div class="rw-row rw-tools"><button class="btn sm ${HIST ? 'g' : ''}" data-rwhist>${ic('history')} 기록</button>${s.pulled ? `<button class="btn sm ${SHOWP ? 'g' : ''}" data-rwpulled>${ic('compare')} 나학평 원본</button>` : ''}</div>` : ''}
      <div class="rw-row"><button class="btn g" data-rwsave ${c.edit && DIRTY && !BUSY ? '' : 'disabled'} ${c.edit ? '' : 'data-ro'}>저장</button><span class="sp"></span>
        ${c.back ? `<button class="btn" data-rwreturn ${BUSY ? 'disabled' : ''}>${ic('undo')} 되돌려 보내기</button>` : ''}${c.pass ? `<button class="btn g" data-rwpass ${BUSY ? 'disabled' : ''}>${s.stage === 'final' ? '확정' : `${STAGE_KO[nextStage(s.stage)]} 단계로 넘기기`} ${ic('arrow_forward')}</button>` : ''}
        ${s.stage === 'done' && r.fin && !CUR.closed ? `<button class="btn" data-rwreopen ${BUSY ? 'disabled' : ''}>${ic('lock_open')} 다시 열기</button>` : ''}</div>`;
    if(OTHER != null) h += `<div class="rw-box"><div class="rb-h">${ic('group')} 다른 분이 저장한 글 <small>내가 쓰는 사이에 저장됨 — 지금 «저장»을 누르면 내 글로 바뀌어요</small><span class="sp"></span><button class="btn sm" data-rwuseo>이 글로 바꾸기</button></div><pre class="rw-pre">${esc(OTHER)}</pre></div>`;
    if(SHOWP) h += `<div class="rw-box"><div class="rb-h">${ic('compare')} 나학평 원본 <small>가져올 때의 글 — 보기만</small><span class="sp"></span>${c.edit && changed ? '<button class="btn sm" data-rwusep>이 글로 바꾸기</button>' : ''}</div><pre class="rw-pre">${esc(s.pulled || '')}</pre></div>`;
    if(HIST) h += `<div class="rw-box"><div class="rb-h">${ic('history')} 기록 <small>최근 30개</small></div>${HIST.length ? HIST.map((x, i) => `<div class="rw-hi"><div><b>${esc(x.byName)}</b> · ${esc(G.fmt(x.at))} · ${esc(x.act)}</div>${x.act === '저장' ? `<pre class="rw-pre">${esc(x.to)}</pre>${c.edit ? `<button class="btn sm" data-rwuse="${i}">이 글로 되돌리기</button>` : ''}` : (x.why ? `<div class="rw-why">${esc(x.why)}</div>` : '')}</div>`).join('') : `<div class="rb-empty">${ic('history')}아직 기록이 없어요</div>`}</div>`; }
  return h + '</section></div></div>';
}
/* 저장 · 단계 — 서버의 지금 번호가 내가 읽은 번호와 같을 때만 · 기록 한 줄을 같은 묶음으로 */
async function commit(make, act, why){
  const { fs, db, toast, CU } = X; const s = SECS.get(SEL); if(!s || BUSY) return false; const book = CUR; const base = s.rev || 0;
  BUSY = true; G.redraw(); const bref = fs.doc(booksCol(), book.id); const ref = fs.doc(fs.collection(bref, 'secs'), s.id); let next = null, stale = false;
  try{
    await fs.runTransaction(db, async tx => { const sn = await tx.get(ref); if(!sn.exists()) throw new Error('칸이 없어요'); const cur = Object.assign({ id: s.id }, sn.data());
      if((cur.rev || 0) !== base){ stale = true; next = cur; return; }
      const p = make(cur); if(!p){ next = cur; return; }
      const patch = Object.assign({}, p, { rev: base + 1, upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40) });
      tx.update(ref, patch);
      tx.set(fs.doc(fs.collection(bref, 'hist'), `${s.id}__${base + 1}`), { k: s.id, secId: book.secId, act, from: str(cur.text, TEXT_MAX), to: str(p.text != null ? p.text : cur.text, TEXT_MAX), stage: p.stage || cur.stage, why: str(why, 200), by: CU().uid, byName: str(CU().name, 40), at: fs.serverTimestamp(), rev: base + 1 });
      next = Object.assign({}, cur, p, { rev: base + 1 }); });
    if(CUR === book && next && SECS){ SECS.set(s.id, next); if(SEL === s.id){ HIST = null;
      if(stale && DIRTY){ OTHER = next.text || ''; }      // 내가 쓰던 글은 버리지 않는다 — 다른 분의 글을 아래에 보여 주고 고르게 함
      else { DRAFT = { text: next.text || '', na: !!next.na }; DIRTY = false; OTHER = null; } } }
    if(stale) toast(DIRTY ? '다른 분이 먼저 고쳤어요 — 내가 쓰던 글은 그대로 두었어요. 아래 «다른 분이 저장한 글»을 보고 다시 저장해 주세요' : '다른 분이 먼저 고쳤어요 — 새로 불러왔어요. 다시 해 주세요', 'err');
    return !stale;
  }catch(e){ toast('저장하지 못했어요 — ' + errKo(e), 'err'); return false; }
  finally{ BUSY = false; G.redraw(); }
}
function readDraft(){ const t = document.getElementById('rw-text'); if(t && !t.disabled) DRAFT.text = t.value; }
async function saveText(){ readDraft(); const d = { text: DRAFT.na ? '' : clean(DRAFT.text).slice(0, TEXT_MAX), na: !!DRAFT.na }; const ok = await commit(cur => (cur.text || '') === d.text && !!cur.na === d.na ? null : { text: d.text, na: d.na }, '저장'); if(ok) X.toast('저장했어요 ✓'); return ok; }
async function loadHist(){
  const { fs } = X; const s = SECS.get(SEL); if(!s) return; const book = CUR;
  try{ const r = role(); const col = fs.collection(fs.doc(booksCol(), book.id), 'hist');      // 과목 선생님은 내가 남긴 기록만 (다른 분의 글이 보이지 않게 — 규칙도 같음)
    const q = await fs.getDocs((r.wide || r.homeSecs.has(book.secId)) ? fs.query(col, fs.where('k', '==', s.id)) : fs.query(col, fs.where('k', '==', s.id), fs.where('by', '==', X.CU().uid)));
    let L = []; q.forEach(d => { const v = d.data() || {}; L.push({ at: msOf(v.at), byName: str(v.byName, 40), act: str(v.act, 20), to: str(v.to, TEXT_MAX), from: str(v.from, TEXT_MAX), why: str(v.why, 200) }); });
    L = L.sort((a, b) => b.at - a.at).slice(0, 30);
    if(CUR === book && SEL === s.id) HIST = L; }catch(e){ if(CUR === book) HIST = []; X.toast('기록을 불러오지 못했어요 — ' + errKo(e), 'err'); }
  G.redraw();
}
function promptWhy(title, label){
  const { modal, esc, toast } = X;
  return new Promise(res => { const m = modal(`<h3>${title}</h3><div class="hint">${label}</div><input class="rb-in" data-rwv maxlength="200" style="margin:10px 0"><div class="mact"><button class="btn" data-n>닫기</button><button class="btn g" data-y>${esc('보내기')}</button></div>`);
    const inp = m.box.querySelector('[data-rwv]'); setTimeout(() => inp.focus(), 30); let done = false; const fin = v => { if(done) return; done = true; m.close(); res(v); };
    m.box.querySelector('[data-n]').onclick = () => fin(null); m.box.parentNode.querySelector('.mbk').onclick = () => fin(null);
    const ok = () => { const v = inp.value.trim(); if(!v){ toast('까닭을 적어 주세요', 'err'); return; } fin(v); };
    m.box.querySelector('[data-y]').onclick = ok; inp.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing) ok(); }); });
}
async function leaveOk(){ readDraft(); if(!DIRTY) return true; return X.ask('저장하지 않은 글', '고친 글을 저장하지 않았어요. 버리고 갈까요?', '버리고 가기'); }
export async function onClick(e){
  const t = e.target.closest('[data-rwtools],[data-rwopen],[data-rwpull],[data-rwreload],[data-rwback],[data-rwsel],[data-rwsave],[data-rwpass],[data-rwreturn],[data-rwreopen],[data-rwhist],[data-rwpulled],[data-rwusep],[data-rwuseo],[data-rwuse],[data-rwphdel]'); if(!t || t.disabled) return false;
  const d = t.dataset;
  if(d.rwopen){ openBook(d.rwopen); return true; }
  if(d.rwpull){ pull(d.rwpull); return true; }
  if('rwreload' in d){ BOOKS = null; G.redraw(); return true; }
  if('rwback' in d){ if(await leaveOk()){ if(CUR && SECS) PROG.set(CUR.id, progOf([...SECS.values()], CUR, role(), X.CU().uid, G.conf())); CUR = null; SECS = null; DIRTY = false; G.redraw(); } return true; }
  if(d.rwsel){ if(d.rwsel !== SEL && await leaveOk()){ pick(d.rwsel); G.redraw(); } return true; }
  if('rwsave' in d){ saveText(); return true; }
  if('rwphdel' in d){ removePhoto(); return true; }
  if('rwtools' in d){ readDraft(); TOOLS = !(TOOLS || !!HIST || SHOWP); if(!TOOLS){ HIST = null; SHOWP = false; } G.redraw(); return true; }
  if('rwhist' in d){ readDraft(); if(HIST){ HIST = null; G.redraw(); } else loadHist(); return true; }
  if('rwpulled' in d){ readDraft(); SHOWP = !SHOWP; G.redraw(); return true; }
  const s = SECS && SECS.get(SEL); if(!s) return true;
  if('rwusep' in d){ DRAFT = { text: s.pulled || '', na: false }; DIRTY = true; G.redraw(); return true; }
  if('rwuseo' in d){ DRAFT = { text: OTHER || '', na: false }; DIRTY = false; OTHER = null; G.redraw(); return true; }
  if(d.rwuse){ const x = HIST && HIST[+d.rwuse]; if(x){ DRAFT = { text: x.to || '', na: false }; DIRTY = true; G.redraw(); } return true; }
  if('rwpass' in d){ readDraft(); const id0 = SEL, b0 = CUR; if(DIRTY && !(await saveText())) return true; if(SEL !== id0 || CUR !== b0 || !SECS) return true; const cur = SECS.get(SEL); const c = canWrite(cur, CUR, role(), X.CU().uid); if(!c.pass) return true;
    if(!cur.na && !String(cur.text || '').trim() && !(await X.ask('빈 칸이에요', '글이 없어요. 쓸 것이 없으면 «해당 없음»을 켜 주세요. 그래도 넘길까요?', '그대로 넘기기'))) return true;
    const to = nextStage(cur.stage); if(await commit(x => x.stage === cur.stage ? { stage: to } : null, '넘기기')) X.toast(to === 'done' ? '확정했어요 ✓' : `${STAGE_KO[to]} 단계로 넘겼어요 ✓`); return true; }
  if('rwreturn' in d){ if(!(await leaveOk())) return true; const why = await promptWhy('되돌려 보내기', `${STAGE_KO[prevStage(s)]} 단계로 돌려보내요 · 까닭`); if(why == null) return true;
    const to = prevStage(s); if(await commit(x => x.stage === s.stage ? { stage: to } : null, '되돌려 보냄', why)) X.toast(`${STAGE_KO[to]} 단계로 돌려보냈어요`); return true; }
  if('rwreopen' in d){ const why = await promptWhy('다시 열기', '확정한 칸을 최종 단계로 다시 열어요 · 까닭'); if(why == null) return true; if(await commit(x => x.stage === 'done' ? { stage: 'final' } : null, '다시 열기', why)) X.toast('다시 열었어요'); return true; }
  return true;
}
export function onInput(e){
  if(e.target.matches('[data-rwtext]')){ DRAFT.text = e.target.value; DIRTY = true; const n = document.getElementById('rw-len'); if(n) n.textContent = `${DRAFT.text.length} / ${TEXT_MAX}자`;
    const c = document.getElementById('rw-dirty'); if(c) c.hidden = false; const b = document.querySelector('[data-rwsave]'); if(b && !BUSY && !('ro' in b.dataset)) b.disabled = false; return true; }      // 다시 그리지 않는다 — 글 칸의 초점 · 커서 · 한글 조합이 끊기지 않게
  if(e.target.matches('[data-rwphoto]')){ const f = e.target.files && e.target.files[0]; e.target.value = ''; savePhoto(f); return true; }
  if(e.target.matches('[data-rwna]')){ readDraft(); DRAFT.na = e.target.checked; DIRTY = true; G.redraw(); return true; }
  return false;
}
export const CSS = `
.rw-sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:10px}.rw-sum .rb-tile{min-height:52px;flex-direction:row;align-items:center;justify-content:space-between;gap:8px}.rw-sum .rb-meter{display:none}
.rw-bar{display:flex;height:10px;border-radius:100px;overflow:hidden;background:var(--ivd);gap:1px;min-width:120px}.rw-bar i{display:block;height:100%}.rw-bn{display:block;font-size:11.5px;color:var(--ts);margin-top:3px;font-variant-numeric:tabular-nums}
.rw-legend{display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--ts);margin:0 0 8px}.rw-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.rw-tools{padding:8px 10px;border:1px dashed var(--ivd);border-radius:10px;background:#FAF9F6}
.rw-grid{display:grid;grid-template-columns:300px minmax(0,1fr);gap:14px;align-items:start}
.rw-list{display:flex;flex-direction:column;gap:6px;max-height:70vh;overflow:auto;padding-right:2px}
.rw-it{display:flex;flex-direction:column;gap:4px;min-height:56px;padding:8px 10px;border:1px solid var(--ivd);border-radius:10px;background:var(--wh);font-family:inherit;text-align:left;cursor:pointer;min-width:0}
.rw-it b{font-size:12.5px;font-weight:800;line-height:1.5;flex:none;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rw-it span{display:flex;gap:4px;flex-wrap:wrap}.rw-it i{font-style:normal}
.rw-it.on{border-color:var(--gm);background:var(--gp);box-shadow:inset 0 0 0 1px var(--gm)}
.rw-ph{display:grid;grid-template-columns:180px minmax(0,1fr);gap:16px;align-items:start}.rw-phbox{width:180px;aspect-ratio:3 / 4;border:1px solid var(--ivd);border-radius:10px;overflow:hidden;background:var(--iv);display:flex;align-items:center;justify-content:center}.rw-phbox img{width:100%;height:100%;object-fit:cover;display:block}.rw-phbox .rb-empty{padding:8px;font-size:12px}
.rw-phside{display:flex;flex-direction:column;gap:10px;min-width:0}.rw-phnote{display:flex;gap:6px;flex-wrap:wrap}.rw-phpick{cursor:pointer}.rw-phpick.dis{opacity:.5;pointer-events:none}
@media (max-width:600px){.rw-ph{grid-template-columns:1fr}.rw-phbox{width:150px}}
.rw-ed{min-width:0;border:1px solid var(--ivd);border-radius:14px;padding:14px 16px;background:var(--wh)}
.rw-steps{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;margin-bottom:10px}.rw-steps span{display:flex;align-items:center;justify-content:center;height:28px;border-radius:8px;background:#EEF0EE;color:#5A6560;font-size:12px;font-weight:800}
.rw-steps span.ok{background:var(--gp);color:var(--gm)}.rw-steps span.on{background:var(--gd);color:#fff}
.rw-ttl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.rw-who{font-size:12.5px;color:var(--ts);margin-bottom:8px}
.rw-ta{width:100%;min-height:170px;font-family:'MaruBuri','Noto Serif KR',serif;font-size:14.5px;line-height:1.8;border:1px solid var(--ivd);border-radius:10px;padding:10px 12px;color:var(--tx);background:var(--wh);resize:vertical}
.rw-ta:disabled{background:#F6F5F1;color:var(--ts)}
.rw-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}.rw-na{display:inline-flex;align-items:center;gap:6px;min-height:36px;font-size:13px;font-weight:700;color:var(--tx);cursor:pointer}
.rw-box{margin-top:12px;border:1px solid var(--ivd);border-radius:10px;padding:10px 12px;background:#FAF9F6}
.rw-pre{white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:13px;line-height:1.7;color:var(--tx);max-height:220px;overflow:auto;margin:4px 0}
.rw-hi{padding:8px 0;border-top:1px solid var(--ivd);font-size:12.5px;color:var(--ts)}.rw-hi:first-of-type{border-top:0}.rw-hi b{color:var(--tx)}.rw-why{color:var(--tx);margin-top:2px}
@media (max-width:1100px){.rw-grid{grid-template-columns:230px minmax(0,1fr)}}
@media (max-width:760px){.rw-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.rw-grid{grid-template-columns:1fr}.rw-list{max-height:none;flex-direction:row;overflow-x:auto;padding-bottom:4px}.rw-it{flex:0 0 200px}.rw-row .btn{height:40px}}
`;
