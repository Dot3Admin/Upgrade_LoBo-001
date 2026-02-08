// ============================================================
// 🎤 V645: K-POP Group Member Database
// ============================================================
// K-POP 그룹명과 멤버 정보 매핑
// 그룹명 입력 시 멤버 자동 인식 및 치환 지원

import type { GenderType } from './schema';

// V645: 스토리에 등장하는 그룹 멤버 최대 수 (스토리 집중도 유지용)
// routes.ts (서버 확장) 와 characterAnonymizer.ts (메타데이터 생성) 에서 공통 사용
export const MAX_STORY_MEMBERS = 4;

export type KpopMember = {
  name: string;           // 무대명/대표명 (예: "V", "RM", "진")
  nameEn?: string;        // 영어 이름
  nameJa?: string;        // 일본어 이름
  gender: GenderType;     // 성별
  position: number;       // 그룹 내 순서 (데뷔순 또는 나이순)
  aliases?: string[];     // 본명/애칭/풀네임/로마자 등 (예: ["김태형", "태형", "Taehyung"])
};

export type KpopGroup = {
  name: string;           // 그룹명 한글
  nameEn?: string;        // 그룹명 영어
  aliases: string[];      // 별칭 (검색용)
  gender: GenderType;     // 그룹 성별 (걸그룹/보이그룹)
  members: KpopMember[];
  active: boolean;        // 활동 여부
};

// K-POP 그룹 데이터베이스
export const KPOP_GROUPS: KpopGroup[] = [
  // =========== 걸그룹 ===========
  {
    name: '블랙핑크',
    nameEn: 'BLACKPINK',
    aliases: ['블핑', 'BP', 'blackpink'],
    gender: 'female',
    active: true,
    members: [
      { name: '지수', nameEn: 'Jisoo', gender: 'female', position: 1 },
      { name: '제니', nameEn: 'Jennie', gender: 'female', position: 2 },
      { name: '로제', nameEn: 'Rosé', gender: 'female', position: 3 },
      { name: '리사', nameEn: 'Lisa', gender: 'female', position: 4 },
    ],
  },
  {
    name: '트와이스',
    nameEn: 'TWICE',
    aliases: ['twice', '원스'],
    gender: 'female',
    active: true,
    members: [
      { name: '나연', nameEn: 'Nayeon', gender: 'female', position: 1, aliases: ['임나연', 'Nayeon'] },
      { name: '정연', nameEn: 'Jeongyeon', gender: 'female', position: 2, aliases: ['유정연', 'Jeongyeon'] },
      { name: '모모', nameEn: 'Momo', gender: 'female', position: 3, aliases: ['히라이 모모', 'Momo'] },
      { name: '사나', nameEn: 'Sana', gender: 'female', position: 4, aliases: ['미나토자키 사나', 'Sana'] },
      { name: '지효', nameEn: 'Jihyo', gender: 'female', position: 5, aliases: ['박지효', 'Jihyo'] },
      { name: '미나', nameEn: 'Mina', gender: 'female', position: 6, aliases: ['묘이 미나', 'Mina'] },
      { name: '다현', nameEn: 'Dahyun', gender: 'female', position: 7, aliases: ['김다현', 'Dahyun'] },
      { name: '채영', nameEn: 'Chaeyoung', gender: 'female', position: 8, aliases: ['손채영', 'Chaeyoung'] },
      { name: '쯔위', nameEn: 'Tzuyu', gender: 'female', position: 9, aliases: ['저우쯔위', 'Tzuyu'] },
    ],
  },
  {
    name: '에스파',
    nameEn: 'aespa',
    aliases: ['aespa', '에스빠'],
    gender: 'female',
    active: true,
    members: [
      { name: '카리나', nameEn: 'Karina', gender: 'female', position: 1 },
      { name: '지젤', nameEn: 'Giselle', gender: 'female', position: 2 },
      { name: '윈터', nameEn: 'Winter', gender: 'female', position: 3 },
      { name: '닝닝', nameEn: 'Ningning', gender: 'female', position: 4 },
    ],
  },
  {
    name: '뉴진스',
    nameEn: 'NewJeans',
    aliases: ['newjeans', 'NJ', '뉴진즈'],
    gender: 'female',
    active: true,
    members: [
      { name: '민지', nameEn: 'Minji', gender: 'female', position: 1 },
      { name: '하니', nameEn: 'Hanni', gender: 'female', position: 2 },
      { name: '다니엘', nameEn: 'Danielle', gender: 'female', position: 3 },
      { name: '해린', nameEn: 'Haerin', gender: 'female', position: 4 },
      { name: '혜인', nameEn: 'Hyein', gender: 'female', position: 5 },
    ],
  },
  {
    name: '아이브',
    nameEn: 'IVE',
    aliases: ['ive', 'IVE'],
    gender: 'female',
    active: true,
    members: [
      { name: '안유진', nameEn: 'Yujin', gender: 'female', position: 1 },
      { name: '가을', nameEn: 'Gaeul', gender: 'female', position: 2 },
      { name: '레이', nameEn: 'Rei', gender: 'female', position: 3 },
      { name: '장원영', nameEn: 'Wonyoung', gender: 'female', position: 4 },
      { name: '리즈', nameEn: 'Liz', gender: 'female', position: 5 },
      { name: '이서', nameEn: 'Leeseo', gender: 'female', position: 6 },
    ],
  },
  {
    name: '르세라핌',
    nameEn: 'LE SSERAFIM',
    aliases: ['lesserafim', 'le sserafim', '르세'],
    gender: 'female',
    active: true,
    members: [
      { name: '김채원', nameEn: 'Chaewon', gender: 'female', position: 1 },
      { name: '사쿠라', nameEn: 'Sakura', gender: 'female', position: 2 },
      { name: '허윤진', nameEn: 'Yunjin', gender: 'female', position: 3 },
      { name: '카즈하', nameEn: 'Kazuha', gender: 'female', position: 4 },
      { name: '홍은채', nameEn: 'Eunchae', gender: 'female', position: 5 },
    ],
  },
  {
    name: '소녀시대',
    nameEn: 'Girls\' Generation',
    aliases: ['snsd', 'SNSD', '소시', 'girls generation'],
    gender: 'female',
    active: true,
    members: [
      { name: '태연', nameEn: 'Taeyeon', gender: 'female', position: 1 },
      { name: '써니', nameEn: 'Sunny', gender: 'female', position: 2 },
      { name: '티파니', nameEn: 'Tiffany', gender: 'female', position: 3 },
      { name: '효연', nameEn: 'Hyoyeon', gender: 'female', position: 4 },
      { name: '유리', nameEn: 'Yuri', gender: 'female', position: 5 },
      { name: '수영', nameEn: 'Sooyoung', gender: 'female', position: 6 },
      { name: '윤아', nameEn: 'Yoona', gender: 'female', position: 7 },
      { name: '서현', nameEn: 'Seohyun', gender: 'female', position: 8 },
    ],
  },
  {
    name: '레드벨벳',
    nameEn: 'Red Velvet',
    aliases: ['red velvet', '레벨', 'RV'],
    gender: 'female',
    active: true,
    members: [
      { name: '아이린', nameEn: 'Irene', gender: 'female', position: 1 },
      { name: '슬기', nameEn: 'Seulgi', gender: 'female', position: 2 },
      { name: '웬디', nameEn: 'Wendy', gender: 'female', position: 3 },
      { name: '조이', nameEn: 'Joy', gender: 'female', position: 4 },
      { name: '예리', nameEn: 'Yeri', gender: 'female', position: 5 },
    ],
  },
  {
    name: '(여자)아이들',
    nameEn: '(G)I-DLE',
    aliases: ['gidle', 'g-idle', '아이들', '여자아이들'],
    gender: 'female',
    active: true,
    members: [
      { name: '미연', nameEn: 'Miyeon', gender: 'female', position: 1 },
      { name: '민니', nameEn: 'Minnie', gender: 'female', position: 2 },
      { name: '소연', nameEn: 'Soyeon', gender: 'female', position: 3 },
      { name: '우기', nameEn: 'Yuqi', gender: 'female', position: 4 },
      { name: '슈화', nameEn: 'Shuhua', gender: 'female', position: 5 },
    ],
  },
  {
    name: '마마무',
    nameEn: 'MAMAMOO',
    aliases: ['mamamoo', '마무'],
    gender: 'female',
    active: true,
    members: [
      { name: '솔라', nameEn: 'Solar', gender: 'female', position: 1 },
      { name: '문별', nameEn: 'Moonbyul', gender: 'female', position: 2 },
      { name: '휘인', nameEn: 'Wheein', gender: 'female', position: 3 },
      { name: '화사', nameEn: 'Hwasa', gender: 'female', position: 4 },
    ],
  },
  {
    name: '있지',
    nameEn: 'ITZY',
    aliases: ['itzy', 'ITZY'],
    gender: 'female',
    active: true,
    members: [
      { name: '예지', nameEn: 'Yeji', gender: 'female', position: 1 },
      { name: '리아', nameEn: 'Lia', gender: 'female', position: 2 },
      { name: '류진', nameEn: 'Ryujin', gender: 'female', position: 3 },
      { name: '채령', nameEn: 'Chaeryeong', gender: 'female', position: 4 },
      { name: '유나', nameEn: 'Yuna', gender: 'female', position: 5 },
    ],
  },
  // =========== 보이그룹 ===========
  {
    name: '방탄소년단',
    nameEn: 'BTS',
    aliases: ['bts', 'BTS', '방탄', '탄이들'],
    gender: 'male',
    active: true,
    members: [
      { name: 'RM', nameEn: 'RM', gender: 'male', position: 1, aliases: ['남준', '김남준', 'Namjoon', '랩몬스터'] },
      { name: '진', nameEn: 'Jin', gender: 'male', position: 2, aliases: ['석진', '김석진', 'Seokjin'] },
      { name: '슈가', nameEn: 'Suga', gender: 'male', position: 3, aliases: ['윤기', '민윤기', 'Yoongi', '어거스트디'] },
      { name: '제이홉', nameEn: 'J-Hope', gender: 'male', position: 4, aliases: ['호석', '정호석', 'Hoseok'] },
      { name: '지민', nameEn: 'Jimin', gender: 'male', position: 5, aliases: ['박지민', 'Jimin'] },
      { name: '뷔', nameEn: 'V', gender: 'male', position: 6, aliases: ['태형', '김태형', 'Taehyung'] },
      { name: '정국', nameEn: 'Jungkook', gender: 'male', position: 7, aliases: ['전정국', 'JK', 'Jungkook'] },
    ],
  },
  {
    name: '엑소',
    nameEn: 'EXO',
    aliases: ['exo', 'EXO', '엑소엘'],
    gender: 'male',
    active: true,
    members: [
      { name: '수호', nameEn: 'Suho', gender: 'male', position: 1 },
      { name: '시우민', nameEn: 'Xiumin', gender: 'male', position: 2 },
      { name: '백현', nameEn: 'Baekhyun', gender: 'male', position: 3 },
      { name: '첸', nameEn: 'Chen', gender: 'male', position: 4 },
      { name: '찬열', nameEn: 'Chanyeol', gender: 'male', position: 5 },
      { name: '디오', nameEn: 'D.O.', gender: 'male', position: 6 },
      { name: '카이', nameEn: 'Kai', gender: 'male', position: 7 },
      { name: '세훈', nameEn: 'Sehun', gender: 'male', position: 8 },
    ],
  },
  {
    name: '세븐틴',
    nameEn: 'SEVENTEEN',
    aliases: ['seventeen', 'SVT', '세븐틴', '세봉이'],
    gender: 'male',
    active: true,
    members: [
      { name: '에스쿱스', nameEn: 'S.Coups', gender: 'male', position: 1 },
      { name: '정한', nameEn: 'Jeonghan', gender: 'male', position: 2 },
      { name: '조슈아', nameEn: 'Joshua', gender: 'male', position: 3 },
      { name: '준', nameEn: 'Jun', gender: 'male', position: 4 },
      { name: '호시', nameEn: 'Hoshi', gender: 'male', position: 5 },
      { name: '원우', nameEn: 'Wonwoo', gender: 'male', position: 6 },
      { name: '우지', nameEn: 'Woozi', gender: 'male', position: 7 },
      { name: '디에잇', nameEn: 'THE8', gender: 'male', position: 8 },
      { name: '민규', nameEn: 'Mingyu', gender: 'male', position: 9 },
      { name: '도겸', nameEn: 'DK', gender: 'male', position: 10 },
      { name: '승관', nameEn: 'Seungkwan', gender: 'male', position: 11 },
      { name: '버논', nameEn: 'Vernon', gender: 'male', position: 12 },
      { name: '디노', nameEn: 'Dino', gender: 'male', position: 13 },
    ],
  },
  {
    name: '스트레이키즈',
    nameEn: 'Stray Kids',
    aliases: ['stray kids', 'SKZ', '스키즈'],
    gender: 'male',
    active: true,
    members: [
      { name: '방찬', nameEn: 'Bang Chan', gender: 'male', position: 1 },
      { name: '리노', nameEn: 'Lee Know', gender: 'male', position: 2 },
      { name: '창빈', nameEn: 'Changbin', gender: 'male', position: 3 },
      { name: '현진', nameEn: 'Hyunjin', gender: 'male', position: 4 },
      { name: '한', nameEn: 'Han', gender: 'male', position: 5 },
      { name: '필릭스', nameEn: 'Felix', gender: 'male', position: 6 },
      { name: '승민', nameEn: 'Seungmin', gender: 'male', position: 7 },
      { name: '아이엔', nameEn: 'I.N', gender: 'male', position: 8 },
    ],
  },
  {
    name: 'NCT',
    nameEn: 'NCT',
    aliases: ['nct', 'NCT', '엔시티'],
    gender: 'male',
    active: true,
    members: [
      { name: '태일', nameEn: 'Taeil', gender: 'male', position: 1 },
      { name: '쟈니', nameEn: 'Johnny', gender: 'male', position: 2 },
      { name: '태용', nameEn: 'Taeyong', gender: 'male', position: 3 },
      { name: '유타', nameEn: 'Yuta', gender: 'male', position: 4 },
      { name: '도영', nameEn: 'Doyoung', gender: 'male', position: 5 },
      { name: '재현', nameEn: 'Jaehyun', gender: 'male', position: 6 },
      { name: '정우', nameEn: 'Jungwoo', gender: 'male', position: 7 },
      { name: '마크', nameEn: 'Mark', gender: 'male', position: 8 },
      { name: '해찬', nameEn: 'Haechan', gender: 'male', position: 9 },
    ],
  },
  {
    name: '투모로우바이투게더',
    nameEn: 'TXT',
    aliases: ['txt', 'TXT', '투바투', 'tomorrow x together'],
    gender: 'male',
    active: true,
    members: [
      { name: '수빈', nameEn: 'Soobin', gender: 'male', position: 1 },
      { name: '연준', nameEn: 'Yeonjun', gender: 'male', position: 2 },
      { name: '범규', nameEn: 'Beomgyu', gender: 'male', position: 3 },
      { name: '태현', nameEn: 'Taehyun', gender: 'male', position: 4 },
      { name: '휴닝카이', nameEn: 'Huening Kai', gender: 'male', position: 5 },
    ],
  },
  {
    name: '엔하이픈',
    nameEn: 'ENHYPEN',
    aliases: ['enhypen', '엔하', 'ENHYPEN'],
    gender: 'male',
    active: true,
    members: [
      { name: '희승', nameEn: 'Heeseung', gender: 'male', position: 1 },
      { name: '제이', nameEn: 'Jay', gender: 'male', position: 2 },
      { name: '제이크', nameEn: 'Jake', gender: 'male', position: 3 },
      { name: '성훈', nameEn: 'Sunghoon', gender: 'male', position: 4 },
      { name: '선우', nameEn: 'Sunoo', gender: 'male', position: 5 },
      { name: '정원', nameEn: 'Jungwon', gender: 'male', position: 6 },
      { name: '니키', nameEn: 'Ni-ki', gender: 'male', position: 7 },
    ],
  },
  {
    name: '더보이즈',
    nameEn: 'THE BOYZ',
    aliases: ['the boyz', '더보', 'tbz'],
    gender: 'male',
    active: true,
    members: [
      { name: '상연', nameEn: 'Sangyeon', gender: 'male', position: 1 },
      { name: '제이콥', nameEn: 'Jacob', gender: 'male', position: 2 },
      { name: '영훈', nameEn: 'Younghoon', gender: 'male', position: 3 },
      { name: '현재', nameEn: 'Hyunjae', gender: 'male', position: 4 },
      { name: '주연', nameEn: 'Juyeon', gender: 'male', position: 5 },
      { name: '케빈', nameEn: 'Kevin', gender: 'male', position: 6 },
      { name: '뉴', nameEn: 'New', gender: 'male', position: 7 },
      { name: '큐', nameEn: 'Q', gender: 'male', position: 8 },
      { name: '주학년', nameEn: 'Haknyeon', gender: 'male', position: 9 },
      { name: '선우', nameEn: 'Sunwoo', gender: 'male', position: 10 },
      { name: '에릭', nameEn: 'Eric', gender: 'male', position: 11 },
    ],
  },
  {
    name: '에이티즈',
    nameEn: 'ATEEZ',
    aliases: ['ateez', 'ATEEZ', '에이티즈'],
    gender: 'male',
    active: true,
    members: [
      { name: '홍중', nameEn: 'Hongjoong', gender: 'male', position: 1 },
      { name: '성화', nameEn: 'Seonghwa', gender: 'male', position: 2 },
      { name: '윤호', nameEn: 'Yunho', gender: 'male', position: 3 },
      { name: '여상', nameEn: 'Yeosang', gender: 'male', position: 4 },
      { name: '산', nameEn: 'San', gender: 'male', position: 5 },
      { name: '민기', nameEn: 'Mingi', gender: 'male', position: 6 },
      { name: '우영', nameEn: 'Wooyoung', gender: 'male', position: 7 },
      { name: '종호', nameEn: 'Jongho', gender: 'male', position: 8 },
    ],
  },
  {
    name: '몬스타엑스',
    nameEn: 'MONSTA X',
    aliases: ['monsta x', 'mx', '몬엑'],
    gender: 'male',
    active: true,
    members: [
      { name: '셔누', nameEn: 'Shownu', gender: 'male', position: 1 },
      { name: '민혁', nameEn: 'Minhyuk', gender: 'male', position: 2 },
      { name: '기현', nameEn: 'Kihyun', gender: 'male', position: 3 },
      { name: '형원', nameEn: 'Hyungwon', gender: 'male', position: 4 },
      { name: '주헌', nameEn: 'Joohoney', gender: 'male', position: 5 },
      { name: '아이엠', nameEn: 'I.M', gender: 'male', position: 6 },
    ],
  },
  {
    name: '제로베이스원',
    nameEn: 'ZEROBASEONE',
    aliases: ['zerobaseone', 'zb1', 'ZB1', '제베원'],
    gender: 'male',
    active: true,
    members: [
      { name: '성한빈', nameEn: 'Sung Hanbin', gender: 'male', position: 1 },
      { name: '김지웅', nameEn: 'Kim Jiwoong', gender: 'male', position: 2 },
      { name: '장하오', nameEn: 'Zhang Hao', gender: 'male', position: 3 },
      { name: '석매튜', nameEn: 'Seok Matthew', gender: 'male', position: 4 },
      { name: '김태래', nameEn: 'Kim Taerae', gender: 'male', position: 5 },
      { name: '리키', nameEn: 'Ricky', gender: 'male', position: 6 },
      { name: '김규빈', nameEn: 'Kim Gyuvin', gender: 'male', position: 7 },
      { name: '박건욱', nameEn: 'Park Gunwook', gender: 'male', position: 8 },
      { name: '한유진', nameEn: 'Han Yujin', gender: 'male', position: 9 },
    ],
  },
  {
    name: '갓세븐',
    nameEn: 'GOT7',
    aliases: ['got7', 'GOT7', '갓세'],
    gender: 'male',
    active: true,
    members: [
      { name: '재범', nameEn: 'JB', gender: 'male', position: 1, aliases: ['임재범', 'JB', 'Jaebeom', 'JAY B'] },
      { name: '마크', nameEn: 'Mark', gender: 'male', position: 2, aliases: ['마크 투안', 'Mark Tuan'] },
      { name: '잭슨', nameEn: 'Jackson', gender: 'male', position: 3, aliases: ['잭슨 왕', 'Jackson Wang'] },
      { name: '진영', nameEn: 'Jinyoung', gender: 'male', position: 4, aliases: ['박진영', 'Park Jinyoung'] },
      { name: '영재', nameEn: 'Youngjae', gender: 'male', position: 5, aliases: ['최영재', 'Choi Youngjae'] },
      { name: '뱀뱀', nameEn: 'BamBam', gender: 'male', position: 6, aliases: ['뱀뱀'] },
      { name: '유겸', nameEn: 'Yugyeom', gender: 'male', position: 7, aliases: ['김유겸', 'Kim Yugyeom'] },
    ],
  },
  {
    name: 'S.E.S.',
    nameEn: 'S.E.S.',
    aliases: ['SES', 'ses', 'S.E.S', '에스이에스'],
    gender: 'female',
    active: false,
    members: [
      { name: '바다', nameEn: 'Bada', gender: 'female', position: 1, aliases: ['최성희', 'Bada'] },
      { name: '유진', nameEn: 'Eugene', gender: 'female', position: 2, aliases: ['김유진', 'Eugene'] },
      { name: '슈', nameEn: 'Shoo', gender: 'female', position: 3, aliases: ['유수영', 'Shoo'] },
    ],
  },
];

// 익명 이름 풀 (멤버 수 부족 시 사용)
export const ANONYMOUS_NAMES = {
  female: ['수아', '은서', '하윤', '서연', '민서', '채원', '지유', '예은', '다인', '소희', '유나', '지민', '서현', '수빈', '예린'],
  male: ['준혁', '도윤', '시우', '민준', '서준', '예준', '하준', '지호', '준서', '현우', '도현', '건우', '우진', '승현', '태민'],
};

/**
 * 그룹명으로 K-POP 그룹 정보 찾기
 */
export function findKpopGroup(groupName: string): KpopGroup | null {
  const normalizedName = groupName.toLowerCase().trim();
  
  for (const group of KPOP_GROUPS) {
    // 정확한 이름 매칭
    if (group.name.toLowerCase() === normalizedName || 
        group.nameEn?.toLowerCase() === normalizedName) {
      return group;
    }
    // 별칭 매칭
    if (group.aliases.some(alias => alias.toLowerCase() === normalizedName)) {
      return group;
    }
  }
  
  return null;
}

/**
 * 그룹명인지 확인
 */
export function isKpopGroupName(name: string): boolean {
  return findKpopGroup(name) !== null;
}

/**
 * 그룹 멤버 목록 가져오기
 */
export function getGroupMembers(groupName: string): KpopMember[] {
  const group = findKpopGroup(groupName);
  return group?.members || [];
}

/**
 * 원본 그룹 멤버를 새 그룹 멤버로 매핑
 * 새 그룹 멤버가 부족하면 성별 맞는 익명 이름 사용
 */
export function mapMembersToNewGroup(
  originalMembers: Array<{ name: string; gender: GenderType; position?: number }>,
  newGroupName: string
): Record<string, string> {
  const newGroup = findKpopGroup(newGroupName);
  const mapping: Record<string, string> = {};
  
  // 원본 멤버를 position 순서대로 정렬
  const sortedOriginal = [...originalMembers].sort((a, b) => 
    (a.position || 0) - (b.position || 0)
  );
  
  if (newGroup) {
    // 새 그룹의 멤버도 position 순서대로 정렬
    const sortedNew = [...newGroup.members].sort((a, b) => a.position - b.position);
    
    let anonymousMaleIndex = 0;
    let anonymousFemaleIndex = 0;
    
    for (let i = 0; i < sortedOriginal.length; i++) {
      const original = sortedOriginal[i];
      
      if (i < sortedNew.length) {
        // 새 그룹 멤버가 있으면 매핑
        mapping[original.name] = sortedNew[i].name;
      } else {
        // 새 그룹 멤버가 부족하면 성별 맞는 익명 이름 사용
        if (original.gender === 'female') {
          mapping[original.name] = ANONYMOUS_NAMES.female[anonymousFemaleIndex % ANONYMOUS_NAMES.female.length];
          anonymousFemaleIndex++;
        } else {
          mapping[original.name] = ANONYMOUS_NAMES.male[anonymousMaleIndex % ANONYMOUS_NAMES.male.length];
          anonymousMaleIndex++;
        }
      }
    }
  } else {
    let anonymousMaleIndex = 0;
    let anonymousFemaleIndex = 0;
    
    for (let i = 0; i < sortedOriginal.length; i++) {
      const original = sortedOriginal[i];
      
      if (i === 0) {
        mapping[original.name] = newGroupName;
      } else {
        if (original.gender === 'female') {
          mapping[original.name] = ANONYMOUS_NAMES.female[anonymousFemaleIndex % ANONYMOUS_NAMES.female.length];
          anonymousFemaleIndex++;
        } else {
          mapping[original.name] = ANONYMOUS_NAMES.male[anonymousMaleIndex % ANONYMOUS_NAMES.male.length];
          anonymousMaleIndex++;
        }
      }
    }
  }
  
  return mapping;
}

/**
 * 성별에 맞는 익명 이름 가져오기
 */
export function getAnonymousName(gender: GenderType, index: number): string {
  if (gender === 'female') {
    return ANONYMOUS_NAMES.female[index % ANONYMOUS_NAMES.female.length];
  }
  return ANONYMOUS_NAMES.male[index % ANONYMOUS_NAMES.male.length];
}

/**
 * V680.2: 그룹명의 모든 변형(풀네임, 영문, aliases)을 중복 제거 + 길이 내림차순 정렬해서 반환
 * 예: "BTS" → ["방탄소년단", "BTS", "bts", "방탄", "탄이들"]
 */
export function getGroupNameVariations(groupKeyOrDisplayName: string): string[] {
  const group = findKpopGroup(groupKeyOrDisplayName);
  if (!group) return [groupKeyOrDisplayName];

  const variations = new Set<string>();
  variations.add(group.name);
  if (group.nameEn) variations.add(group.nameEn);
  for (const alias of group.aliases) {
    variations.add(alias);
  }

  return Array.from(variations).sort((a, b) => b.length - a.length);
}

/**
 * V680.3: 그룹의 모든 멤버에 대해 (name + nameEn + aliases) 후보를 반환
 * 본문 전체에서 멤버 감지에 사용
 */
export function getAllMemberCandidates(groupName: string): Array<{ member: KpopMember; candidates: string[] }> {
  const group = findKpopGroup(groupName);
  if (!group) return [];
  
  return group.members.map(member => {
    const candidates = new Set<string>();
    candidates.add(member.name);
    if (member.nameEn) candidates.add(member.nameEn);
    if (member.aliases) {
      for (const alias of member.aliases) {
        candidates.add(alias);
      }
    }
    return {
      member,
      candidates: Array.from(candidates),
    };
  });
}

/**
 * V681.3: 전체 K-POP 그룹/멤버 이름 수집 (cross-group 누수 방지용)
 * excludeGroups에 포함된 그룹은 제외 (이미 처리된 그룹)
 */
export function getAllKpopNamesForScrubbing(excludeGroupNames: string[]): Array<{ from: string; groupName: string }> {
  const excludeSet = new Set<string>();
  for (const name of excludeGroupNames) {
    const g = findKpopGroup(name);
    if (g) {
      excludeSet.add(g.name);
    }
  }

  const names: Array<{ from: string; groupName: string }> = [];
  for (const group of KPOP_GROUPS) {
    if (excludeSet.has(group.name)) continue;
    names.push({ from: group.name, groupName: group.name });
    if (group.nameEn) names.push({ from: group.nameEn, groupName: group.name });
    for (const alias of group.aliases) {
      names.push({ from: alias, groupName: group.name });
    }
    for (const member of group.members) {
      names.push({ from: member.name, groupName: group.name });
      if (member.nameEn) names.push({ from: member.nameEn, groupName: group.name });
      if (member.aliases) {
        for (const alias of member.aliases) {
          names.push({ from: alias, groupName: group.name });
        }
      }
    }
  }
  names.sort((a, b) => b.from.length - a.from.length);
  return names;
}

/**
 * V680: 멤버 이름으로 소속 그룹 찾기 (역방향 조회)
 * 개별 멤버 이름이 characterMetadata에 저장된 경우 그룹 정보 복원용
 */
export function findGroupByMemberName(memberName: string): { group: KpopGroup; member: KpopMember } | null {
  const normalized = memberName.trim();
  const normalizedLower = normalized.toLowerCase();
  for (const group of KPOP_GROUPS) {
    for (const member of group.members) {
      if (member.name === normalized || member.nameEn?.toLowerCase() === normalizedLower) {
        return { group, member };
      }
      if (member.aliases) {
        for (const alias of member.aliases) {
          if (alias === normalized || alias.toLowerCase() === normalizedLower) {
            return { group, member };
          }
        }
      }
    }
  }
  return null;
}
