/* 📣 v252 잔디(JANDI) 알림 — 일반 회의록을 처음 게시할 때 · 안건이 올라올 때, 기관별 대화방으로 요약과 바로가기를 보낸다.
   · 🔒 주임 회의록(org 'lead' · ?book=lead)은 어떤 경우에도 보내지 않는다 (build · send 양쪽에서 막음)
   · 잔디 웹훅 주소는 사이트 · DB 어디에도 두지 않는다 — 현우님의 Google Apps Script(중계)의 «스크립트 속성»에만.
     사이트는 중계 주소(url)와 확인 열쇠(key)만 알고(minutesConfig/jandi · 교직원만 읽음), 방 이름(기관 id)만 보낸다.
   · 보내기는 덤 — 실패해도 게시 · 안건 올리기는 그대로 끝난다 (던지지 않음) */
export const ORGS = ['daniel', 'jihyebit', 'da'];
const RELAY_RE = /^https:\/\/script\.google\.com\/(a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]{20,}\/exec$/;   // 학교 Workspace 계정 배포(/a/macros/도메인/) 포함
export const okUrl = u => RELAY_RE.test(String(u || '').trim());
const cut = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const nolink = s => String(s == null ? '' : s).replace(/\]\(/g, '] (');   // 카드 글 안에 [글](주소) 링크가 생기지 않게
const md = s => String(s == null ? '' : s).replace(/([\[\]()*_~`])/g, ' ').replace(/\s+/g, ' ').trim();   // 잔디 마크다운 글자를 빼서 링크 · 굵게가 깨지지 않게

/* 설정 정리 — 모르는 칸은 버리고, 주임(lead)은 켤 수 없다 */
export function cleanCfg(x){
  x = x || {};
  const flags = o => Object.fromEntries(ORGS.map(k => [k, !!(o && o[k])]));
  return { url: okUrl(x.url) ? String(x.url).trim() : '', key: String(x.key || '').trim().slice(0, 80), pub: flags(x.pub), ag: flags(x.ag) };
}
export const ready = (cfg, org, kind) => !!(cfg && cfg.url && cfg.key && ORGS.includes(org) && cfg[kind] && cfg[kind][org]);

/* 회의록 한 편 → 잔디 글. C = minutes-core (textOf · fmtMDY · titleOf · MORG) */
export function buildPub(C, m, id, base, o){
  if(!m || m.org === 'lead' || !ORGS.includes(m.org)) return null;
  const tx = h => C.textOf(h || '');
  const link = base + 'minutes.html?m=' + encodeURIComponent(id);
  const what = o && o.edited ? '회의록을 고쳤어요' : o && o.again ? '회의록 (다시 알림)' : '회의록이 올라왔어요';      // 📣 v266
  const head = `${o && o.edited ? '✏️' : '📝'} [${C.MORG[m.org] || ''}] ${C.fmtMDY(m.date)} ${cut(md(C.titleOf(m)), 120)} ${what}`;
  const info = [];
  const topics = (m.topics || []).slice(0, 12);
  topics.forEach((t, i) => {
    if(t.xl){ info.push({ title: `${i + 1}. (주임 회의록에서 가져온 주제)`, description: '회의록에서 확인해 주세요' }); return; }   // 🔒 주임 회의록에서 가져온 주제는 제목 · 내용을 싣지 않음
    const L = [];
    (t.dec || []).slice(0, 8).forEach(d => { const s = cut(tx(d.h), 200); if(s) L.push('✅ ' + s); });
    (t.tasks || []).slice(0, 8).forEach(k => {
      const s = cut(tx(k.h), 160); if(!s) return;
      const who = (k.uids || []).map(u => (k.names || {})[u]).filter(Boolean).join(', ');
      L.push('📌 ' + s + (who ? ' — ' + who : '') + (k.due ? ' (~' + String(k.due).slice(5).replace('-', '/') + ')' : ''));
    });
    let ds = L.length ? L.join('\n') : '(결정 · 임무 없음)'; if(ds.length > 1300) ds = ds.slice(0, 1299) + '…';   // 중계는 카드마다 1,500자까지
    info.push({ title: nolink(cut(`${i + 1}. ${t.title || '(제목 없음)'}`, 120)), description: nolink(ds) });
  });
  if((m.topics || []).length > topics.length) info.push({ title: `… 그 밖에 주제 ${(m.topics || []).length - topics.length}개`, description: '회의록에서 확인해 주세요' });
  /* 잔디는 5,000자까지 보여 준다 — 넘치면 뒤에서부터 줄임 */
  let n = head.length + link.length + 60; const keep = [];
  for(const c of info){ n += c.title.length + c.description.length + 4; if(n > 4200){ keep.push({ title: '… 이어지는 내용은 회의록에서', description: ' ' }); break; } keep.push(c); }
  return { room: m.org, body: `${head}${m.writerName ? ' · 작성 ' + cut(md(m.writerName), 40) : ''}\n[회의록 열기](${link})`, color: '#2563EB', info: keep };
}
export function buildAgenda(C, a, base){
  if(!a || a.org === 'lead' || !ORGS.includes(a.org)) return null;
  const link = base + 'minutes.html?agenda=1';
  return { room: a.org, body: `📮 [${C.MORG[a.org] || ''}] 회의 안건이 올라왔어요 · ${cut(md(a.byName || a.name || ''), 40)}\n[안건 보기](${link})`, color: '#F59E0B',
    info: [{ title: nolink(cut((a.type ? '[' + a.type + '] ' : '') + (a.title || ''), 150)), description: nolink(cut(a.desc || '', 600)) || ' ' }] };
}
export const buildTest = (C, org, name) => ORGS.includes(org) ? { room: org, body: `🔔 [${C.MORG[org] || ''}] 교사 선교사 회의록 알림 시험이에요 · ${md(name || '')}`, color: '#10B981',
  info: [{ title: '이 글이 보이면 연결된 거예요', description: '회의록을 게시하거나 안건이 올라오면 이 방에 요약과 바로가기가 올라와요.' }] } : null;

/* 중계로 보냄 — text/plain 이라 미리 묻기(preflight) 없이 간다. 답을 읽을 수 있으면 'ok' / 까닭, 못 읽으면 'sent?' */
export async function send(cfg, msg){
  if(!msg || !cfg || !okUrl(cfg.url) || !cfg.key || msg.room === 'lead' || !ORGS.includes(msg.room)) return 'skip';
  const body = JSON.stringify({ key: cfg.key, room: msg.room, body: String(msg.body || '').slice(0, 1500), color: msg.color || '', info: (msg.info || []).slice(0, 14) });
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 9000);
  try{
    const r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', credentials: 'omit', keepalive: true, signal: ctl.signal });
    const t = (await r.text()).trim().slice(0, 40);
    return /^(ok|no-key|no-room|bad|jandi-\d+)$/.test(t) ? t : (r.ok ? 'sent?' : 'http-' + r.status);
  }catch(e){ return e && e.name === 'AbortError' ? 'timeout' : 'net'; }
  finally{ clearTimeout(tm); }
}
export const WHY = { ok: '보냈어요 ✓', 'no-key': '확인 열쇠가 중계에 적은 것과 달라요', 'no-room': '중계에 이 기관의 잔디 주소(HOOK_…)가 없어요', bad: '중계가 내용을 읽지 못했어요',
  'sent?': '보냈지만 답을 확인하지 못했어요 — 잔디 방을 봐 주세요', timeout: '중계가 답하지 않아요 (9초)', net: '중계에 닿지 못했어요 — 주소 · 배포 «액세스: 모든 사용자»를 확인해 주세요', skip: '설정이 비어 있어요' };
export const why = r => WHY[r] || (/^jandi-/.test(r) ? `잔디가 받지 않았어요 (${r.slice(6)}) — 웹훅 주소를 확인해 주세요` : `보내지 못했어요 (${r})`);
