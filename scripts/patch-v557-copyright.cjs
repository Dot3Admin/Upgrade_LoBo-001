const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Step 2: 저작권 경고 AlertDialog 추가 (기존 AlertDialog 뒤에)
const insertPoint = `</AlertDialog>

        {/* 🛡️ V537: 익명화 애니메이션 모달 */}`;

const copyrightDialogCode = `</AlertDialog>

        {/* V557: 저작권/초상권 경고 다이얼로그 */}
        <AlertDialog open={showCopyrightWarning} onOpenChange={setShowCopyrightWarning}>
          <AlertDialogContent className="bg-slate-800 border-slate-700 max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-amber-400 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                {t('callnask:title.copyrightWarningTitle')}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-300 text-sm leading-relaxed">
                {t('callnask:title.copyrightWarningMessage')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => {
                  setShowCopyrightWarning(false);
                  setPendingTitleSave(null);
                }}
                className="flex-1 px-4 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
              >
                {t('callnask:title.copyrightCancel')}
              </button>
              <button
                onClick={() => {
                  if (pendingTitleSave) {
                    const newTitle = pendingTitleSave.newTitle;
                    const targetFanficId = pendingTitleSave.fanficId;
                    
                    if (!targetFanficId || targetFanficId === '' || targetFanficId === editingFanficId) {
                      setScenarioFields(prev => ({ ...prev, title: newTitle }));
                    }
                    
                    if (targetFanficId && targetFanficId !== '') {
                      const updated = savedFanficsList.map((f) =>
                        f.id === targetFanficId ? {
                          ...f,
                          title: newTitle,
                          scenarioFields: { ...f.scenarioFields, title: newTitle }
                        } : f
                      );
                      setSavedFanficsList(updated);
                      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
                    }
                    
                    toast({
                      title: t('callnask:title.titleSaved'),
                      duration: 2000,
                    });
                  }
                  setShowCopyrightWarning(false);
                  setPendingTitleSave(null);
                }}
                className="flex-1 px-4 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition-colors font-medium"
              >
                {t('callnask:title.copyrightConfirm')}
              </button>
            </div>
          </AlertDialogContent>
        </AlertDialog>

        {/* 🛡️ V537: 익명화 애니메이션 모달 */}`;

if (content.includes(insertPoint) && !content.includes('copyrightWarningTitle')) {
  content = content.replace(insertPoint, copyrightDialogCode);
  console.log('✓ Step 2: 저작권 경고 AlertDialog 추가됨');
} else if (content.includes('copyrightWarningTitle')) {
  console.log('⚠ Step 2: 저작권 경고 다이얼로그가 이미 존재함');
} else {
  console.log('✗ Step 2: 삽입 지점을 찾을 수 없음');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
