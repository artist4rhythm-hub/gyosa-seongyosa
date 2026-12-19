/* ═══════════════════════════════════════════════
   🎓 v274 rec-badge.js — 생활기록부 · 성적 증명 (badges.js 가 불러 씀)
   · 사이드바에 메뉴를 보일지 확인해 이 기기에 기억 (gyosa_rec) — 담당자 명단(recConfig/main)은 담당자 · 수퍼관리자만 읽을 수 있어서, 못 읽으면 담당자가 아님
   · 확인은 10분에 한 번 · 숫자 뱃지는 없음
   ═══════════════════════════════════════════════ */
import { doc, getDoc, getDocs, collection, query, where, limit } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const KEY = 'gyosa_rec', EVERY = 10 * 60 * 1000;
function readState(uid){ try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.uid === uid ? j : null; } catch(e){ return null; } }
function writeState(uid, s){ try { localStorage.setItem(KEY, JSON.stringify({ uid, s, at: Date.now() })); } catch(e){} }
export async function check(db, uid, me){
  if(me && me.role === 'super') return 'm';
  const st = readState(uid);
  if(st && Date.now() - (st.at || 0) < EVERY) return st.s || '';
  let s = '';
  try { const c = await getDoc(doc(db, 'recConfig', 'main')); if(c.exists() && (c.data().uids || []).includes(uid)) s = 'm'; } catch(e){}
  // 📘 v285 담당자가 아니어도 생활기록부에서 맡은 일(최종 · 검토 · 담임 · 과목 선생님)이 있으면 메뉴가 보임
  if(!s){ try { const q = await getDocs(query(collection(db, 'recBookPeople'), where('uids', 'array-contains', uid), limit(1))); if(!q.empty) s = 'm'; } catch(e){} }
  writeState(uid, s);
  return s;
}
