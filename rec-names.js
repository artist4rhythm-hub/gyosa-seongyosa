/* 생활기록부 · 성적 증명 — 과목 영문 이름 추천 (순수 함수 · 화면 · 서버와 무관)
   · 추천은 «기본값»일 뿐 — 학교가 «환산 기준 · 과목»에 적은 이름이 늘 먼저
   · 사람 이름은 여기에 넣지 않는다 (괄호 안의 모르는 말은 버리고 과목 이름만 옮김) */
const D = Object.assign(Object.create(null), {
  // 교과
  '국어': 'Korean Language Arts', '영어': 'English', '수학': 'Mathematics', '과학': 'Science', '사회': 'Social Studies', '역사': 'History',
  '한국사': 'Korean History', '세계사': 'World History', '근현대사': 'Modern & Contemporary History', '한국근현대사': 'Modern Korean History',
  '통합과학': 'Integrated Science', '통합사회': 'Integrated Social Studies', '경제': 'Economics', '정치': 'Politics', '문학': 'Literature',
  '물리': 'Physics', '화학': 'Chemistry', '생명과학': 'Life Science', '지구과학': 'Earth Science', '의학': 'Medicine',
  '생활과윤리': 'Life & Ethics', '윤리와사상': 'Ethics & Thought', '중학역사': 'Middle School History', '중학사회': 'Middle School Social Studies', '중등사회': 'Middle School Social Studies',
  '체육': 'Physical Education', '운동': 'Physical Education', '음악': 'Music', '미술': 'Art', '연극': 'Drama',
  '중국어': 'Chinese', '일본어': 'Japanese', '아랍어': 'Arabic', '코딩': 'Coding', '미디어': 'Media', '영상편집': 'Video Editing', '3d프린터': '3D Printing',
  // 영어 · 국어 갈래
  '영어회화': 'English Conversation', '영어책읽기': 'English Reading', '영어성경': 'English Bible', '영어문법': 'English Grammar', '영문법': 'English Grammar',
  '큰소리영어': 'English Reading Aloud', '영어원어민반': 'English (Native Speaker Class)', '영어리딩': 'English Reading', '리딩': 'Reading', '캠브릿지': 'Cambridge',
  '논술': 'Reading & Essay Writing', '소논문': 'Research Paper', '독서': 'Reading', '독서문학': 'Reading & Literature', '비문학': 'Nonfiction', '비문학읽기': 'Nonfiction Reading', '비문학사회': 'Social Studies (Economics)',
  '신문읽기': 'Newspaper Reading', '칼럼베껴쓰기': 'Worldview Column Transcription', '컬럼베껴쓰기': 'Worldview Column Transcription', '포커스리딩': 'Focus Reading (Research & Presentation)',
  '고전': 'Classics', '시': 'Poetry', '읽기': 'Reading', '책읽기': 'Reading', '글쓰기': 'Writing',
  // 수학 · 과학 갈래
  '연산': 'Mathematics (Arithmetic)', '창의수학': 'Creative Mathematics', '수나무': 'Mathematics (Math Tree)', '과학실험': 'Science Lab', '창의과학': 'Creative Science', '창조과학': 'Creation Science',
  // 신앙 · 학교 고유 과목
  '성경': 'Bible', '예배': 'Worship', '세계관': 'Christian Worldview', '신앙위인': 'Heroes of Faith', '신앙위인캠프': 'Heroes of Faith Camp',
  '말씀암송': 'Scripture Memorization', '말씀암송및묵상': 'Scripture Memorization & Meditation', '말씀암송선포': 'Scripture Memorization & Proclamation',
  '북바이블': 'Book Bible', '성경과세계사': 'Bible & World History', '한국기독교사': 'History of Korean Christianity', '킹덤히스토리': 'Kingdom History (World History)',
  '예배자학교': 'School of Worship', '예배팀모임': 'Worship Team', '예배훈련': 'Worship Training', '영성': 'Spiritual Formation',
  '소명교육': 'Calling Education', '소명탐구': 'Calling & Career Exploration', '데스티니': 'Destiny (Christian Calling)', '비전트립': 'Vision Trip',
  '잠언하야': 'Proverbs Haya', '잠언하야활동': 'Proverbs Haya Activities', '지혜': 'Wisdom', '지혜활동': 'Wisdom Activities',
  '생각나무': 'Korean Language Arts (Thinking Tree)', '생각나무책읽기': 'Korean Language Arts (Thinking Tree Reading)', '뿌리깊은나무': 'Korean Language Arts (Literature & Nonfiction)', '지혜의계단': 'Steps of Wisdom (Bible Study)',
  '써클타임': 'Circle Time', '자치활동': 'Student Activities', '사회성훈련및자치활동': 'Social Skills & Student Activities',
  '이음프로젝트': 'Ieum Project', '학부모참여수업': 'Parent-Led Classes', '자기계발': 'Self-Development', '특별활동': 'Special Activities', '도서활동': 'Reading Activities',
  '논리탐구': 'Logic & Critical Thinking', '주제탐구': 'Thematic Research & Presentation', '창작탐구': 'Art (Creative Expression)', '창의탐구': 'Science (Creative Inquiry)', '생활탐구': 'Social Studies (Law & Society)', '소리탐구': 'Music (Sound Exploration)',
  '마음의창': 'Christian Worldview (Window of the Heart)', '사고의숲': 'Korean Language Arts (Forest of Thought)', '한겨레이야기': 'Korean History (Story of the Korean People)', '위클리플래닝': 'Weekly Planning',
  '자기주도플래닝': 'Self-Directed Planning', '그루터기도서관': 'Geuruteogi Library', '청년멘토링': 'Young Adult Mentoring',
  // 그대로 옮기면 어색한 이름
  'encounteringgod(영성)': 'Encountering God (Bible & Worship)', 'encounteringgod': 'Encountering God (Bible & Worship)', 'choose&read': 'Choose & Read (English Extensive Reading)', 'gc': 'GC (English)', 'gcs': 'GCS (English Speaking)',
  '사고의숲(읽기)': 'Korean Literature (Forest of Thought: Reading)', '자기주도플래닝(소논문)': 'Self-Directed Study: Research Paper', '자기주도플래닝(수학)': 'Self-Directed Study: Mathematics', '자기주도플래닝': 'Self-Directed Study',
  '써클타임(circletime)': 'Circle Time', '서클타임': 'Circle Time', '실용영어': 'Practical English', '문해력실습': 'Literacy Practice',
  '영어(영어회화)': 'English (Conversation)', '영어,영어회화': 'English & Conversation', '중학역사(상)': 'Middle School History I', '중학역사(하)': 'Middle School History II',
  '미디어basic': 'Media Basic', '아랍어[암미에(spokenarabic)]': 'Spoken Arabic (Ammiya)', 'fdt(findingdestinyterm)활동및평가': 'Finding Destiny Term (FDT)',
  '청년': 'Young Adult', '멘토링': 'Mentoring',
  // 꾸미는 말
  '활동': 'Activities', '고급': 'Advanced', '선택수업': 'Elective', '상': 'I', '하': 'II',
});
const ROMAN = { 'Ⅰ': 'I', 'Ⅱ': 'II', 'Ⅲ': 'III', 'Ⅳ': 'IV' };
const key = s => String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const latin = s => /[A-Za-z]/.test(s) && !/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s);

/* 한 낱말 → 영문 (모르면 '') */
function word(w){
  const k = key(w); if(!k) return '';
  if(D[k]) return D[k];
  if(latin(w)) return clean(w);
  let m = /^(\d+)단계$/.exec(k); if(m) return 'Level ' + m[1];
  if(/^[\d][\d\-.,]*$/.test(k)) return k;
  if(ROMAN[w]) return ROMAN[w];
  return '';
}
/* 과목 이름 → 추천 영문 이름 (모르면 '') — depth: 끝없이 돌지 않게 */
export function suggest(ko, depth){
  const s = clean(ko); const d = depth || 0; if(!s || s.length > 80 || d > 4) return '';
  const k = key(s);
  if(D[k]) return D[k];
  if(latin(s)) return s.slice(0, 60);
  let m;
  // «선택 ○○» · «○○(선택수업)»
  m = /^선택\s*(.+)$/.exec(s); if(m){ const b = suggest(m[1], d + 1); return b ? cut(b + ' (Elective)') : ''; }
  // 끝의 괄호 — 안쪽을 알면 «과목 (안쪽)», 모르면 과목만
  m = /^(.*?)\s*[(\[]\s*(.*?)\s*[)\]]*\s*[)\]]$/.exec(s);
  if(m && m[1]){ const b = suggest(m[1], d + 1); if(!b) return '';
    const inK = key(m[2]); if(inK === '선택수업') return cut(b + ' (Elective)');
    const inner = suggest(m[2], d + 1) || words(m[2]);
    return cut(inner && key(inner) !== key(b) ? `${b} (${inner})` : b); }
  // 여러 과목을 묶은 이름 — «A, B» · «A / B» · «A & B» · «A 및 B»
  const parts = s.split(/\s*,\s*|\s*\/\s*|\s+&\s+|\s+및\s+/).filter(Boolean);
  if(parts.length > 1){ const t = parts.map(p => suggest(p, d + 1)); if(t.every(Boolean)) return cut(t.length === 2 ? t.join(' & ') : t.join(', ')); return ''; }
  // 끝의 숫자 · 로마 숫자 — «세계사1» · «화학Ⅰ» · «중등 사회 1-1»
  m = /^(.*?)\s*(\d+(?:-\d+)?|[ⅠⅡⅢⅣ]|I{1,3})$/.exec(s);
  if(m && m[1]){ const b = suggest(m[1], d + 1); return b ? cut(b + ' ' + (ROMAN[m[2]] || m[2])) : ''; }
  // 낱말로 나눠 모두 알 때 — «잠언하야활동 글쓰기» → «Proverbs Haya Activities: Writing»
  const ws = s.split(/[\s\-]+/).filter(Boolean);
  if(ws.length === 2 || ws.length === 3){ const t = ws.map(w => suggest(w, d + 1)); if(t.every(Boolean)) return cut(`${t[0]}: ${t.slice(1).join(' ')}`); }
  return '';
}
/* 괄호 안 — 낱말을 하나씩 옮겨 모두 알 때만 */
function words(s){ const ws = clean(s).split(/[\s,]+/).filter(Boolean); if(!ws.length) return ''; const t = ws.map(word); return t.every(Boolean) ? t.join(' ') : ''; }
const cut = s => clean(s).slice(0, 60);

/* 과목 기본값 표에서 그 해의 영문 이름 — 연도별 고정 → 기본 → '' */
export function fixedName(conf, year){
  const c = conf || {}; const y = c.y && typeof c.y === 'object' ? c.y[String(year)] : '';
  return clean(y || c.en || '').slice(0, 60);
}
