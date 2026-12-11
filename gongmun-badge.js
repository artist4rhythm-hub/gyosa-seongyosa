/* ═══════════════════════════════════════════════
   📮 v270 gongmun-badge.js — 공문함 (badges.js 가 불러 씀)
   · 사이드바에 «공문함»을 보일지 확인해 이 기기에 기억 (gyosa_gm) — 명단(gongmunConfig/main)은 보는 분 · 수퍼관리자만 읽을 수 있어서, 못 읽으면 보는 분이 아님
   · 확인은 10분에 한 번 · 뱃지 = 최근 공문 중 내가 아직 안 읽은 것
   ═══════════════════════════════════════════════ */
import { doc, getDoc, collection, getDocs, query, orderBy, limit } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const KEY = 'gyosa_gm', EVERY = 10 * 60 * 1000;
function readState(uid){ try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.uid === uid ? j : null; } catch(e){ return null; } }
function writeState(uid, s){ try { localStorage.setItem(KEY, JSON.stringify({ uid, s, at: Date.now() })); } catch(e){} }
export async function badgeFor(db, uid, me){
  let s;
  if(me && me.role === 'super') s = 'm';
  else {
    const st = readState(uid);
    if(st && Date.now() - (st.at || 0) < EVERY) s = st.s || '';
    else {
      s = '';
      try { const c = await getDoc(doc(db, 'gongmunConfig', 'main')); if(c.exists() && (c.data().uids || []).includes(uid)) s = 'm'; } catch(e){}
    }
  }
  const prev = readState(uid);
  if(!prev || prev.s !== s || Date.now() - (prev.at || 0) >= EVERY) writeState(uid, s);
  if(!s) return 0;
  let n = 0;
  try {
    const q = await getDocs(query(collection(db, 'gongmun'), orderBy('createdAt', 'desc'), limit(50)));
    q.forEach(d => { const g = d.data(); if(!((g.reads || {})[uid])) n++; });
  } catch(e){}
  return n;
}
