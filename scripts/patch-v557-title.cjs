const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Step 1: generateAutoTitle 함수 추가 (savedFanficsList useState 뒤에)
const insertPoint1 = 'const [savedFanficsList, setSavedFanficsList] = useState<SavedFanfic[]>([]);';

// 정규식에서 $는 $$로 이스케이핑해야 함 (replace의 특수문자)
const generateAutoTitleCode = `const [savedFanficsList, setSavedFanficsList] = useState<SavedFanfic[]>([]);

  // V557: 자동 제목 생성 함수 - "무제_날짜_번호" 형식
  const generateAutoTitle = useCallback((existingTitles: string[] = []) => {
    const untitledWord = t('callnask:title.untitled') || '무제';
    const today = new Date();
    const dateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    
    // 오늘 날짜로 시작하는 무제 제목들 중 가장 큰 번호 찾기
    const todayPattern = new RegExp('^' + untitledWord + '_' + dateStr + '_(\\\\d+)$$');
    let maxNum = 0;
    
    existingTitles.forEach(title => {
      const match = title.match(todayPattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    
    return untitledWord + '_' + dateStr + '_' + String(maxNum + 1).padStart(3, '0');
  }, [t]);

  // V557: 저작권 경고 상태
  const [showCopyrightWarning, setShowCopyrightWarning] = useState(false);
  const [pendingTitleSave, setPendingTitleSave] = useState<{
    fanficId: string;
    newTitle: string;
  } | null>(null);`;

if (content.includes(insertPoint1) && !content.includes('generateAutoTitle')) {
  content = content.replace(insertPoint1, generateAutoTitleCode);
  console.log('✓ Step 1: generateAutoTitle 함수 및 상태 변수 추가됨');
} else if (content.includes('generateAutoTitle')) {
  console.log('⚠ Step 1: generateAutoTitle이 이미 존재함');
} else {
  console.log('✗ Step 1: 삽입 지점을 찾을 수 없음');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
