/* ═══════════════════════════════════════════════════════════════
   📰 school-letter-store.js (v300) — 가정통신문 신 모델의 «저장 담당»
   · 새 저장 칸만 쓴다: schoolLetters(작성 중) · schoolLetterArchive(배포한 것 · 과거 자료) · schoolLetterFiles(사진 · 원본 PDF 조각)
     · schoolLettersPublic(학부모가 여는 것) · letterConfig(주소 · 전화 · 알림 문구 · 담당자)
   · 학사일정(academicEvents · holidays · terms)과 경비 마감(expenseLocks)은 «읽기만» — 여기에는 쓰는 길이 없다
   · 같은 통신문을 두 분이 열면: 저장할 때마다 번호(rev)를 견주어, 그 사이 다른 분이 고쳤으면 덮지 않고 알린다
   · 과거 자료(학생 이름 · 금액이 있음)는 담당자만 읽는다 — 보안 규칙 v79 가 막는다
   ═══════════════════════════════════════════════════════════════ */
import { doc, getDoc, getDocs, setDoc, collection, query, where, writeBatch, runTransaction, serverTimestamp, deleteField }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const C = { L:'schoolLetters', A:'schoolLetterArchive', F:'schoolLetterFiles', P:'schoolLettersPublic', K:'letterConfig' };
const CHUNK = 700000;
/* 인터넷이 끊기면 Firebase 저장은 실패하지 않고 «끝없이» 기다린다 — 시간이 지나면 실패로 보고 화면이 알리게 한다 */
const wait = (p, ms = 60000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('저장이 늦어 멈췄습니다')), ms); })]).finally(() => clearTimeout(t)); };
const cp = o => JSON.parse(JSON.stringify(o));
const rid = (n = 20) => { const c = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', a = new Uint32Array(n); crypto.getRandomValues(a); return [...a].map(x => c[x % c.length]).join(''); };
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for(let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export class Conflict extends Error {}

export function makeStore(db, org, me, TM){
  const REV = new Map(), PH = new Map(), PID = new Map(), stamp = () => ({ upAt: serverTimestamp(), upBy: me.uid, upName: String(me.name || '').slice(0, 40) });
  let arch = null, archAt = 0;
  const forget = () => { arch = null; };

  /* ── 조각 파일 ── */
  async function putChunks(id, kind, str, extra){
    const n = Math.max(1, Math.ceil(str.length / CHUNK));
    for(let i = 0; i < n; i++) await wait(setDoc(doc(db, C.F, `${id}__c${i}`), { org, kind: kind + 'c', parent: id, i, data: str.slice(i * CHUNK, (i + 1) * CHUNK), by: me.uid, at: serverTimestamp() }));
    await wait(setDoc(doc(db, C.F, id), { org, kind, n, by: me.uid, at: serverTimestamp(), ...(extra || {}) }));      // 머리는 마지막에 — 도중에 끊기면 «없는 파일»로 남는다
    return n;
  }
  async function getChunks(id){
    const h = await getDoc(doc(db, C.F, id)); if(!h.exists()) return null;
    const p = await Promise.all(Array.from({ length: h.data().n || 1 }, (_, i) => getDoc(doc(db, C.F, `${id}__c${i}`))));
    if(p.some(x => !x.exists())) throw new Error('파일 조각이 모자랍니다');
    return p.map(x => x.data().data).join('');
  }
  /* 앞면 사진 — 통신문 글과 따로 둔다(글만 고칠 때 사진을 다시 올리지 않게) */
  async function photoIn(d){
    const p = d.cover && d.cover.photo; if(!p) return '';
    if(PID.has(p)) return PID.get(p);
    const id = 'ph_' + rid(); await putChunks(id, 'photo', p); PID.set(p, id); PH.set(id, Promise.resolve(p)); return id;
  }
  async function photoOut(d, id){
    if(!id) return d;
    if(!PH.has(id)) PH.set(id, getChunks(id).catch(() => null));
    const p = await PH.get(id); if(p){ d.cover.photo = p; PID.set(p, id); } else { PH.delete(id); d.photoLost = true; }
    return d;
  }
  const strip = d => { const c = cp(d); if(c.cover) c.cover.photo = ''; delete c.photoLost; return c; };

  /* ── 작성 중 ── */
  async function docOf(s){ const v = s.data(); REV.set(s.id, v.rev || 1); return photoOut({ ...JSON.parse(v.j), id: s.id, base: v.base || '', trashed: v.trashed || 0, updated: v.upAt && v.upAt.toMillis ? v.upAt.toMillis() : Date.now(), by: v.upName || '' }, v.ph); }
  async function getDocL(id){ const s = await getDoc(doc(db, C.L, id)); if(!s.exists() || s.data().org !== org || s.data().pub) return null; return docOf(s); }
  async function allDocs(){
    if(!me.mgr) return [];      // 담당이 아니면 작성 중인 것은 볼 수 없다
    const q = await getDocs(query(collection(db, C.L), where('org', '==', org))), out = [];
    for(const s of q.docs) if(!s.data().pub) try{ out.push(await docOf(s)); }catch(e){ console.warn('통신문 읽기', s.id, e); }
    return out;
  }
  const head = (d, ph) => ({ org, title: String(d.issue || d.title || '').slice(0, 80), j: JSON.stringify(strip(d)), ph, base: d.base || '', trashed: +d.trashed || 0, pub: '', ...stamp() });
  async function putDocL(id, d){
    const ph = await photoIn(d), v = head(d, ph), ref = doc(db, C.L, id), mine = REV.get(id) || 0;
    if(new Blob([v.j]).size > 98e4) throw new Error('big');
    const rev = await runTransaction(db, async t => {
      const s = await t.get(ref), now = s.exists() ? (s.data().rev || 1) : 0;
      if(s.exists() && s.data().pub) throw new Conflict('배포');
      if(now !== mine && s.exists() && s.data().upBy === me.uid && s.data().j === v.j) return now;      // 앞선 저장이 사실은 들어가 있었음(답만 못 받음)
      if(now !== mine) throw new Conflict(s.exists() ? (s.data().upName || '다른 분') : '없음');
      t.set(ref, { ...v, rev: now + 1, ...(now ? { made: s.data().made || serverTimestamp() } : { made: serverTimestamp() }) });
      return now + 1;
    });
    REV.set(id, rev);
  }

  /* ── 배포한 것 · 과거 자료 ── */
  const TOK = '{{photo}}';
  async function archOf(s){
    const v = s.data(), o = { id: s.id, kind: v.kind, date: v.date || '', at: v.at || 0, trashed: v.trashed || 0, by: v.byName || '' };
    if(v.kind === 'past') return Object.assign(o, { title: v.title || '', type: v.type || '', memo: v.memo || '', name: v.name || '', mime: v.mime, size: v.size || 0, crc: v.crc || 0, n: v.n || 1, cp: v.cp || 1, cs: v.cs || 'all', ask: !!v.ask, thumb: v.thumb || '', text: '', hasText: !!v.hasText });
    const j = JSON.parse(v.j); await photoOut(j.data, v.ph);
    j.frozen.pages.forEach(p => { p.h = p.h.split(TOK).join(j.data.cover.photo || ''); });
    return Object.assign(o, { docId: v.docId, ver: v.ver || 1, old: v.old || '', data: j.data, set: j.set, frozen: j.frozen, ph: v.ph || '', pid: v.pid || '', open: !!v.open });
  }
  async function allArch(){
    if(arch && Date.now() - archAt < 60000) return arch.slice();
    const base = [where('org', '==', org)]; if(!me.mgr) base.push(where('kind', '==', 'new'));      // 담당이 아니면 과거 자료는 묻지도 않는다
    const q = await getDocs(query(collection(db, C.A), ...base)), out = [];
    for(const r of await Promise.all(q.docs.map(s => archOf(s).catch(e => { console.warn('저장함 읽기', s.id, e); return null; })))) if(r) out.push(r);
    arch = out; archAt = Date.now(); return out.slice();
  }
  async function getArch(id){ if(arch){ const a = arch.find(x => x.id === id); if(a) return a; } const s = await getDoc(doc(db, C.A, id)); return s.exists() && s.data().org === org ? archOf(s) : null; }
  const archNew = (a, ph) => {
    const photo = a.data.cover.photo || '', fz = cp(a.frozen); if(photo) fz.pages.forEach(p => { p.h = p.h.split(photo).join(TOK); });
    return { org, kind: 'new', title: String(a.data.issue || a.data.title || '').slice(0, 80), date: a.date, at: a.at, trashed: a.trashed || 0, docId: a.docId, ver: a.ver, old: a.old || '', j: JSON.stringify({ data: strip(a.data), set: a.set, frozen: fz }), ph, pid: a.pid || '', open: !!a.open, by: me.uid, byName: String(me.name || '').slice(0, 40) };
  };
  async function putArch(id, a){
    forget(); const ref = doc(db, C.A, id), was = await getDoc(ref);
    if(was.exists()){      // 고칠 수 있는 칸만 — 배포한 글과 원본 파일 정보는 바꾸지 않는다
      const w = was.data(), v = a.kind === 'past' ? { title: a.title, type: a.type, date: a.date, memo: a.memo, cp: a.cp, cs: a.cs, ask: !!a.ask, thumb: a.thumb, trashed: a.trashed || 0 } : { trashed: a.trashed || 0, old: a.old || '', open: !!a.open }, ch = {};
      for(const k in v) if((w[k] ?? '') !== v[k]) ch[k] = v[k];
      if(Object.keys(ch).length) await wait(setDoc(ref, { ...ch, ...stamp() }, { merge: true }));
      return;
    }
    if(a.kind === 'new') return wait(setDoc(ref, archNew(a, await photoIn(a.data))));
    if(a.text) await putChunks(id + '_t', 'text', a.text);
    await wait(setDoc(ref, { org, kind: 'past', title: a.title, type: a.type, date: a.date, memo: a.memo, name: a.name, mime: a.mime, size: a.size, crc: a.crc, n: a.n, cp: a.cp, cs: a.cs, ask: !!a.ask, thumb: a.thumb, hasText: !!a.text, at: a.at, trashed: 0, by: me.uid, byName: String(me.name || '').slice(0, 40) }));
  }
  /* 과거 자료의 본문 글 — 찾기를 쓸 때만 한 번 받는다 */
  async function texts(L){ await Promise.all(L.filter(a => a.hasText && !a.text).map(async a => { try{ a.text = await getChunks(a.id + '_t') || ''; }catch(e){} })); }

  /* ── 학부모가 여는 것 ── */
  const pubDoc = (a, phN) => ({ org, title: a.data.title || '', issue: a.data.issue || '', date: a.date, ver: a.ver, at: Date.now(), phN, j: JSON.stringify({ data: strip(a.data), set: a.set }), upBy: me.uid });
  const ixRef = () => doc(db, C.P, '_index_' + org);
  const ixPut = (items, a) => [{ id: a.pid, title: a.data.title || '', issue: a.data.issue || '', date: a.date }, ...items.filter(x => x.id !== a.pid)].sort((p, q) => p.date < q.date ? 1 : -1).slice(0, 80);
  const parts = p => { const L = []; for(let i = 0; i < (p || '').length; i += CHUNK) L.push(p.slice(i, i + CHUNK)); return L; };
  /* 링크를 내리면 사진 조각도 함께 지운다(주소를 아는 분도 더는 못 보게) — from 번째부터 남은 조각 */
  const dropParts = (t, pid, was, from) => { for(let i = from; i < was; i++) t.delete(doc(db, C.P, `${pid}__p${i}`)); };
  /* 작성 완료 · 배포 — 잠근 것 꽂기 · 지난 판 표시 · 작성 중에서 빼기 · 학부모 링크까지 «한꺼번에». 하나라도 안 되면 모두 안 바뀐다 */
  async function publish(d, a, open){
    const ph = await photoIn(a.data), mine = REV.get(d.id) || 0, dr = doc(db, C.L, d.id);
    await runTransaction(db, async t => {
      const s = await t.get(dr), pr = d.base ? doc(db, C.A, d.base) : null, p = pr ? await t.get(pr) : null, ix = await t.get(ixRef());
      if(!s.exists() || s.data().pub) throw new Conflict('배포'); if((s.data().rev || 1) !== mine) throw new Conflict(s.data().upName || '다른 분');
      const old = p && p.exists() ? p.data() : null; if(old && old.old) throw new Conflict('판');
      a.ver = old ? (old.ver || 1) + 1 : 1; a.pid = (old && old.pid) || rid(); a.open = !!open; const pw = old && old.pid ? await t.get(doc(db, C.P, a.pid)) : null, was = pw && pw.exists() ? pw.data().phN || 0 : 0;
      t.set(doc(db, C.A, a.id), archNew(a, ph)); if(old) t.set(pr, { old: a.id, open: false, ...stamp() }, { merge: true });
      t.set(dr, { ...head(d, ph), pub: a.id, rev: mine + 1, made: s.data().made || serverTimestamp() });
      const items = ix.exists() ? ix.data().items || [] : [];
      if(open){ const P = parts(a.data.cover.kind === 'photo' ? a.data.cover.photo : ''); t.set(doc(db, C.P, a.pid), pubDoc(a, P.length)); P.forEach((x, i) => t.set(doc(db, C.P, `${a.pid}__p${i}`), { org, data: x, upBy: me.uid })); dropParts(t, a.pid, was, P.length);
        t.set(ixRef(), { org, items: ixPut(items, a), upBy: me.uid }); }
      else if(items.some(x => x.id === a.pid)){ dropParts(t, a.pid, was, 0); t.delete(doc(db, C.P, a.pid)); t.set(ixRef(), { org, items: items.filter(x => x.id !== a.pid), upBy: me.uid }); }
    });
    REV.set(d.id, mine + 1); forget();
  }
  /* 학부모 링크 열기 · 내리기 (배포한 글은 그대로) */
  async function setOpen(a, open){
    await runTransaction(db, async t => {
      const ar = doc(db, C.A, a.id), s = await t.get(ar), ix = await t.get(ixRef()), items = ix.exists() ? ix.data().items || [] : [], pw = await t.get(doc(db, C.P, a.pid)), was = pw.exists() ? pw.data().phN || 0 : 0;
      if(!s.exists() || s.data().old) throw new Conflict('판');
      if(open){ const P = parts(a.data.cover.kind === 'photo' ? a.data.cover.photo : ''); t.set(doc(db, C.P, a.pid), pubDoc(a, P.length)); P.forEach((x, i) => t.set(doc(db, C.P, `${a.pid}__p${i}`), { org, data: x, upBy: me.uid })); dropParts(t, a.pid, was, P.length); t.set(ixRef(), { org, items: ixPut(items, a), upBy: me.uid }); }
      else { dropParts(t, a.pid, was, 0); if(pw.exists()) t.delete(doc(db, C.P, a.pid)); t.set(ixRef(), { org, items: items.filter(x => x.id !== a.pid), upBy: me.uid }); }
      t.set(ar, { open: !!open, ...stamp() }, { merge: true });
    });
    forget();
  }

  /* ── 타임머신 — 다른 화면과 같은 보관함(snapshots) · 통신문마다 최근 15개 ── */
  const key = id => C.L + '/' + id;
  const snapAdd = async (d, why) => { try{ const ph = await photoIn(d); await TM._store({ key: key(d.id), col: C.L, docId: d.id, label: why, data: JSON.stringify({ org, d: strip(d), ph }) }); }catch(e){ console.warn('타임머신', e); } };
  async function snaps(id){ const L = await TM.list(key(id)), out = []; for(const s of L.slice(0, 15)) try{ const v = JSON.parse(s.data); out.push({ key: s.id, at: (s.at && s.at.seconds || 0) * 1000, why: s.label || '', by: s.byName || '', d: v.d, ph: v.ph, n: (v.d.items || []).length }); }catch(e){} return out; }
  const snapDoc = s => photoOut(cp(s.d), s.ph);

  /* 완전히 지우기 — 수퍼관리자만 (규칙도 막음) */
  async function kill(s, id){
    if(s === 'docs'){ const b = writeBatch(db); b.delete(doc(db, C.L, id)); await b.commit(); return; }
    const a = await getArch(id); if(!a) return; if(a.kind === 'new' && a.open) await setOpen(a, false);
    const ids = a.kind === 'past' ? [id, id + '_t'] : [];
    for(const f of ids){ const h = await getDoc(doc(db, C.F, f)); if(!h.exists()) continue; for(let i = 0; i < (h.data().n || 1); i++){ const b = writeBatch(db); b.delete(doc(db, C.F, `${f}__c${i}`)); await b.commit(); } const b = writeBatch(db); b.delete(doc(db, C.F, f)); await b.commit(); }
    const b = writeBatch(db); b.delete(doc(db, C.A, id)); await b.commit(); forget();
  }
  return {
    live: true, forget, Conflict, texts, publish, setOpen, snapAdd, snaps, snapDoc, kill, newId: rid,
    get: (s, id) => s === 'docs' ? getDocL(id) : s === 'arch' ? getArch(id) : s === 'files' ? getChunks(id).then(x => x && unb64(x)) : null,
    all: s => s === 'docs' ? allDocs() : allArch(),
    put: (s, id, v) => s === 'docs' ? putDocL(id, v) : s === 'arch' ? putArch(id, v) : putChunks(id, 'past', b64(v)),
    async cfg(){ const s = await getDoc(doc(db, C.K, org)); return s.exists() ? s.data() : {}; },
    saveCfg: v => wait(setDoc(doc(db, C.K, org), { addr: String(v.addr || '').slice(0, 120), tel: String(v.tel || '').slice(0, 40), notice: String(v.notice ?? '').slice(0, 400), ...stamp() })),
  };
}

/* 이 분이 어느 기관의 담당인가 */
export async function managers(db){ const s = await getDoc(doc(db, C.K, 'managers')); return s.exists() ? s.data() : {}; }

/* 학부모 화면이 쓰는 읽기 — 로그인 없이 문서 하나씩만 */
export const parentIndex = async (db, org) => { const s = await getDoc(doc(db, C.P, '_index_' + org)); return s.exists() ? s.data().items || [] : []; };
export async function parentLetter(db, id){
  const s = await getDoc(doc(db, C.P, id)); if(!s.exists() || !s.data().j) return null;
  const v = s.data(), j = JSON.parse(v.j);
  if(v.phN){ const P = await Promise.all(Array.from({ length: v.phN }, (_, i) => getDoc(doc(db, C.P, `${id}__p${i}`)))); j.data.cover.photo = P.map(x => x.exists() ? x.data().data : '').join(''); }
  return { org: v.org, date: v.date, ver: v.ver, ...j };
}
