import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STREAM_MAX_PARA = 480;

const isInsideQuote = (text: string, pos: number): boolean => {
  const before = text.substring(0, pos);
  const dqCount = (before.match(/[""\u201C\u201D]/g) || []).length;
  const sqCount = (before.match(/['']/g) || []).length;
  const jqCount = (before.match(/[「」『』]/g) || []).length;
  return (dqCount % 2 !== 0) || (sqCount % 2 !== 0) || (jqCount % 2 !== 0);
};

const findBestSplitPoint = (text: string, maxPos: number): number => {
  const SENT_END = /[.!?…。！？]\s*/g;
  let bestSentEnd = -1;
  let m;
  while ((m = SENT_END.exec(text)) !== null) {
    const endPos = m.index + m[0].length;
    if (endPos > maxPos) break;
    if (!isInsideQuote(text, m.index)) {
      bestSentEnd = endPos;
    }
  }
  if (bestSentEnd > 40) return bestSentEnd;

  let lastNewline = -1;
  for (let i = maxPos; i >= 40; i--) {
    if (text[i] === '\n') { lastNewline = i + 1; break; }
  }
  if (lastNewline > 40) return lastNewline;

  let lastSpace = -1;
  for (let i = maxPos; i >= 40; i--) {
    if (text[i] === ' ' || text[i] === '\t') { lastSpace = i + 1; break; }
  }
  if (lastSpace > 40) return lastSpace;

  return maxPos;
};

function simulateStreamingGuard(fullText: string, chunkSize: number = 50): string[] {
  let streamParaBuffer = '';
  let forcedSplits = 0;
  let promotedNewlines = 0;
  const emitted: string[] = [];

  const onChunk = (text: string) => { emitted.push(text); };

  const flushParaBuffer = (flush: 'partial' | 'final') => {
    if (!streamParaBuffer) return;

    while (streamParaBuffer.length > STREAM_MAX_PARA) {
      const existingBreak = streamParaBuffer.indexOf('\n\n');
      if (existingBreak >= 0 && existingBreak < STREAM_MAX_PARA) {
        const toSend = streamParaBuffer.substring(0, existingBreak + 2);
        streamParaBuffer = streamParaBuffer.substring(existingBreak + 2);
        if (toSend.length > 0) {
          onChunk(toSend);
        }
        continue;
      }

      const splitPos = findBestSplitPoint(streamParaBuffer, STREAM_MAX_PARA);
      const toSend = streamParaBuffer.substring(0, splitPos).trimEnd();
      streamParaBuffer = streamParaBuffer.substring(splitPos).trimStart();

      if (toSend.length > 0) {
        onChunk(toSend + '\n\n');
        forcedSplits++;
      }
    }

    if (flush === 'partial') {
      const existingBreak = streamParaBuffer.indexOf('\n\n');
      if (existingBreak >= 0) {
        const toSend = streamParaBuffer.substring(0, existingBreak + 2);
        streamParaBuffer = streamParaBuffer.substring(existingBreak + 2);
        if (toSend.length > 0) {
          onChunk(toSend);
        }
      }
      const singleNl = streamParaBuffer.indexOf('\n');
      if (singleNl >= 0 && singleNl < streamParaBuffer.length - 1) {
        const promoted = streamParaBuffer.substring(0, singleNl).trimEnd() + '\n\n';
        streamParaBuffer = streamParaBuffer.substring(singleNl + 1).trimStart();
        if (promoted.length > 2) {
          onChunk(promoted);
          promotedNewlines++;
        }
      }
    }

    if (flush === 'final' && streamParaBuffer.length > 0) {
      onChunk(streamParaBuffer);
      streamParaBuffer = '';
    }
  };

  for (let i = 0; i < fullText.length; i += chunkSize) {
    const chunk = fullText.substring(i, i + chunkSize);
    streamParaBuffer += chunk;
    flushParaBuffer('partial');
  }
  flushParaBuffer('final');

  return emitted;
}

console.log('=== V685 Streaming Paragraph Guard Tests ===\n');

let allPassed = true;
function assert(condition: boolean, msg: string) {
  if (!condition) { console.error(`[FAIL] ${msg}`); allPassed = false; }
  else { console.log(`[PASS] ${msg}`); }
}

console.log('--- Test A: No brick text (language-neutral, 3000+ chars without breaks) ---');

const koBase = '그의 목소리는 낮고 건조했다. 마치 감정을 잃어버린 로봇처럼, 그는 계약의 조항만을 되풀이할 뿐이었다. 학원 내에서 벌어지는 계약 연애. 그것은 달콤한 로맨스가 아니라, 철저히 계산된 비즈니스였다. 나는 숨을 깊게 들이쉬었다. 정국의 차가운 태도와는 달리, 내 마음은 이미 그에게 깊이 빠져들고 있었다. 그것이 가장 큰 문제였다. 계약 연애는 시작부터 불공평했다. 나는 그를 진심으로 좋아하게 될까 봐 두려웠고, 그는 나를 그저 계약 상대로만 여길까 봐 불안했다. 빈 강의실에는 우리 둘의 숨소리만이 무겁게 울렸다. 텅 빈 의자들이 마치 우리의 불안한 관계를 대변하는 듯했다. 나는 떨리는 손으로 계약서에 서명했다. 어쩌면 이 선택이, 내 인생에서 가장 어리석은 짓일지도 모른다. 하지만 멈출 수 없었다. 나는 이미 정국이라는 덫에 걸려 있었다. 며칠 후, 학원은 온통 축제 준비로 떠들썩했다. 나는 무대 장식을 맡아 분주하게 움직였고, 정국은 댄스 동아리 학생들과 함께 연습에 몰두했다. 우리의 계약 연애는 철저히 비밀에 부쳐졌다. 학원 사람들은 우리가 그저 평범한 동료인 줄만 알았다. 하지만 나는 정국의 작은 행동 하나하나에 의미를 부여하며, 혼자만의 로맨스를 키워나갔다. 그의 시선이 잠시라도 내게 머무는 날에는, 온종일 가슴이 두근거렸다. 그 목소리를 듣는 날에는, 마치 꿈을 꾸는 듯한 기분에 휩싸였다. 어느 날 저녁, 나는 늦게까지 남아 무대 장식을 마무리하고 있었다. 텅 빈 강당에는 희미한 조명만이 켜져 있었고, 나는 붓을 든 채 멍하니 서 있었다. 그때, 강당 문이 열리며 정국이 들어왔다. 그는 땀에 젖은 머리카락을 쓸어넘기며, 나를 향해 걸어왔다. 그의 눈빛은 평소의 차가운 모습과는 달리, 어딘가 부드러워 보였다. ';
let koFixture = '';
while (koFixture.length < 3200) koFixture += koBase;

assert(!koFixture.includes('\n'), 'KO fixture has no newlines (pure brick)');
assert(koFixture.length >= 3000, `KO fixture is ${koFixture.length} chars (>=3000)`);

const koEmitted = simulateStreamingGuard(koFixture, 60);
const koReconstructed = koEmitted.join('');
const koDoubleBreaks = (koReconstructed.match(/\n\n/g) || []).length;

assert(koDoubleBreaks >= 3, `KO: ${koDoubleBreaks} paragraph breaks found (>=3 required)`);

const koSegments = koReconstructed.split(/\n\n+/).filter(s => s.trim());
const maxSegLen = Math.max(...koSegments.map(s => s.length));
assert(maxSegLen <= STREAM_MAX_PARA + 50, `KO: max segment ${maxSegLen} chars (<= ${STREAM_MAX_PARA + 50})`);

console.log(`  KO result: ${koDoubleBreaks} breaks, ${koSegments.length} segments, max segment: ${maxSegLen} chars`);

const enFixture = 'The morning light filtered through the dusty windows of the old library, casting long shadows across the wooden floor. Sarah had been sitting in the same chair for hours, her eyes fixed on the yellowed pages of a book she had found tucked away in the corner shelf. The words seemed to dance before her eyes, telling tales of a world she had never imagined could exist. She turned another page carefully, afraid that the ancient paper might crumble at her touch. Outside, the rain had started again, drumming a steady rhythm against the glass panes. The sound was oddly comforting, like a lullaby sung by the sky itself. She pulled her cardigan tighter around her shoulders and continued reading. The protagonist of the story was a young woman not unlike herself, lost in a world of magic and mystery. Each chapter revealed new secrets, new dangers, and new alliances that kept Sarah on the edge of her seat. She could almost hear the clash of swords and the whisper of spells as she read. The library around her faded away, replaced by enchanted forests and towering castles. Hours passed without her noticing. The librarian, Mr. Henderson, had long since given up trying to get her attention. He watched from behind his desk with a knowing smile, remembering the days when he too had been lost in the magic of books. The old clock on the wall ticked steadily, marking the passage of time that Sarah was blissfully unaware of. When she finally looked up, the library was bathed in the golden light of sunset. She blinked, momentarily confused about where she was. The real world seemed duller somehow, less vibrant than the world within the pages. She closed the book gently, pressing it against her chest as if to hold onto the magic just a little longer. Tomorrow she would return, she promised herself. Tomorrow she would continue the adventure. But tonight, she had her own world to navigate, with its own challenges and mysteries, none of which involved magic swords or enchanted forests. She stood up slowly, feeling the stiffness in her legs from sitting too long. As she walked toward the exit, she noticed something she had not seen before.';

assert(!enFixture.includes('\n'), 'EN fixture has no newlines (pure brick)');
assert(enFixture.length > 1500, `EN fixture is ${enFixture.length} chars (>1500)`);

const enEmitted = simulateStreamingGuard(enFixture, 80);
const enReconstructed = enEmitted.join('');
const enDoubleBreaks = (enReconstructed.match(/\n\n/g) || []).length;

assert(enDoubleBreaks >= 2, `EN: ${enDoubleBreaks} paragraph breaks found (>=2 required)`);

const enSegments = enReconstructed.split(/\n\n+/).filter(s => s.trim());
const enMaxSegLen = Math.max(...enSegments.map(s => s.length));
assert(enMaxSegLen <= STREAM_MAX_PARA + 50, `EN: max segment ${enMaxSegLen} chars (<= ${STREAM_MAX_PARA + 50})`);

console.log(`  EN result: ${enDoubleBreaks} breaks, ${enSegments.length} segments, max segment: ${enMaxSegLen} chars\n`);

console.log('--- Test B: Dialogue protection (no split inside quotes) ---');

const dialogueFixture = '나는 그를 바라보았다. 그의 눈빛이 흔들리고 있었다. "정국아, 우리 이 계약 정말 끝까지 할 수 있을까? 나는 점점 불안해지고 있어. 이게 정말 맞는 건지 모르겠어." 정국은 아무 말 없이 나를 바라보았다. 그의 표정은 읽을 수 없었다. 한참의 침묵이 흐른 뒤, 그가 입을 열었다. "계약은 계약이야. 감정을 섞지 마." 그 말이 가슴에 비수처럼 꽂혔다. 하지만 나는 울지 않았다. 울면 지는 거라고, 나 자신에게 되뇌었다. 빗소리만이 우리 사이를 채우고 있었다.';

const diaEmitted = simulateStreamingGuard(dialogueFixture, 40);
const diaReconstructed = diaEmitted.join('');

const quoteRegex = /"[^"]+"/g;
let quoteMatch;
let quoteBroken = false;
while ((quoteMatch = quoteRegex.exec(dialogueFixture)) !== null) {
  const original = quoteMatch[0];
  if (!diaReconstructed.includes(original)) {
    const partialCheck = original.replace(/\n\n/g, '');
    if (diaReconstructed.replace(/\n\n/g, '').includes(partialCheck)) {
      console.error(`[FAIL] Dialogue broken by \\n\\n: "${original.substring(0, 40)}..."`);
      quoteBroken = true;
    }
  }
}

assert(!quoteBroken, 'No dialogue lines were broken by forced paragraph splits');

const jaDialogue = '彼女は静かに言った。「私たちの関係は、もう終わりにしましょう。これ以上続けても、お互いを傷つけるだけです。」彼は驚いた表情で彼女を見つめた。窓の外では桜の花びらが舞っていた。まるで二人の別れを見守るかのように。長い沈黙の後、彼は口を開いた。「分かった。でも、一つだけ言わせてくれ。」';

const jaEmitted = simulateStreamingGuard(jaDialogue, 30);
const jaReconstructed = jaEmitted.join('');

const jaQuoteRegex = /「[^」]+」/g;
let jaQuoteBroken = false;
let jaQm;
while ((jaQm = jaQuoteRegex.exec(jaDialogue)) !== null) {
  if (!jaReconstructed.includes(jaQm[0])) {
    jaQuoteBroken = true;
    console.error(`[FAIL] JA dialogue broken: "${jaQm[0].substring(0, 30)}..."`);
  }
}
assert(!jaQuoteBroken, 'JA: No Japanese dialogue (「」) broken by forced splits');
console.log('');

console.log('--- Test C: Multi-language (ko + en minimum) ---');

assert(koDoubleBreaks >= 3, `C-KO: Korean brick text was split (${koDoubleBreaks} breaks)`);
assert(enDoubleBreaks >= 2, `C-EN: English brick text was split (${enDoubleBreaks} breaks)`);

const jaBase = '朝の光が古い図書館の窓から差し込み、木の床に長い影を落としていた。彼女は何時間も同じ椅子に座り、棚の隅に隠されていた本の黄ばんだページに目を固定していた。その言葉は彼女の目の前で踊っているようだった。外では再び雨が降り始め、ガラス窓に安定したリズムを刻んでいた。その音は不思議と心地よく、空自身が歌う子守唄のようだった。彼女はカーディガンを肩にきつく引き寄せ、読み続けた。物語の主人公は彼女自身と似た若い女性で、魔法と謎の世界に迷い込んでいた。各章は新しい秘密、新しい危険、新しい同盟を明らかにし、彼女を席の端に座らせ続けた。剣の衝突と呪文の囁きがほとんど聞こえるようだった。周りの図書館は消え去り、魔法の森とそびえ立つ城に置き換わった。何時間も気づかないうちに過ぎていた。';
let jaFixture = '';
while (jaFixture.length < 1500) jaFixture += jaBase;

const jaEmitted2 = simulateStreamingGuard(jaFixture, 50);
const jaReconstructed2 = jaEmitted2.join('');
const jaDoubleBreaks = (jaReconstructed2.match(/\n\n/g) || []).length;

assert(jaDoubleBreaks >= 1, `C-JA: Japanese brick text was split (${jaDoubleBreaks} breaks)`);
console.log(`  JA result: ${jaDoubleBreaks} breaks`);
console.log('');

console.log('--- Test D: Source code static verification ---');

const srcPath = path.resolve(__dirname, '../search/searchClient.ts');
const src = fs.readFileSync(srcPath, 'utf-8');

assert(src.includes('STREAM_MAX_PARA'), 'Source contains STREAM_MAX_PARA constant');
assert(src.includes('flushParaBuffer'), 'Source contains flushParaBuffer function');
assert(src.includes('findBestSplitPoint'), 'Source contains findBestSplitPoint function');
assert(src.includes('isInsideQuote'), 'Source contains isInsideQuote function');
assert(src.includes('[STREAM_FMT]'), 'Source contains STREAM_FMT log');
assert(src.includes("streamParaBuffer += safeToSend"), 'onChunk wired through paragraph guard');
assert(!src.includes("onChunk(safeToSend)"), 'Direct onChunk(safeToSend) no longer exists');

console.log('');
if (allPassed) {
  console.log('=== All V685 Streaming Paragraph Guard Tests PASSED ===');
} else {
  throw new Error('[FAIL] Some tests failed');
}
