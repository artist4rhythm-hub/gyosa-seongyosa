/* ── 학적 기록 (과정별) — 초등 · 중등 · 고등을 다닌 기록 ──
   학생 문서  stages : { e:{…}, m:{…}, h:{…} }   (다니지 않은 과정은 열쇠가 없다)
     한 과정 = { in:'admit' 입학 | 'transfer' 편입, inDate:'YYYY-MM-DD'|'', out:'' 아직 | 'done' 수료(초등) | 'grad' 졸업(중등 · 고등), outDate:'YYYY-MM-DD'|'' }
   과정     초등 1~5학년 (입학 · 편입 → 수료) · 중등 6~9학년 (6학년이 신입 · 편입은 7학년까지 → 졸업) · 고등 10~12학년 (입학만 · 중등 졸업자만 → 졸업)
   · 입학일 · 편입일 · 자퇴일 · 재적 상태(status)의 뜻은 바꾸지 않는다 — 출석부 · 반편성 · 학부모 사이트가 그 값을 쓴다
   · 초등만 수료하고 떠난 학생 = status 'grad' + 초등 수료 + 중등 · 고등 기록 없음 → 학생관리에서 «수료»로 보여 준다 */
(function(){
  const STAGES = [
    { k: 'e', name: '초등', g0: 1, g1: 5, ins: ['admit', 'transfer'], out: 'done', outKo: '수료' },
    { k: 'm', name: '중등', g0: 6, g1: 9, ins: ['admit', 'transfer'], out: 'grad', outKo: '졸업', transferMax: 7 },
    { k: 'h', name: '고등', g0: 10, g1: 12, ins: ['admit'], out: 'grad', outKo: '졸업' },
  ];
  const IN_KO = { admit: '입학', transfer: '편입' };
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const byKey = k => STAGES.find(x => x.k === k);
  /* 그날의 학년 — 3월에 새 학년 (1 · 2월은 앞 학년도) · 그 해 − 태어난 해 − 6 */
  function gradeAt(birth, ds){
    if(!isDate(birth) || !isDate(ds)) return null;
    const y = Number(ds.slice(0, 4)), m = Number(ds.slice(5, 7));
    return (m >= 3 ? y : y - 1) - Number(birth.slice(0, 4)) - 6;
  }
  /* 들어온 날의 학년 — 1 · 2월에 들어오면 곧 시작하는 새 학년으로 본다 (2월 말 입학 = 3월 새 학년 신입) */
  function entryGrade(birth, ds){ const g = gradeAt(birth, ds); return g == null ? null : (Number(ds.slice(5, 7)) <= 2 ? g + 1 : g); }
  /* 떠난 날의 학년 — 3월 첫 열흘 안에 떠났으면 앞 학년도를 마친 것으로 본다 */
  function leaveGrade(birth, ds){ const g = gradeAt(birth, ds); return g == null ? null : (Number(ds.slice(5, 7)) === 3 && Number(ds.slice(8, 10)) <= 10 ? g - 1 : g); }
  const stageOfGrade = g => (g == null ? null : STAGES.find(x => g >= x.g0 && g <= x.g1) || null);
  /* 쓸 수 있는 모양으로 — 이상한 값은 버린다 */
  function clean(st){
    const out = {}; if(!st || typeof st !== 'object') return out;
    STAGES.forEach(S => { const v = st[S.k]; if(!v || typeof v !== 'object' || !S.ins.includes(v.in)) return;
      const o = { in: v.in, inDate: isDate(v.inDate) ? v.inDate : '', out: v.out === S.out ? S.out : '', outDate: '' };
      if(o.out && isDate(v.outDate)) o.outDate = v.outDate;
      out[S.k] = o; });
    return out;
  }
  const has = st => Object.keys(clean(st)).length > 0;
  /* 저장할 때 알려 줄 것들 (막지는 않는다 — 예외 학생이 있을 수 있어서) */
  function check(st, birth){
    const c = clean(st), w = []; let prevOut = '', prevName = '';
    STAGES.forEach(S => { const v = c[S.k]; if(!v) return;
      if(v.inDate && v.outDate && v.outDate < v.inDate) w.push(`${S.name} — ${S.outKo}일이 들어온 날보다 앞서요`);
      if(v.inDate && prevOut && v.inDate < prevOut) w.push(`${S.name} — 들어온 날이 ${prevName} 마친 날보다 앞서요`);
      const g = entryGrade(birth, v.inDate);
      if(g != null){
        if(S.transferMax && v.in === 'transfer' && g > S.transferMax) w.push(`${S.name} 편입은 ${S.transferMax}학년까지만 돼요 — 들어온 날 기준 ${g}학년이에요`);
        else if(g < S.g0 || g > S.g1) w.push(`${S.name} — 들어온 날 기준 ${g < 1 ? '입학 전 나이' : g + '학년'}이에요 (${S.name}은 ${S.g0}~${S.g1}학년)`);
      }
      if(v.outDate){ prevOut = v.outDate; prevName = S.name; } });
    if(c.h && !(c.m && c.m.out === 'grad')) w.push('고등 입학은 중등 졸업자만 돼요 — 중등 «졸업» 기록이 없어요');
    if(c.m && c.e && c.e.out !== 'done') w.push('중등에 올라갔는데 초등 «수료» 기록이 없어요');
    return w;
  }
  /* 지금(마지막으로) 다니는 과정 — 아직 마치지 않은 가장 위 과정 · 없으면 마지막으로 마친 과정 */
  function current(st){
    const c = clean(st); let open = null, last = null;
    STAGES.forEach(S => { const v = c[S.k]; if(!v) return; last = S; if(!v.out) open = S; });
    const S = open || last; if(!S) return null;
    return { k: S.k, name: S.name, open: !!open, outKo: S.outKo };
  }
  /* 초등만 수료하고 그 위 과정 기록이 없는 학생 */
  function elemOnlyDone(st){ const c = clean(st); return !!(c.e && c.e.out === 'done' && !c.m && !c.h); }
  /* 재적 상태 글자 — 졸업 처리된 학생이 초등 수료생이면 «수료» */
  function label(s, st, STATUS){
    if((st === 'grad' || st === 'egrad') && s && elemOnlyDone(s.stages)) return '수료';
    return (STATUS && STATUS[st]) || st || '';
  }
  const isCompleter = (s, st) => (st === 'grad' || st === 'egrad') && !!s && elemOnlyDone(s.stages);
  /* 처음 들어온 날 */
  function firstIn(st){ const c = clean(st); for(const S of STAGES){ const v = c[S.k]; if(v && v.inDate) return v.inDate; } return ''; }
  /* 한 과정을 한 줄로 — «입학 2018-03-05 · 수료 2023-02-10» */
  function line(S, v, openKo){
    if(!v) return '';
    const a = `${IN_KO[v.in] || ''}${v.inDate ? ' ' + v.inDate : ''}`.trim();
    const b = v.out ? `${S.outKo}${v.outDate ? ' ' + v.outDate : ''}` : (openKo || '다니는 중');
    return `${a} · ${b}`;
  }
  function text(st){ const c = clean(st); return STAGES.filter(S => c[S.k]).map(S => `${S.name} ${line(S, c[S.k])}`).join(' / '); }
  /* 기록이 없는 학생의 초안 — 입학일 · 편입일 · 생년월일 · 재적 상태로 짐작 (날짜를 지어내지 않는다: 모르는 날은 빈칸)
     · 처음 들어온 과정 = 들어온 날의 학년 · 그 뒤 과정은 오늘(또는 떠난 날) 학년까지 «입학»으로 잇는다 */
  function guess(s, today){
    const out = {}; if(!s) return out;
    const d0 = isDate(s.admitDate) ? s.admitDate : (isDate(s.transferDate) ? s.transferDate : '');
    const how = (isDate(s.transferDate) && (!isDate(s.admitDate) || s.transferDate <= s.admitDate)) ? 'transfer' : 'admit';
    const gone = s.status === 'quit' || s.status === 'grad' || s.status === 'egrad';
    if(gone && !isDate(s.quitDate)) return out;      // 떠난 날을 모르면 어디까지 다녔는지 알 수 없다 — 초안을 내지 않는다 (졸업생을 초등 수료생으로 잘못 만들지 않게)
    const endDs = gone ? s.quitDate : (isDate(today) ? today : '');
    const g0 = d0 ? entryGrade(s.birth, d0) : gradeAt(s.birth, endDs), g1 = gone ? leaveGrade(s.birth, endDs) : gradeAt(s.birth, endDs);
    if(g0 == null || g0 < 1 || g0 > 12) return out;      // 학교 나이가 아니면(선교원 등) 초안 없음
    const S0 = stageOfGrade(g0); if(!S0) return out;
    const S1 = stageOfGrade(g1 == null ? null : Math.max(1, Math.min(12, g1))) || S0;
    const i0 = STAGES.indexOf(S0), i1 = Math.max(i0, STAGES.indexOf(S1));
    for(let i = i0; i <= i1; i++){ const S = STAGES[i];
      const v = { in: i === i0 && S.ins.includes(how) ? how : 'admit', inDate: i === i0 ? d0 : '', out: i < i1 ? S.out : '', outDate: '' };
      out[S.k] = v; }
    const L = STAGES[i1], lv = out[L.k];
    if(lv && (s.status === 'grad' || s.status === 'egrad')){ lv.out = L.out; lv.outDate = isDate(s.quitDate) ? s.quitDate : ''; }
    return clean(out);
  }
  const api = { STAGES, IN_KO, byKey, gradeAt, entryGrade, leaveGrade, stageOfGrade, clean, has, check, current, elemOnlyDone, label, isCompleter, firstIn, line, text, guess };
  if(typeof window !== 'undefined') window.StuStages = api;
  if(typeof globalThis !== 'undefined') globalThis.StuStages = api;
})();
