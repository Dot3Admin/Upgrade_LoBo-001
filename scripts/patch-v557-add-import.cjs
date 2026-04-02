const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// AlertDialogAction import 추가
const oldImport = `AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";`;

const newImport = `AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";`;

if (content.includes(oldImport)) {
  content = content.replace(oldImport, newImport);
  console.log('✓ AlertDialogAction import 추가됨');
} else {
  console.log('✗ Import 패턴을 찾을 수 없음');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
