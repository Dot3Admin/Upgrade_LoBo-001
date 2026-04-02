const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Step 3: 보관함 제목 편집 로직 수정 - 저작권 경고 적용
const oldVaultEdit = `<button
                              onClick={(e) => {
                                e.stopPropagation();
                                const newTitle = prompt(
                                  t("callnask:archive.editTitlePrompt") || "새 제목을 입력하세요:",
                                  fanfic.title
                                );
                                if (newTitle && newTitle.trim() && newTitle !== fanfic.title) {
                                  const updated = savedFanficsList.map((f) =>
                                    f.id === fanfic.id ? { ...f, title: newTitle.trim() } : f
                                  );
                                  setSavedFanficsList(updated);
                                  localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-cyan-400 transition-colors"
                              title={t("callnask:archive.editTitle") || "제목 편집"}
                              data-testid={\`edit-title-\${fanfic.id}\`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>`;

const newVaultEdit = `<button
                              onClick={(e) => {
                                e.stopPropagation();
                                const newTitle = prompt(
                                  t("callnask:title.editTitlePrompt") || "새 제목을 입력하세요:",
                                  fanfic.title
                                );
                                if (newTitle && newTitle.trim() && newTitle !== fanfic.title) {
                                  setPendingTitleSave({
                                    fanficId: fanfic.id,
                                    newTitle: newTitle.trim()
                                  });
                                  setShowCopyrightWarning(true);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-cyan-400 transition-colors"
                              title={t("callnask:title.editTitle") || "제목 편집"}
                              data-testid={\`edit-title-\${fanfic.id}\`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>`;

if (content.includes(oldVaultEdit)) {
  content = content.replace(oldVaultEdit, newVaultEdit);
  console.log('✓ Step 3: 보관함 제목 편집 로직 수정됨 (저작권 경고 적용)');
} else {
  console.log('✗ Step 3: 삽입 지점을 찾을 수 없음');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
