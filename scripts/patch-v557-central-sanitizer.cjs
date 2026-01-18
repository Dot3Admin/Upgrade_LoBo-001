const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Check if already patched
if (content.includes('// 🎬 V557: "X vs Y" 패턴 첫 줄 제거')) {
  console.log('[V557] Central sanitizer patch already applied');
  process.exit(0);
}

// Find the exact pattern at the end of stripRoleLabelAndMetadata
const oldPattern = `  });

  return result;
};

// 📖 V520.18: 중앙 정수기`;

const newPattern = `  });

  // 🎬 V557: "X vs Y" 패턴 첫 줄 제거 (캐릭터+장르 레거시 형식)
  // 모든 렌더링 경로에서 공통 적용 (watchModeTurns, sceneHistory, displayedMessages)
  const lines = result.split("\\n");
  if (lines.length > 0 && /^.+ vs .+/.test(lines[0].trim())) {
    lines.shift();
    while (lines.length > 0 && lines[0].trim() === "") {
      lines.shift();
    }
    result = lines.join("\\n");
  }

  return result;
};

// 📖 V520.18: 중앙 정수기`;

if (content.includes(oldPattern)) {
  content = content.replace(oldPattern, newPattern);
  console.log('[V557] Added X vs Y pattern removal to stripRoleLabelAndMetadata');
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557] Central sanitizer patch complete');
} else {
  console.log('[V557] ERROR: Could not find pattern');
  console.log('[V557] Searching for return result in stripRoleLabelAndMetadata...');
  
  // More targeted search - find the forEach block end and return
  const forEachEnd = 'result = result.replace(placeholderPattern, `[${speaker}] $1`);';
  if (content.includes(forEachEnd)) {
    console.log('[V557] Found forEach block, applying targeted patch...');
    
    // Replace just the return statement before the next function comment
    content = content.replace(
      /(\s*result = result\.replace\(placeholderPattern, `\[\$\{speaker\}\] \$1`\);\s*\}\);\s*)(return result;\s*\};)(\s*\/\/ 📖 V520\.18)/,
      `$1// 🎬 V557: "X vs Y" 패턴 첫 줄 제거 (캐릭터+장르 레거시 형식)
  const lines = result.split("\\n");
  if (lines.length > 0 && /^.+ vs .+/.test(lines[0].trim())) {
    lines.shift();
    while (lines.length > 0 && lines[0].trim() === "") {
      lines.shift();
    }
    result = lines.join("\\n");
  }

  $2$3`
    );
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('[V557] Targeted patch applied');
  } else {
    console.log('[V557] ERROR: Could not find any matching pattern');
  }
}
