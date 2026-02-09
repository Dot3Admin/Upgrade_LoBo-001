const STORAGE_KEY = 'mydelu_casting_prefs_v1';

export interface CastingPrefs {
  maleBias: string;
  femaleBias: string;
  groupName: string;
  myNickname: string;
}

const EMPTY: CastingPrefs = { maleBias: '', femaleBias: '', groupName: '', myNickname: '' };

export function loadCastingPrefs(): CastingPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    return {
      maleBias: typeof parsed.maleBias === 'string' ? parsed.maleBias.trim() : '',
      femaleBias: typeof parsed.femaleBias === 'string' ? parsed.femaleBias.trim() : '',
      groupName: typeof parsed.groupName === 'string' ? parsed.groupName.trim() : '',
      myNickname: typeof parsed.myNickname === 'string' ? parsed.myNickname.trim() : '',
    };
  } catch {
    return { ...EMPTY };
  }
}

export function saveCastingPrefs(prefs: CastingPrefs): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

const KNOWN_GROUP_NAMES = [
  '트와이스', 'TWICE', 'BTS', '방탄소년단', 'EXO', '엑소',
  'BLACKPINK', '블랙핑크', 'SEVENTEEN', '세븐틴', 'NCT',
  'STRAY KIDS', '스트레이 키즈', 'ENHYPEN', '엔하이픈',
  'ITZY', '있지', 'AESPA', '에스파', 'IVE', '아이브',
  'TXT', '투모로우바이투게더', 'ATEEZ', '에이티즈',
  'LE SSERAFIM', '르세라핌', 'NMIXX', 'NEWJEANS', '뉴진스',
  'RIIZE', '라이즈', 'TREASURE', '트레저', 'MONSTA X',
  'GOT7', '갓세븐', 'RED VELVET', '레드벨벳', 'MAMAMOO', '마마무',
  'GIDLE', '(여자)아이들', 'BTOB', '비투비', 'SHINEE', '샤이니',
  'SUPER JUNIOR', '슈퍼주니어', 'BIGBANG', '빅뱅',
  'WINNER', '위너', 'IKON', '아이콘', 'DAY6', '데이식스',
  'ASTRO', '아스트로', 'THE BOYZ', '더보이즈',
  'STAYC', '스테이씨', 'VIVIZ', '비비지', 'WJSN', '우주소녀',
  'DREAMCATCHER', '드림캐쳐', 'LOONA', '이달의소녀',
  'ZEROBASEONE', 'ZB1', '제로베이스원', 'BOYNEXTDOOR', '보이넥스트도어',
  'TWS', 'PLAVE', '플레이브', 'XIKERS', '싸이커스',
];

export function applyCasting(title: string, prefs: CastingPrefs): string {
  let result = title;

  if (prefs.myNickname) {
    result = result.replace(/나\([^)]+\)/g, `나(${prefs.myNickname})`);
  }

  if (prefs.maleBias) {
    result = result.replace(/\b[A-Z]{2,}\b/g, prefs.maleBias);
  }

  if (prefs.femaleBias) {
    result = result.replace(/○○/g, prefs.femaleBias);
  }

  if (prefs.groupName) {
    for (const known of KNOWN_GROUP_NAMES) {
      if (result.includes(known)) {
        result = result.split(known).join(prefs.groupName);
      }
    }
  }

  return result;
}
