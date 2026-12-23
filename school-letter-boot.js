/* 📰 school-letter-boot.js (v300) — 섀도 상자를 만들고 꾸밈을 넣는 곳 (선생님 화면 · 학부모 화면이 함께 씀)
   · 꾸밈(school-letter.css) 가운데 «2. 종이» 부분은 따로 떼어, 배포할 때 통신문과 함께 굳힌다
   · 그루터기 선교원은 같은 모양에 로고 잎의 연한 녹색 계열로 */
const JH = [['#1E3932', '#2E4A1F'], ['#00704A', '#4A7431'], ['#E4F0EB', '#EFF6E8'], ['#BFE0D3', '#D3E6C2'], ['#12352B', '#22380F'], ['#C9D8D2', '#D5E0CB'], ['#B9CBC4', '#C6D4BA'], ['#BFD0CA', '#CAD7BF'], ['#9DBBB0', '#B0C79C'], ['#DCEAE7', '#E6EFDD'], ['#D4E9E2', '#E0EDD3'], ['#EEF5F2', '#F3F8EE'], ['#DDE8E3', '#E4EDDC'], ['#DCEBE4', '#E6F0DC'], ['#33463F', '#3A4A30'], ['#4A5D56', '#4F5E45']];
export const tint = (c, org) => org === 'jihyebit' ? JH.reduce((s, [a, b]) => s.split(a).join(b), c) : c;
let raw = null;
export async function css(){ return raw || (raw = fetch('school-letter.css?v=300').then(r => { if(!r.ok) throw new Error('꾸밈을 받지 못했습니다'); return r.text(); }).catch(e => { raw = null; throw e; })); }
export async function box(host, org){
  const c = tint(await css(), org), cut = c.split('───────── 2. 종이'); if(cut.length !== 2) throw new Error('꾸밈 파일이 맞지 않습니다');
  const sec = cut[1].split('*/').slice(1).join('*/').split('/* ───────── 3.')[0].replace(/#ms\{[^}]*\}/, '');
  const paper = '*{box-sizing:border-box}h3,p{margin:0}svg{flex:none}' + sec;
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${c}</style><div id="sl"><div id="app"></div></div>`;
  let mh = document.getElementById('sl-ms'); if(!mh){ mh = document.createElement('div'); mh.id = 'sl-ms'; mh.setAttribute('aria-hidden', 'true'); document.body.append(mh); }
  const ms = mh.shadowRoot || mh.attachShadow({ mode: 'open' }); ms.innerHTML = `<style>${c}</style><div id="ms"></div>`;      // 쪽 크기를 재는 곳은 «큰 글자 보기»(zoom) 바깥에 둔다
  if(!document.getElementById('sl-pr')){ const p = document.createElement('div'); p.id = 'sl-pr'; document.body.append(p); }
  document.body.classList.add('sl-on');
  return { root, ms, paper };
}
