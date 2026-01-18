const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// AlertDialog를 shadcn 구조로 변경 (AlertDialogFooter, AlertDialogCancel, AlertDialogAction 사용)
const oldAlertDialog = `<AlertDialog open={showCopyrightWarning} onOpenChange={setShowCopyrightWarning}>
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
        </AlertDialog>`;

const newAlertDialog = `<AlertDialog open={showCopyrightWarning} onOpenChange={setShowCopyrightWarning}>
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
            <AlertDialogFooter className="flex flex-row justify-end gap-3 mt-4">
              <AlertDialogCancel
                onClick={() => {
                  setPendingTitleSave(null);
                }}
                className="flex-1 bg-slate-700 text-slate-300 hover:bg-slate-600 border-0"
              >
                {t('callnask:title.copyrightCancel')}
              </AlertDialogCancel>
              <AlertDialogAction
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
                  setPendingTitleSave(null);
                }}
                className="flex-1 bg-amber-600 text-white hover:bg-amber-500"
              >
                {t('callnask:title.copyrightConfirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>`;

if (content.includes(oldAlertDialog)) {
  content = content.replace(oldAlertDialog, newAlertDialog);
  console.log('✓ AlertDialog를 shadcn 구조로 수정됨 (접근성 개선)');
} else {
  console.log('✗ AlertDialog 패턴을 찾을 수 없음 - 수동 확인 필요');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
