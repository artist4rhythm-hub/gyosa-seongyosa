/* ═══════════════════════════════════════════════════════════
   📘 rec-book.js — 생활기록부(고등부) 1단계: 뼈대 (v284)
   v288 «출력» 탭 연결(rec-bookp.js) — 최종 담당 · 수퍼관리자만
   v287 «마감» 탭 연결(rec-bookc.js) — 마감된 학년이 있으면 항목 구성은 잠김
   v286 화면 정리 — 항목 구성은 «고치기»를 눌러야 단추가 보임 · 휴지통 · 바꾼 기록 · 설명은 서랍 · 패드에서 한 줄 배치
   · 무엇을: 학년도마다 «항목 구성»(순서 · 이름 · 이번 연도에서 빼기 · 휴지통 보관함 · 되살리기)과
             «단계별 담당자»(최종 담당 1명 · 검토 선생님 · 반별 담임)를 정한다 — 고등부(10~12학년)만
   · 저장: recBookConfig/{학년도} 문서 하나 + 그 아래 log(바꾼 기록 · 더하기만)
     ─ 저장할 때마다 번호(rev)가 하나씩 오른다. 내가 읽은 번호와 다르면 저장하지 않고 새로 불러온다 (두 분이 함께 고쳐도 덮어쓰지 않게)
     ─ 뺀 항목은 지우지 않고 휴지통(trash)에 열쇠만 적는다 → 되살리면 그대로 돌아온다
   · 누가: 보기 = 생활기록부 · 성적 증명 담당자 / 고치기 = 수퍼관리자 · 그 학년도의 최종 담당 (보안 규칙 v72)
   · v285: 나학평에서 가져오기 · 학생별 작성 · 단계 · 기록은 rec-bookw.js / 아직 없는 것: 사진 · 마감 · 출력 — «준비 중»
   · 계산(defaultSections · normConf · visible · move · highSecs · rolesFromTerm)은 화면과 상관없이 Node 시험에서도 돈다
   ═══════════════════════════════════════════════════════════ */
import * as W from './rec-bookw.js?v=289';      // ✍️ v285 2단계 — 가져오기 · 학생별 작성 · 단계 · 기록
import * as K from './rec-bookc.js?v=289';      // 🔒 v287 3단계 — 학년 마감 · 다시 열기
import * as P from './rec-bookp.js?v=295';      // 🖨 v288 4단계 — 출력 (A4)
import * as S from './rec-books.js?v=289';      // 🔐 v288 주민등록번호 보관 (암호문 · 관리자만 입력 · 전체 보기)
export const SRC = { stu: ['학적 기록', 'bl'], nhp: ['나학평 자동', 'gr'], hand: ['직접 입력', 'gy'], tr: ['성적 증명', 'gold'], mix: ['나학평 + 직접', 'gr'] };
export const MAX_SECS = 40;
export function defaultSections(){
  return [
    { k: 'id',         name: '인적 · 학적 사항',                 src: 'stu',  fixed: true },
    { k: 'photo',      name: '사진',                             src: 'hand' },
    { k: 'att',        name: '출결 상황',                         src: 'nhp' },
    { k: 'award',      name: '수상 경력',                         src: 'mix' },
    { k: 'cert',       name: '자격증 · 인증',                     src: 'hand' },
    { k: 'cre_auto',   name: '창의적 체험활동 — 자율활동',         src: 'mix', grp: 'cre' },
    { k: 'cre_club',   name: '창의적 체험활동 — 동아리활동',       src: 'mix', grp: 'cre' },
    { k: 'cre_serve',  name: '창의적 체험활동 — 봉사활동',         src: 'mix', grp: 'cre' },
    { k: 'cre_career', name: '창의적 체험활동 — 진로활동',         src: 'mix', grp: 'cre' },
    { k: 'grade',      name: '교과 학습 발달 상황 — 과목 · 성적',   src: 'tr' },
    { k: 'seteuk',     name: '세부능력 및 특기사항',               src: 'nhp' },
    { k: 'read',       name: '독서 활동',                         src: 'mix' },
    { k: 'opinion',    name: '행동 특성 및 종합 의견',             src: 'nhp' },
  ];
}
const str = (v, n) => String(v == null ? '' : v).slice(0, n);
/* 저장된 구성을 믿을 수 있는 모양으로 — 모르는 칸은 버리고, 빠진 기본 항목은 끝에 채운다 (문서가 조금 달라도 화면이 깨지지 않게) */
export function normConf(c, year){
  const def = defaultSections(); const byK = new Map(def.map(s => [s.k, s]));
  const seen = new Set(); const secs = [];
  (Array.isArray(c && c.sections) ? c.sections : []).forEach(s => { if(!s || typeof s !== 'object') return; const k = str(s.k, 30); const d = byK.get(k); if(!d || seen.has(k)) return; seen.add(k);
    secs.push({ k, name: str(s.name, 60).trim() || d.name, src: d.src, fixed: !!d.fixed, grp: d.grp || '' }); });
  def.forEach(d => { if(!seen.has(d.k)) secs.push({ k: d.k, name: d.name, src: d.src, fixed: !!d.fixed, grp: d.grp || '' }); });
  const trash = {}; const t = (c && c.trash && typeof c.trash === 'object') ? c.trash : {};
  Object.keys(t).forEach(k => { const d = byK.get(k); const v = t[k]; if(!d || d.fixed || !v || typeof v !== 'object') return; trash[k] = { by: str(v.by, 60), byName: str(v.byName, 40), at: Number(v.at) || 0, why: str(v.why, 200) }; });
  const r = (c && c.roles && typeof c.roles === 'object') ? c.roles : {}; const hr = {};
  if(r.homeroom && typeof r.homeroom === 'object') Object.keys(r.homeroom).slice(0, 40).forEach(k => { if(typeof r.homeroom[k] === 'string' && r.homeroom[k]) hr[str(k, 80)] = str(r.homeroom[k], 60); });
  const roles = { final: typeof r.final === 'string' ? str(r.final, 60) : '', reviewers: [...new Set((Array.isArray(r.reviewers) ? r.reviewers : []).filter(x => typeof x === 'string' && x).map(x => str(x, 60)))].slice(0, 20), homeroom: hr };
  return { year: Number(year) || Number(c && c.year) || 0, sections: secs, trash, roles, close: K.normClose(c && c.close), rev: Math.max(0, Math.floor(Number(c && c.rev) || 0)) };
}
export const visible = conf => conf.sections.filter(s => !conf.trash[s.k]);
/* 보이는 항목끼리 한 칸 위 · 아래로 (휴지통에 든 항목의 자리는 그대로) */
export function move(conf, k, dir){
  const vis = visible(conf).map(s => s.k); const i = vis.indexOf(k), j = i + dir;
  if(i < 0 || j < 0 || j >= vis.length) return null;
  const a = conf.sections.findIndex(s => s.k === vis[i]), b = conf.sections.findIndex(s => s.k === vis[j]);
  const out = conf.sections.slice(); const t = out[a]; out[a] = out[b]; out[b] = t; return out;
}
/* 그 학년도의 고등부 반 — 그해 가장 늦은 나학평 학기의 반 가운데 10~12학년 */
export function highSecs(terms, year){
  const L = (terms || []).filter(t => Number(t.year) === Number(year)).sort((a, b) => (a.term || 0) - (b.term || 0));
  const t = L[L.length - 1]; if(!t) return { term: null, secs: [] };
  return { term: t, secs: (t.sections || []).filter(s => s && s.gradeNo >= 10 && s.gradeNo <= 12).map(s => ({ id: String(s.id), name: s.name || '', grade: s.grade || (s.gradeNo + '학년'), gradeNo: s.gradeNo, hrUid: s.hrUid || '', students: Array.isArray(s.students) ? s.students : [] })).sort((a, b) => a.gradeNo - b.gradeNo || a.name.localeCompare(b.name, 'ko')) };
}
/* 나학평 검토 순서에서 담당자 기본값 — 최종 담당 = 최종 검토관 첫 분 · 검토 = «정한 분» 단계의 검토관 · 담임 = 반 담임 */
export function rolesFromTerm(term, secs){
  const R = (term && term.review) || {}; const fin = ((R.final || {}).uids || []).filter(Boolean);
  const rv = []; (R.stages || []).forEach(s => { if(s && s.mode === 'people') (s.uids || []).forEach(u => { if(u && !rv.includes(u)) rv.push(u); }); });
  const hr = {}; (secs || []).forEach(s => { if(s.hrUid) hr[s.id] = s.hrUid; });
  return { final: fin[0] || '', reviewers: rv.slice(0, 20), homeroom: hr };
}
export const plainConf = c => ({ year: c.year, sections: c.sections.map(s => ({ k: s.k, name: s.name })), trash: c.trash, roles: c.roles, close: c.close || {} });

/* ═══ 화면 ═══ */
let FKEY = '';
let EDITSEC = false; const DW = { log: false, trash: false, info: false, c10: false, c11: false, c12: false, clog: false, cinfo: false, pinfo: false };      // v286 서랍 — 처음엔 지금 상태만 · 열면 할 일 · 더 열면 설명
const dw = (k, icn, title, state, body) => `<details class="rb-card rb-dw" data-rbdw="${k}" ${DW[k] ? 'open' : ''}><summary>${ic(icn)} <b>${title}</b><span class="rb-ch gy auto">${state}</span><span class="sp"></span>${ic('expand_more')}</summary><div class="rb-dwb">${body}</div></details>`;
let X = null, ROOT = null, YEAR = 0, CONF = null, STATE = 'idle', LOGS = null, SUB = 'stu', BUSY = false;
const ic = n => `<span class="material-symbols-rounded rb-ic" aria-hidden="true">${n}</span>`;
const CSS = `
.rb-ic{font-size:18px;line-height:1;vertical-align:-4px}
.rb{display:flex;flex-direction:column;gap:10px}
.rb-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.rb-sel{font-family:inherit;height:38px;min-width:150px;padding:0 10px;border:1px solid var(--ivd);border-radius:10px;background:var(--wh);color:var(--tx);font-weight:800;font-size:13.5px}
.rb-subs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.rb-sub{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:58px;padding:8px 12px;border:1px solid var(--ivd);border-radius:10px;background:var(--wh);font-family:inherit;text-align:left;cursor:pointer;color:var(--ts);min-width:0}
.rb-sub b{font-size:13px;font-weight:800;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-sub small{font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-sub.on{border-color:var(--gm);background:var(--gp);box-shadow:inset 0 0 0 1px var(--gm)}.rb-sub.on b{color:var(--gm)}
.rb-sub:disabled{opacity:.55;cursor:default}
.rb-card{background:var(--wh);border:1px solid var(--ivd);border-radius:14px;padding:14px 16px;box-shadow:var(--sh)}
.rb-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;font-size:14px;font-weight:800;color:var(--gd)}.rb-h small{font-weight:600;font-size:12px;color:var(--ts)}
.rb-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.rb-tile{border:1px solid var(--ivd);border-radius:14px;background:var(--wh);padding:8px 14px;min-height:60px;display:flex;flex-direction:column;justify-content:center;box-shadow:var(--sh)}
.rb-tile small{font-size:12px;color:var(--ts);font-weight:700}.rb-tile b{font-size:20px;font-weight:800;color:var(--gd);line-height:1.2;font-variant-numeric:tabular-nums}.rb-tile b.gold{color:var(--goldd)}
.rb-meter{height:8px;border-radius:100px;background:var(--ivd);overflow:hidden;margin-top:6px}.rb-meter i{display:block;height:100%;background:var(--gm)}
.rb-row{display:grid;grid-template-columns:34px minmax(0,1fr) 120px;gap:10px;align-items:center;min-height:48px;padding:6px 0;border-top:1px solid var(--ivd)}
.rb-row:first-of-type{border-top:0}
.rb-no{display:inline-flex;width:28px;height:28px;border-radius:50%;align-items:center;justify-content:center;background:var(--gp);color:var(--gm);font-weight:800;font-size:12.5px}
.rb-nm{min-width:0;font-size:13.5px;font-weight:700;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-nm small{font-weight:600;color:var(--ts);margin-left:6px}
.rb-row.ed{grid-template-columns:34px minmax(0,1fr) 120px 196px}
.rb-act{display:grid;grid-template-columns:36px 36px 1fr 1fr;gap:6px}.rb-act .btn{width:100%;padding:0 4px}
.rb .btn{white-space:nowrap;max-width:100%}
.rb-ch[hidden]{display:none}
.rb-dw{padding:0}.rb-dw>summary{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;cursor:pointer;list-style:none;font-size:14px;color:var(--gd)}.rb-dw>summary::-webkit-details-marker{display:none}
.rb-dw>summary>.rb-ic:last-child{transition:transform .18s}.rb-dw[open]>summary>.rb-ic:last-child{transform:rotate(180deg)}.rb-dwb{padding:0 16px 14px}
.rb-ch{display:inline-flex;align-items:center;justify-content:center;width:112px;height:22px;border-radius:6px;font-size:11.5px;font-weight:800;white-space:nowrap}
.rb-ch.gr{background:var(--gp);color:var(--gm)}.rb-ch.bl{background:var(--blp);color:var(--bl)}.rb-ch.gy{background:#EEF0EE;color:#5A6560}.rb-ch.gold{background:var(--goldp);color:var(--goldd)}.rb-ch.red{background:var(--redp);color:var(--red)}.rb-ch.auto{width:auto;padding:0 9px}
.rb-tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) 110px;gap:10px;align-items:center;min-height:48px;padding:6px 0;border-top:1px solid var(--ivd)}.rb-tr:first-of-type{border-top:0}
.rb-tr div{min-width:0;font-size:12.5px;color:var(--ts);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-tr b{color:var(--tx);font-size:13.5px}
.rb-who{display:grid;grid-template-columns:150px minmax(0,1fr) 110px;gap:10px;align-items:center;min-height:48px;padding:6px 0;border-top:1px solid var(--ivd)}.rb-who:first-of-type{border-top:0}
.rb-who>b{font-size:13px;color:var(--tx)}.rb-who>div{display:flex;gap:6px;flex-wrap:wrap;min-width:0}
.rb-p{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:100px;background:var(--gp);color:var(--gm);font-size:12.5px;font-weight:800}.rb-p.no{background:var(--goldp);color:var(--goldd)}
.rb-log{display:grid;grid-template-columns:120px 90px minmax(0,1fr);gap:10px;font-size:12.5px;color:var(--ts);padding:6px 0;border-top:1px solid var(--ivd)}.rb-log:first-of-type{border-top:0}.rb-log b{color:var(--tx)}.rb-log div{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:30px 12px;color:var(--ts);font-size:13px;text-align:center}.rb-empty .rb-ic{font-size:42px;color:var(--tl)}
.rb-tw{overflow-x:auto}.rb-t{width:100%;border-collapse:collapse;font-size:12.5px;min-width:460px}.rb-t th{text-align:left;font-size:11.5px;color:var(--ts);padding:7px 10px;border-bottom:1px solid var(--ivd)}.rb-t td{padding:7px 10px;border-bottom:1px solid var(--ivd);color:var(--tx)}
.rb-in{font-family:inherit;width:100%;height:38px;border:1px solid var(--ivd);border-radius:10px;padding:0 10px;font-size:13.5px;color:var(--tx);background:var(--wh)}
.rb-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;max-height:46vh;overflow:auto;margin:10px 0}.rb-pick label{display:flex;align-items:center;gap:6px;min-height:38px;padding:0 10px;border:1px solid var(--ivd);border-radius:10px;font-size:13px;cursor:pointer}
@media (max-width:1100px){.rb-sub{min-height:52px;padding:6px 10px}.rb-sub small{display:none}.rb-sub b{font-size:12.5px}.rb .btn.sm{height:36px}}
@media (max-width:600px){.rb-subs{grid-template-columns:repeat(2,minmax(0,1fr))}.rb-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.rb-row,.rb-row.ed{grid-template-columns:34px minmax(0,1fr)}.rb-row .rb-ch{justify-self:start;grid-column:2}.rb-act{grid-column:1 / -1;grid-template-columns:40px 40px 1fr 1fr}.rb .btn.sm,.rb-act .btn,.rb-tr .btn,.rb-who .btn{height:40px}.rb-tr{grid-template-columns:1fr}.rb-who{grid-template-columns:1fr}.rb-log{grid-template-columns:1fr}.rb-sel{height:40px}}
`;
function css(){ if(document.getElementById('rb-css')) return; const s = document.createElement('style'); s.id = 'rb-css'; s.textContent = CSS + W.CSS + K.CSS + P.CSS + S.CSS; document.head.appendChild(s); }
export function init(x){ X = x; try{ window.addEventListener('beforeunload', e => { if(W.dirty()){ e.preventDefault(); e.returnValue = ''; } }); }catch(e){}
  S.init(x, { ic, fmt, redraw: () => draw(), mask: stu => P.maskRrn(stu.birth, stu.gender) });
  W.init(x, { year: () => YEAR, conf: () => CONF, hs: () => HS(), redraw: () => draw(), ic, fmt, secretBtn: sid => S.btnHTML(sid) });
  K.init(x, { year: () => YEAR, conf: () => CONF, hs: () => HS(), redraw: () => draw(), ic, fmt, dw, logs: () => LOGS, save: (m, t, a, q) => save(m, t, a, q), prompt: promptText, go: sid => { SUB = 'stu'; W.open(sid); } });
  P.init(x, { year: () => YEAR, conf: () => CONF, hs: () => HS(), redraw: () => draw(), ic, fmt, dw, norm: normConf, save: (m, t, a, q) => save(m, t, a, q), issued: () => { try{ if(x.onIssued) x.onIssued(); }catch(e){} } }); }
/* 발급 대장의 «다시 인쇄» — 생활기록부 발급본(kind 'record')은 그때 내용 그대로 */
export const printIssued = (issue, no) => P.printIssued(issue, no);
const termYears = () => [...new Set((X.TERMS() || []).map(t => Number(t.year)).filter(Boolean))].sort((a, b) => b - a);
const years = () => { const s = new Set(termYears()); s.add(new Date().getFullYear()); return [...s].sort((a, b) => b - a); };
const canEdit = () => X.isSuper() || (CONF && CONF.roles.final === X.CU().uid);
const nameOf = u => { const s = X.STAFF().get(u); return s ? s.name : ''; };
const fmt = ms => { if(!ms) return ''; const d = new Date(ms); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const msOf = t => { try{ return t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : (+t || 0); }catch(e){ return 0; } };
const denied = e => /permission/i.test(String((e && e.code) || '') + String((e && e.message) || ''));
const errKo = e => denied(e) ? '권한이 없어요 (🔐 보안 규칙 v74를 게시했는지 확인해 주세요)' : ((e && e.message) || String(e));
const HS = () => highSecs(X.TERMS(), YEAR);

export function mount(root){
  css(); ROOT = root; P.leave();      // 탭을 떠났다 돌아오면 전체 번호는 다시 가린 채로 (기록 없이 다시 보이지 않게)
  if(!YEAR) YEAR = termYears()[0] || years()[0];      // 처음에는 나학평 학기가 있는 가장 늦은 학년도 (해가 바뀌어도 아직 진행 중인 학년도가 먼저 보이게)
  root.addEventListener('click', e => { if(e.target.closest('[data-rwopen],[data-rwpull],[data-rwreload],[data-rwback],[data-rwsel],[data-rwsave],[data-rwpass],[data-rwreturn],[data-rwreopen],[data-rwhist],[data-rwpulled],[data-rwusep],[data-rwuseo],[data-rwuse],[data-rwtools],[data-rwphdel]')) return void W.onClick(e); if(e.target.closest('[data-rcclose],[data-rcopen],[data-rcone],[data-rcre],[data-rcgo],[data-rcsync]')) return void K.onClick(e); if(e.target.closest('[data-rpgrade],[data-rpstu],[data-rpprint],[data-rpissue],[data-rpagain]')) return void P.onClick(e);
    const rs = e.target.closest('[data-rsopen]'); if(rs && !rs.disabled) return void S.openModal(rs.dataset.rsopen, () => { if(SUB === 'out') P.refreshFull(); }); onClick(e); });
  root.addEventListener('input', e => { W.onInput(e); });
  root.addEventListener('toggle', e => { const d = e.target.closest && e.target.closest('[data-rbdw]'); if(d && d.dataset.rbdw in DW) DW[d.dataset.rbdw] = d.open; }, true);
  root.addEventListener('change', e => { if(P.onChange(e)) return; if(e.target.matches('[data-rwphoto]')) return void W.onInput(e);      // 파일 고르기 — «input»이 오지 않는 기기도 있어 «change»에서도 받는다 (두 번 와도 한 번만 올림)
    if(e.target.matches('[data-rbyear]')){ if(K.busy() || P.busy() || W.busy()){ e.target.value = String(YEAR); return; } if(W.dirty()){ e.target.value = String(YEAR); X.toast('저장하지 않은 글이 있어요 — 먼저 저장해 주세요', 'err'); return; } YEAR = +e.target.value; CONF = null; LOGS = null; STATE = 'idle'; W.reset(); P.reset(); load(); } });
  if(STATE === 'idle') load(); else draw();
}
async function load(){
  const { fs, db, toast } = X; STATE = 'loading'; draw();
  const y = YEAR;
  try{ const sn = await fs.getDoc(fs.doc(db, 'recBookConfig', String(y))); if(y !== YEAR) return;
    CONF = sn.exists() ? normConf(sn.data(), y) : null; STATE = 'ready'; }
  catch(e){ if(y !== YEAR) return; CONF = null; STATE = denied(e) ? 'rule' : 'err'; if(STATE === 'err') toast('불러오지 못했어요 — ' + errKo(e), 'err'); }
  draw();
  if(STATE === 'ready' && CONF) loadLogs();
}
async function loadLogs(){
  const { fs, db } = X; const y = YEAR;
  try{ const q = await fs.getDocs(fs.query(fs.collection(db, 'recBookConfig', String(y), 'log'), fs.orderBy('at', 'desc'), fs.limit(40))); if(y !== YEAR) return;
    LOGS = []; q.forEach(d => { const v = d.data() || {}; LOGS.push({ at: msOf(v.at), byName: str(v.byName, 40), act: str(v.act, 20), text: str(v.text, 200) }); }); }
  catch(e){ if(y !== YEAR) return; LOGS = []; }
  if(SUB === 'sec' || SUB === 'who' || SUB === 'close') draw();      // 출력 탭은 기록이 와도 다시 그리지 않음 (미리보기가 깜박이지 않게)
}
function draw(){ const a = document.activeElement; const key = a && ROOT && ROOT.contains(a) ? ['rbmv', 'rbname', 'rbdel', 'rbback', 'rbpick', 'rbsub', 'rbedit', 'rwtools', 'rcclose', 'rcopen', 'rcone', 'rcre', 'rcsync', 'rpgrade', 'rpstu', 'rpprint', 'rpissue'].map(k => a.dataset[k] != null ? `[data-${k}="${a.dataset[k]}"]` + (a.dataset.d ? `[data-d="${a.dataset.d}"]` : '') : '').find(Boolean) : '';
  if(key) FKEY = key;      // 저장하는 동안 단추가 잠겨 초점이 풀려도, 끝난 뒤 같은 단추로 돌려놓음 (자판으로 이어 누를 수 있게)
  const k2 = key || ((!a || a === document.body) ? FKEY : '');
  draw0(); if(k2 && ROOT){ try{ const e = ROOT.querySelector(k2); if(e && !e.disabled){ e.focus(); if(!BUSY) FKEY = ''; } }catch(e){} } if(!BUSY && !k2) FKEY = ''; }
function draw0(){
  if(!ROOT || !ROOT.isConnected) return; const { esc } = X; const hs = HS();
  const nStu = hs.secs.reduce((a, s) => a + s.students.length, 0);
  if((SUB === 'close' || SUB === 'out') && !(CONF && canEdit())) SUB = 'stu';      // 이 학년도에서는 마감을 볼 수 없는 분 — 탭 표시와 내용이 어긋나지 않게 먼저 돌려놓음
  const sub = (k, icn, t, d, dis) => `<button class="rb-sub ${SUB === k ? 'on' : ''}" data-rbsub="${k}" ${dis || K.busy() || P.busy() || W.busy() ? 'disabled' : ''}><b>${ic(icn)} ${t}</b><small>${d}</small></button>`;
  const vis = CONF ? visible(CONF).length : 0, tr = CONF ? Object.keys(CONF.trash).length : 0;
  let h = `<div class="rb"><div class="rb-bar"><select class="rb-sel" data-rbyear aria-label="학년도" ${BUSY || K.busy() || P.busy() || W.busy() ? 'disabled' : ''}>${years().map(y => `<option value="${y}"${y === YEAR ? ' selected' : ''}>${y}학년도</option>`).join('')}</select>
    <span class="rb-ch gr auto">고등부 10 ~ 12학년</span>${CONF ? (canEdit() ? '' : '<span class="rb-ch gy auto">보기 전용</span>') : ''}<span class="sp"></span></div>`;
  if(STATE === 'loading') return void (ROOT.innerHTML = h + `<div class="rb-card"><div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div></div></div>`);
  if(STATE === 'rule') return void (ROOT.innerHTML = h + `<div class="rb-card"><div class="rb-empty">${ic('lock')}<b>🔐 보안 규칙 v72를 게시하면 열려요</b>생활기록부 설정을 아직 읽을 수 없어요<button class="btn" data-rbreload>다시 불러오기</button></div></div></div>`);
  if(STATE === 'err') return void (ROOT.innerHTML = h + `<div class="rb-card"><div class="rb-empty">${ic('wifi_off')}불러오지 못했어요<button class="btn" data-rbreload>다시 불러오기</button></div></div></div>`);
  if(!CONF){
    h += `<div class="rb-card"><div class="rb-empty">${ic('menu_book')}<b>${YEAR}학년도 생활기록부가 아직 열리지 않았어요</b>
      ${hs.term ? `고등부 ${hs.secs.length}개 반 · 학생 ${nStu}명` : '이 학년도의 나학평 학기가 없어요 — 반 · 담임은 나중에 채워져요'}
      ${X.MEMBER() ? `<button class="btn g" data-rbopen ${BUSY ? 'disabled' : ''}>${ic('add_circle')} ${YEAR}학년도 열기</button>` : ''}
      <small>항목 순서 · 이름은 지난 학년도 것을 이어받고, 담당자는 나학평 검토 순서에서 가져와요</small></div></div></div>`;
    return void (ROOT.innerHTML = h);
  }
  h += `<div class="rb-subs">${sub('stu', 'groups', '학생 · 작성', `${nStu}명`)}${sub('sec', 'list_alt', '항목 구성', `${vis}개 · 휴지통 ${tr}`)}${sub('who', 'badge', '담당자', CONF.roles.final ? '정해짐' : '설정 필요')}${sub('close', 'lock_clock', '마감', canEdit() ? K.stateLine(CONF) : '최종 담당만', !canEdit())}${sub('out', 'print', '출력', canEdit() ? 'A4 · 학생별' : '최종 담당만', !canEdit())}</div>`;
  h += SUB === 'stu' ? W.html(hs) : SUB === 'who' ? whoHTML(hs) : SUB === 'close' ? K.html(hs) : SUB === 'out' ? P.html(hs) : secHTML();
  ROOT.innerHTML = h + '</div>'; void esc; if(SUB === 'out') P.afterDraw();
}
function secHTML(){
  const { esc } = X; const vis = visible(CONF); const lock = K.anyClosed(CONF); const ed = canEdit() && !lock; const dis = ed && !BUSY ? '' : 'disabled'; const E = ed && EDITSEC;      // v287 마감된 학년이 있으면 항목 구성은 잠김 (다시 연 뒤에 고침)
  let h = `<div class="rb-card"><div class="rb-h">${ic('list_alt')} 항목 구성 <small>이 순서대로 나와요</small><span class="sp"></span>${lock ? '<span class="rb-ch gr auto">마감된 학년이 있어 잠김</span>' : ''}${ed ? `<button class="btn sm ${E ? 'g' : ''}" data-rbedit>${ic(E ? 'check' : 'edit')} ${E ? '고치기 끝' : '고치기'}</button>` : ''}</div>
    ${vis.map((s, i) => `<div class="rb-row ${E ? 'ed' : ''}"><span class="rb-no">${i + 1}</span><div class="rb-nm" title="${esc(s.name)}">${esc(s.name)}</div><span class="rb-ch ${SRC[s.src][1]}">${SRC[s.src][0]}</span>
      ${E ? `<div class="rb-act"><button class="btn sm" data-rbmv="${s.k}" data-d="-1" aria-label="위로" title="위로" ${i ? dis : 'disabled'}>↑</button><button class="btn sm" data-rbmv="${s.k}" data-d="1" aria-label="아래로" title="아래로" ${i < vis.length - 1 ? dis : 'disabled'}>↓</button><button class="btn sm" data-rbname="${s.k}" ${dis}>이름</button><button class="btn sm r" data-rbdel="${s.k}" title="${s.fixed ? '늘 들어가는 항목이에요' : '이번 연도에서 빼기'}" ${s.fixed ? 'disabled' : dis}>빼기</button></div>` : ''}</div>`).join('')}</div>`;
  const T = CONF.sections.filter(s => CONF.trash[s.k]);
  h += dw('trash', 'delete', '휴지통 보관함', `${T.length}개`, T.length ? T.map(s => { const t = CONF.trash[s.k]; return `<div class="rb-tr"><div><b>${esc(s.name)}</b></div><div title="${esc(t.why)}">${esc(t.byName || '')} · ${esc(fmt(t.at))}${t.why ? ' · ' + esc(t.why) : ''}</div><button class="btn sm" data-rbback="${s.k}" ${dis}>되살리기</button></div>`; }).join('') : `<div class="rb-empty">${ic('inventory_2')}뺀 항목이 없어요</div>`);
  return h + logHTML();
}
function whoHTML(hs){
  const { esc } = X; const R = CONF.roles; const ed = canEdit(); const dis = ed && !BUSY ? '' : 'disabled';
  const P = u => `<span class="rb-p">${esc(nameOf(u) || '(퇴직 · 없는 계정)')}</span>`, NO = '<span class="rb-p no">미정</span>';
  let h = `<div class="rb-card"><div class="rb-h">${ic('badge')} 단계별 담당자 <small>과목 선생님 → 담임 → 검토 → 최종</small><span class="sp"></span><button class="btn sm" data-rbcopy title="나학평 검토 순서에서 가져오기" ${hs.term ? dis : 'disabled'}>${ic('download')} 나학평에서</button></div>
    <div class="rb-who"><b>최종 담당 (1명)</b><div>${R.final ? P(R.final) : NO}</div><button class="btn sm" data-rbpick="final" ${X.isSuper() && !BUSY ? '' : 'disabled'}>고르기</button></div>
    <div class="rb-who"><b>검토 선생님</b><div>${R.reviewers.length ? R.reviewers.map(P).join('') : NO}</div><button class="btn sm" data-rbpick="reviewers" ${dis}>고르기</button></div>
    ${hs.secs.map(s => `<div class="rb-who"><b>담임 — ${esc(s.name)}</b><div>${R.homeroom[s.id] ? P(R.homeroom[s.id]) : NO}</div><button class="btn sm" data-rbpick="hr:${esc(s.id)}" ${dis}>고르기</button></div>`).join('')}
    ${hs.secs.length ? '' : `<div class="rb-empty">${ic('school')}이 학년도의 고등부 반이 없어 담임 칸이 비어 있어요</div>`}</div>
`;
  h += dw('info', 'info', '설명', '3가지', `<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="rb-ch gy auto">과목 선생님은 가져올 때 저절로 정해져요</span><span class="rb-ch gy auto">최종 담당은 수퍼관리자가 정해요</span><span class="rb-ch gr auto">맡은 분은 «생활기록부» 탭만 열려요</span></div>`);
  return h + logHTML();
}
function logHTML(){
  const { esc } = X;
  return dw('log', 'history', '바꾼 기록', LOGS == null ? '…' : LOGS.length >= 40 ? '최근 40개' : `${LOGS.length}개`, LOGS == null ? `<div class="rb-empty">${ic('hourglass_top')}불러오는 중…</div>` : LOGS.length ? LOGS.map(l => `<div class="rb-log"><div>${esc(fmt(l.at))}</div><div><b>${esc(l.byName)}</b></div><div title="${esc(l.text)}">${esc(l.text)}</div></div>`).join('') : `<div class="rb-empty">${ic('history')}아직 기록이 없어요</div>`);
}
/* 저장 — 서버의 지금 번호가 내가 읽은 번호와 같을 때만 (아니면 새로 불러옴) · 기록 한 줄을 같은 묶음으로 */
async function save(make, text, act, quiet){
  const { fs, db, toast, CU } = X; if(BUSY || !CONF) return false; if(!canEdit()){ toast('고칠 수 있는 분은 수퍼관리자 · 최종 담당이에요', 'err'); return false; }
  const base = CONF.rev; BUSY = true; draw(); const y = YEAR; const ref = fs.doc(db, 'recBookConfig', String(y)); let next = null, stale = false, wrote = false;
  try{
    await fs.runTransaction(db, async tx => {
      const sn = await tx.get(ref); if(!sn.exists()) throw new Error('설정 문서가 없어요');
      const raw = sn.data() || {}; const cur = normConf(raw, y);
      if(cur.rev !== base){ stale = true; next = cur; return; }
      const made = make(cur); if(!made){ next = cur; return; }
      next = normConf(Object.assign({}, cur, made), y); next.rev = cur.rev + 1;
      const out = plainConf(next);      // 이번에 바꾸지 않은 항목 구성 · 휴지통은 읽은 그대로 (마감된 학년이 있으면 규칙이 «그대로»인지 봄 — 다듬다가 달라지지 않게)
      if(!('sections' in made) && Array.isArray(raw.sections)) out.sections = raw.sections; if(!('trash' in made) && raw.trash && typeof raw.trash === 'object') out.trash = raw.trash;
      tx.set(ref, Object.assign(out, { rev: next.rev, upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40) }));
      tx.set(fs.doc(fs.collection(db, 'recBookConfig', String(y), 'log')), { at: fs.serverTimestamp(), by: CU().uid, byName: str(CU().name, 40), act: str(act, 20), text: str(text, 200), rev: next.rev }); wrote = true;
    });
    if(y === YEAR && next) CONF = next;
    if(stale){ if(!quiet) toast('다른 분이 먼저 고쳤어요 — 새로 불러왔어요. 다시 해 주세요', 'err'); } else if(!wrote){ if(!quiet) toast('바뀐 것이 없어요'); } else { if(!quiet) toast('저장했어요 ✓'); if(act === 'roles') W.syncPeople(next); if(y === YEAR){ LOGS = null; loadLogs(); } }
    return !stale && wrote;
  }catch(e){ toast('저장하지 못했어요 — ' + errKo(e), 'err'); return false; }
  finally{ BUSY = false; draw(); }
}
function promptText(title, label, value, okLabel, need){
  const { modal, esc, toast } = X;
  return new Promise(res => { const m = modal(`<h3>${title}</h3><div class="hint">${label}</div><input class="rb-in" data-rbv maxlength="200" value="${esc(value || '')}" style="margin:10px 0"><div class="mact"><button class="btn" data-n>닫기</button><button class="btn g" data-y>${esc(okLabel || '확인')}</button></div>`);
    const inp = m.box.querySelector('[data-rbv]'); setTimeout(() => inp.focus(), 30); let done = false; const fin = v => { if(done) return; done = true; m.close(); res(v); };
    m.box.querySelector('[data-n]').onclick = () => fin(null); m.box.parentNode.querySelector('.mbk').onclick = () => fin(null);
    const ok = () => { const v = inp.value.trim(); if(need && !v){ toast(need, 'err'); return; } fin(v); };
    m.box.querySelector('[data-y]').onclick = ok; inp.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing) ok(); }); });
}
function pickStaff(title, hint, sel, multi){
  const { modal, esc, STAFF } = X;
  const L = [...STAFF()].filter(([, v]) => (v.orgs || []).includes('daniel')).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko'));
  const have = new Set(L.map(([u]) => u)); sel.filter(u => u && !have.has(u)).forEach(u => L.unshift([u, { name: (nameOf(u) || '없는 계정') + ' (명단 밖)' }]));      // 지금 정해진 분이 목록에 없어도 보이게 — 모르고 빠뜨리지 않게
  return new Promise(res => { const m = modal(`<h3>${title}</h3><div class="hint">${hint}</div><div class="rb-pick">${L.map(([u, v]) => `<label><input type="${multi ? 'checkbox' : 'radio'}" name="rbp" value="${esc(u)}"${sel.includes(u) ? ' checked' : ''}> <span>${esc(v.name)}</span></label>`).join('') || '<div class="rb-empty">교직원이 없어요</div>'}</div>
      <div class="mact"><button class="btn" data-n>닫기</button>${multi ? '' : '<button class="btn" data-c>비우기</button>'}<button class="btn g" data-y>고르기</button></div>`);
    let done = false; const fin = v => { if(done) return; done = true; m.close(); res(v); };
    m.box.querySelector('[data-n]').onclick = () => fin(null); m.box.parentNode.querySelector('.mbk').onclick = () => fin(null);
    const c = m.box.querySelector('[data-c]'); if(c) c.onclick = () => fin([]);
    m.box.querySelector('[data-y]').onclick = () => { const v = [...m.box.querySelectorAll('input:checked')].map(i => i.value).slice(0, 20); if(!multi && !v.length){ X.toast('한 분을 골라 주세요 (비우려면 «비우기»)', 'err'); return; } fin(v); }; });
}
async function openYear(){
  const { fs, db, toast, CU, ask } = X; if(BUSY) return; const y = YEAR; const hs = HS();
  if(!(await ask(`${y}학년도 생활기록부 열기`, `항목 구성과 담당자 설정을 만들어요.<br>· 고등부 ${hs.secs.length}개 반 · 담당자는 나학평 검토 순서에서 가져옴${X.isSuper() ? '' : ' (최종 담당은 수퍼관리자가 정해요)'}<br>· 항목 순서 · 이름은 지난 학년도 것을 이어받고, 뺀 항목은 모두 다시 넣은 채로 시작<br>· 학생 자료는 아직 만들지 않아요 (가져오기는 다음 단계)`, '열기'))) return;
  BUSY = true; draw();
  try{
    let prev = null; try{ const p = await fs.getDoc(fs.doc(db, 'recBookConfig', String(y - 1))); if(p.exists()) prev = normConf(p.data(), y - 1); }catch(e){}
    const ref = fs.doc(db, 'recBookConfig', String(y)); let made = null;
    await fs.runTransaction(db, async tx => {
      const sn = await tx.get(ref); if(sn.exists()){ made = normConf(sn.data(), y); return; }
      const r0 = rolesFromTerm(hs.term, hs.secs); if(!X.isSuper()) r0.final = '';      // 최종 담당은 수퍼관리자만 정함 (규칙 v72)
      made = normConf({ sections: prev ? prev.sections : defaultSections(), trash: {}, roles: r0 }, y); made.rev = 1;      // 휴지통은 이어받지 않음 — «이번 연도에서 빼기»는 그해에만
      tx.set(ref, Object.assign(plainConf(made), { rev: 1, upAt: fs.serverTimestamp(), upBy: CU().uid, upByName: str(CU().name, 40) }));
      tx.set(fs.doc(fs.collection(db, 'recBookConfig', String(y), 'log')), { at: fs.serverTimestamp(), by: CU().uid, byName: str(CU().name, 40), act: 'open', text: `${y}학년도 열기${prev ? ' — 지난 학년도 항목 순서 · 이름을 이어받음' : ''}`, rev: 1 });
    });
    if(made) W.syncPeople(made);
    if(y === YEAR){ CONF = made; STATE = 'ready'; SUB = 'sec'; LOGS = null; loadLogs(); } toast(`${y}학년도를 열었어요 ✓`);
  }catch(e){ toast('열지 못했어요 — ' + errKo(e), 'err'); }
  finally{ BUSY = false; draw(); }
}
async function onClick(e){
  const t = e.target.closest('[data-rbedit],[data-rbsub],[data-rbopen],[data-rbreload],[data-rbmv],[data-rbname],[data-rbdel],[data-rbback],[data-rbpick],[data-rbcopy]'); if(!t || t.disabled) return;
  const d = t.dataset; const { CU, ask } = X;
  if(d.rbsub){ if(SUB === 'out' && d.rbsub !== 'out') P.leave(); SUB = d.rbsub; return draw(); }
  if('rbopen' in d) return openYear();
  if('rbedit' in d){ EDITSEC = !EDITSEC; return draw(); }
  if('rbreload' in d) return load();
  if(!CONF) return;
  const secOf = k => CONF.sections.find(s => s.k === k);
  if((d.rbmv || d.rbname || d.rbdel || d.rbback) && K.anyClosed(CONF)){ X.toast('마감된 학년이 있어요 — 다시 연 뒤에 고칠 수 있어요', 'err'); return; }
  if(d.rbmv){ const s = secOf(d.rbmv); const dir = +d.d; return save(cur => { const out = move(cur, d.rbmv, dir); return out ? { sections: out } : null; }, `순서 — «${s ? s.name : ''}»을 ${dir < 0 ? '위로' : '아래로'}`, 'move'); }
  if(d.rbname){ const s = secOf(d.rbname); if(!s) return; const v = await promptText('이름 고치기', `${YEAR}학년도에만 적용돼요 · 60자까지`, s.name, '저장', '이름을 적어 주세요'); if(v == null || v === s.name) return;
    return save(cur => ({ sections: cur.sections.map(x => x.k === s.k ? Object.assign({}, x, { name: v.slice(0, 60) }) : x) }), `이름 — «${s.name}» → «${v.slice(0, 60)}»`, 'name'); }
  if(d.rbdel){ const s = secOf(d.rbdel); if(!s || s.fixed) return; const why = await promptText('이번 연도에서 빼기', `«${X.esc(s.name)}»을 ${YEAR}학년도 전체에서 빼요 · 휴지통 보관함에서 되살릴 수 있어요 · 까닭`, '', '빼기', '까닭을 적어 주세요'); if(why == null) return;
    return save(cur => cur.trash[s.k] ? null : { trash: Object.assign({}, cur.trash, { [s.k]: { by: CU().uid, byName: str(CU().name, 40), at: Date.now(), why } }) }, `빼기 — «${s.name}» · ${why}`, 'trash'); }
  if(d.rbback){ const s = secOf(d.rbback); if(!s) return; if(!(await ask('되살리기', `«${X.esc(s.name)}»을 다시 넣어요. 적혀 있던 글 · 단계는 그대로 돌아와요.`, '되살리기'))) return;
    return save(cur => { if(!cur.trash[s.k]) return null; const tr = Object.assign({}, cur.trash); delete tr[s.k]; return { trash: tr }; }, `되살리기 — «${s.name}»`, 'restore'); }
  if('rbcopy' in d){ const hs = HS(); if(!hs.term) return; const r = rolesFromTerm(hs.term, hs.secs);
    if(!(await ask('나학평 검토 순서에서 가져오기', `지금 정한 담당자를 나학평 설정으로 바꿔요.<br>· 최종 담당: ${X.esc(nameOf(r.final) || '미정')}${X.isSuper() ? '' : ' (수퍼관리자만 바꿀 수 있어 그대로 둬요)'}<br>· 검토 ${r.reviewers.length}명 · 담임 ${Object.keys(r.homeroom).length}개 반`, '가져오기'))) return;
    return save(cur => ({ roles: { final: X.isSuper() ? r.final : cur.roles.final, reviewers: r.reviewers, homeroom: r.homeroom } }), '담당자 — 나학평 검토 순서에서 가져옴', 'roles'); }
  if(d.rbpick){ const R = CONF.roles; const k = d.rbpick;
    if(k === 'final'){ if(!X.isSuper()) return; const v = await pickStaff('최종 담당 고르기', '마지막에 확정 · 마감하는 한 분', R.final ? [R.final] : [], false); if(v == null) return;
      return save(cur => ({ roles: Object.assign({}, cur.roles, { final: v[0] || '' }) }), `최종 담당 — ${nameOf(v[0]) || '미정'}`, 'roles'); }
    if(k === 'reviewers'){ const v = await pickStaff('검토 선생님 고르기', '담임 다음에 읽고 고치는 분 (여럿)', R.reviewers, true); if(v == null) return;
      return save(cur => ({ roles: Object.assign({}, cur.roles, { reviewers: v }) }), `검토 선생님 — ${v.map(nameOf).filter(Boolean).join(' · ') || '없음'}`, 'roles'); }
    if(k.startsWith('hr:')){ const id = k.slice(3); const sec = HS().secs.find(s => s.id === id); if(!sec) return; const v = await pickStaff(`담임 고르기 — ${X.esc(sec.name)}`, '이 반 학생의 생활기록부를 채우는 분', R.homeroom[id] ? [R.homeroom[id]] : [], false); if(v == null) return;
      return save(cur => { const hr = Object.assign({}, cur.roles.homeroom); if(v[0]) hr[id] = v[0]; else delete hr[id]; return { roles: Object.assign({}, cur.roles, { homeroom: hr }) }; }, `담임 — ${sec.name}: ${nameOf(v[0]) || '미정'}`, 'roles'); }
  }
}
