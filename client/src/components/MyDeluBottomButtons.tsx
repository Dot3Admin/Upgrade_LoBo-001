import { useTranslation } from "react-i18next";

interface MyDeluBottomButtonsProps {
  hasCharacters: boolean;
  onGenreClick: () => void;
  onPlotPreviewClick: () => void;
  onStorageClick: () => void;
  onCreateStoryClick: () => void;
  isCreating?: boolean;
}

export function MyDeluBottomButtons({
  hasCharacters,
  onGenreClick,
  onPlotPreviewClick,
  onStorageClick,
  onCreateStoryClick,
  isCreating = false,
}: MyDeluBottomButtonsProps) {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith("ko") ? "ko" : "en";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onGenreClick}
        disabled={!hasCharacters}
        className={`w-full py-3 rounded-xl text-base font-medium transition-all ${
          hasCharacters
            ? "bg-slate-700 text-white hover:bg-slate-600"
            : "bg-slate-800/50 text-slate-500 cursor-not-allowed"
        }`}
        data-testid="button-genre-select"
      >
        {lang === "ko" ? "장르 선택" : "Select Genre"}
      </button>

      <button
        type="button"
        onClick={onPlotPreviewClick}
        disabled={!hasCharacters}
        className={`w-full py-3 rounded-xl text-base font-medium transition-all ${
          hasCharacters
            ? "bg-slate-600 text-white hover:bg-slate-500"
            : "bg-slate-800/50 text-slate-500 cursor-not-allowed"
        }`}
        data-testid="button-plot-preview"
      >
        {lang === "ko" ? "줄거리 미리보기" : "Plot Preview"}
      </button>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onStorageClick}
          className="flex-shrink-0 px-6 py-3 rounded-xl text-base font-medium bg-orange-500 text-white hover:bg-orange-400 transition-all"
          data-testid="button-storage"
        >
          {lang === "ko" ? "보관함" : "Storage"}
        </button>

        <button
          type="button"
          onClick={onCreateStoryClick}
          disabled={!hasCharacters || isCreating}
          className={`flex-1 py-3 rounded-xl text-base font-medium transition-all ${
            hasCharacters && !isCreating
              ? "bg-pink-600 text-white hover:bg-pink-500"
              : "bg-slate-800/50 text-slate-500 cursor-not-allowed"
          }`}
          data-testid="button-create-story"
        >
          {isCreating
            ? lang === "ko"
              ? "생성 중..."
              : "Creating..."
            : lang === "ko"
              ? "나만의 소설 만들기"
              : "Create My Story"}
        </button>
      </div>
    </div>
  );
}
