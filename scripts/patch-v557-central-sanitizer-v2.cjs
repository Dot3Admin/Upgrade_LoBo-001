const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Replace the V557 pattern with a more precise one that only matches character+genre legacy format
const oldV557 = `  // 🎬 V557: "X vs Y" 패턴 첫 줄 제거 (캐릭터+장르 레거시 형식)
  // 모든 렌더링 경로에서 공통 적용 (watchModeTurns, sceneHistory, displayedMessages)
  const lines = result.split("\\n");
  if (lines.length > 0 && /^.+ vs .+/.test(lines[0].trim())) {
    lines.shift();
    while (lines.length > 0 && lines[0].trim() === "") {
      lines.shift();
    }
    result = lines.join("\\n");
  }`;

// Improved pattern: Must end with a known genre keyword
// Genres: 로맨스, 판타지, 빙의, 액션, 드라마, 코미디, 스릴러, 호러, SF, 미스터리, 기타, romance, fantasy, action, etc.
const newV557 = `  // 🎬 V557: "X vs Y 장르" 레거시 패턴 첫 줄 제거
  // 모든 렌더링 경로에서 공통 적용 (watchModeTurns, sceneHistory, displayedMessages)
  // 정밀 매칭: "캐릭터 vs 캐릭터 장르키워드" 형식만 제거 (정상 스토리 첫 줄 보호)
  const genreKeywords = "로맨스|판타지|빙의|액션|드라마|코미디|스릴러|호러|미스터리|기타|romance|fantasy|action|drama|comedy|thriller|horror|mystery|sf|other|fanfic";
  const v557Pattern = new RegExp(\`^.+\\\\s+(vs|VS)\\\\s+.+\\\\s+(\${genreKeywords})\\\\s*$\`, "i");
  const lines = result.split("\\n");
  if (lines.length > 0 && v557Pattern.test(lines[0].trim())) {
    lines.shift();
    while (lines.length > 0 && lines[0].trim() === "") {
      lines.shift();
    }
    result = lines.join("\\n");
  }`;

if (content.includes(oldV557)) {
  content = content.replace(oldV557, newV557);
  console.log('[V557.1] Updated to precise genre-based pattern matching');
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557.1] Central sanitizer v2 patch complete');
} else {
  console.log('[V557.1] Could not find old V557 pattern, checking if already updated...');
  if (content.includes('genreKeywords')) {
    console.log('[V557.1] Already using precise pattern matching');
  } else {
    console.log('[V557.1] ERROR: Pattern not found');
  }
}
