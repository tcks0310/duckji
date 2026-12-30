// 덕지 팝업의 글과 상품, 작품. 코드를 몰라도 이 파일만 고치면 된다.
export const SITE = 'https://www.duckji.com';

// 12지신 덕지 프렌즈(덕용은 수호황룡이라 따로 둔다)
export const FRIENDS = [
  { id: 'deokjjik', name: '덕찍', line: '찰나를 기록하는 쥐. 카메라를 놓지 않아요.' },
  { id: 'deokme', name: '덕메', line: '끝까지 버티는 소. 근육은 배신하지 않아!' },
  { id: 'deokheung', name: '덕흥', line: '승부를 여는 호랑이. 게임은 인생!' },
  { id: 'deokkki', name: '덕끼', line: '숨은 굿즈를 찾아내는 토끼 수집가.' },
  { id: 'deokbiam', name: '덕비암', line: '갈림길을 읽는 뱀. 미래는 내가 본다.' },
  { id: 'deokhyung', name: '덕형', line: '바람을 타는 자유로운 말.' },
  { id: 'deokship', name: '덕쉽', line: '맛있는 걸로 기운을 채워 주는 양.' },
  { id: 'deokhoo', name: '덕후', line: '장난을 발명으로 바꾸는 원숭이.' },
  { id: 'deokkkio', name: '덕끼오', line: '위험을 제일 먼저 알리는 닭.' },
  { id: 'deokdok', name: '덕독', line: '한번 쫓으면 놓치지 않는 개.' },
  { id: 'deokkkul', name: '덕꿀', line: '배고픈 친구를 챙기는 돼지.' },
];

// 누르면 뜨는 카드. price를 비우면 가격을 보여 주지 않는다. url은 상품 주소로 바꾼다.
export const ITEMS = {
  giantDuckji: { title: '왕덕지', tag: '포토존', text: '팝업에서 제일 큰 덕지예요. 앞에 서서 사진을 찍어 보세요.', photo: true },
  giantDucksoon: { title: '덕순의 덕룸', tag: '덕룸', text: '덕순이 모은 굿즈로 꾸민 방이에요. 내 덕룸도 꾸밀 수 있어요.', url: SITE + '/community/duckroom/', cta: '내 덕룸 가기' },
  plushDuckji: { title: '덕지 인형', tag: '인형', text: '빨간 모자를 뒤로 쓴 덕지. 산처럼 쌓아 두었으니 하나 골라 보세요.', price: '', url: SITE + '/store/goods/', cta: '굿즈샵에서 보기' },
  plushDucksoon: { title: '덕순 인형', tag: '인형', text: '땋은 머리에 황금 티아라를 쓴 덕순.', price: '', url: SITE + '/store/goods/', cta: '굿즈샵에서 보기' },
  keyring: { title: '덕지 프렌즈 키링', tag: '키링', text: '열한 친구와 덕지, 덕순까지. 벽에 걸린 키링을 눌러 친구를 만나 보세요.', price: '', url: SITE + '/store/goods/', cta: '굿즈샵에서 보기' },
  box: { title: '덕크라운 피규어 상자', tag: '피규어', text: '누가 나올지는 열어 봐야 알아요.', price: '', url: SITE + '/store/goods/', cta: '굿즈샵에서 보기' },
  shelf: { title: '덕크라운 굿즈', tag: '굿즈', text: '왕관이 붙은 것은 모두 덕크라운 굿즈예요.', price: '', url: SITE + '/store/', cta: '스토어 가기' },
  counter: { title: '계산대', tag: '안내', text: '마음에 든 굿즈는 스토어에서 살 수 있어요.', url: SITE + '/store/', cta: '스토어 가기' },
  photo: { title: '포토존', tag: '포토존', text: '덕지와 덕순 옆에서 한 장 남겨 보세요.', photo: true },
  led: { title: '큰 화면', tag: '상영 중', text: '덕지 팝업 소식이 나와요.', url: SITE + '/popups/calendar/', cta: '팝업 일정 보기' },
};

// 바깥벽의 액자 42자리와 진열장 6자리. 지금 사이트의 3D 갤러리와 자리 수가 같다.
// { image:'주소', title:'제목', artist:'작가', url:'주소' }. 비어 있으면 "작품을 기다려요"가 걸린다.
export const WORKS = [
  ['duckji', '덕지'], ['ducksoon', '덕순'], ['deokking', '덕킹'], ['deoksuri', '덕수리'], ['deokbawoo', '덕바우'], ['deokyongi', '덕양이'], ['jjaekji', '짹지'],
  ...FRIENDS.map((f) => [f.id, f.name]),
  ['deokyong', '덕용'], ['clow', '클로우'], ['coin-e', '청룡 코인'], ['coin-s', '주작 코인'], ['coin-w', '백호 코인'], ['coin-n', '현무 코인'], ['seal', '대길대리 인장'],
].map(([id, title]) => ({ image: `assets/${id}.webp`, title, artist: 'DUCKJI & DUCKSOON' }));

export const CASES = [
  { image: 'assets/deokking.webp', title: '덕킹' }, { image: 'assets/deoksuri.webp', title: '덕수리' }, { image: 'assets/deokbawoo.webp', title: '덕바우' },
  { image: 'assets/deokyongi.webp', title: '덕양이' }, { image: 'assets/jjaekji.webp', title: '짹지' }, { image: 'assets/deokyong.webp', title: '덕용' },
];

// 여덟 황금알. 뜻은 duckji.com 세계관 쪽의 여덟 가치를 따른다.
export const EGGS = ['행운과 기회', '부와 번영', '지혜와 통찰', '열정과 집념', '관계와 인연', '성장과 극복', '숨겨진 능력', '궁극의 변화'];
