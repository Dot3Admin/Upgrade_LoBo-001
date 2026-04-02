const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Fix 1: 날짜 포맷을 YYYYMMDD로 변경 (하이픈 제거) + 카운터 제로 패딩 제거
const oldGenerateAutoTitle = `const generateAutoTitle = useCallback((existingTitles: string[] = []) => {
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
  }, [t]);`;

const newGenerateAutoTitle = `const generateAutoTitle = useCallback((existingTitles: string[] = []) => {
    // V557: 무제_YYYYMMDD_N 형식 (하이픈 없음, 제로 패딩 없음)
    const untitledWord = t('callnask:title.untitled') || '무제';
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = year + month + day; // YYYYMMDD (no hyphens)
    
    // 오늘 날짜로 시작하는 무제 제목들 중 가장 큰 번호 찾기
    // 로케일 독립적: 무제/Untitled/無題 등 어떤 접두사든 동일 날짜 패턴 매칭
    const todayPattern = new RegExp('^' + untitledWord + '_' + dateStr + '_(\\\\d+)$$');
    let maxNum = 0;
    
    existingTitles.forEach(title => {
      const match = title.match(todayPattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    
    // 제로 패딩 없이 숫자만 반환
    return untitledWord + '_' + dateStr + '_' + (maxNum + 1);
  }, [t]);`;

if (content.includes(oldGenerateAutoTitle)) {
  content = content.replace(oldGenerateAutoTitle, newGenerateAutoTitle);
  console.log('✓ generateAutoTitle 형식 수정됨 (YYYYMMDD, 제로 패딩 제거)');
} else {
  console.log('✗ generateAutoTitle 패턴을 찾을 수 없음');
  
  // Alternative: Try a more flexible match
  const altPattern = /const generateAutoTitle = useCallback\(\(existingTitles: string\[\] = \[\]\) => \{[\s\S]*?return untitledWord \+ '_' \+ dateStr \+ '_' \+ String\(maxNum \+ 1\)\.padStart\(3, '0'\);\s*\}, \[t\]\);/;
  
  if (altPattern.test(content)) {
    content = content.replace(altPattern, newGenerateAutoTitle);
    console.log('✓ (대체 패턴) generateAutoTitle 형식 수정됨');
  } else {
    console.log('✗ 대체 패턴도 찾을 수 없음 - 수동 확인 필요');
  }
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
