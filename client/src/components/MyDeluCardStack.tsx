import { useState, type KeyboardEvent, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, User } from "lucide-react";

interface MyDeluCardStackProps {
  characters: string[];
  onCharactersChange: (chars: string[]) => void;
  onAddMe: () => void;
  hasPersona: boolean;
  meLabel: string;
  parseDisplayName: (name: string) => string;
  onGenreClick: () => void;
  onPlotPreviewClick: () => void;
  onStorageClick: () => void;
  onCreateStoryClick: () => void;
  isCreating?: boolean;
}

const ONBOARDING_MESSAGES = {
  noCharacters: {
    ko: `"누구를 상상하고 있나요? "
이름 하나면
당신의 '망상'은
이미 소설이 됩니다."`,
    en: `"Who are you imagining?"
With just a name,
your 'fantasy'
becomes a story.`,
  },
  hasCharacters: {
    ko: `나를 추가해 보세요.
주인공이 되어 그와 직접 눈을
맞출 수 있습니다."`,
    en: `Try adding yourself.
Become the main character
and meet them eye to eye.`,
  },
  hasMe: {
    ko: `취향의 농도를 결정하세요.
"장르를 선택"하면
더 깊은 이야기가 열립니다.`,
    en: `Decide the intensity of your taste.
"Select a genre"
to unlock deeper stories.`,
  },
};

export function MyDeluCardStack({
  characters,
  onCharactersChange,
  onAddMe,
  hasPersona,
  meLabel,
  parseDisplayName,
  onGenreClick,
  onPlotPreviewClick,
  onStorageClick,
  onCreateStoryClick,
  isCreating = false,
}: MyDeluCardStackProps) {
  const { i18n } = useTranslation();
  const [inputValue, setInputValue] = useState("");

  const lang = i18n.language?.startsWith("ko") ? "ko" : "en";
  const hasCharacters = characters.length > 0;
  const hasMe = characters.some((c) => c.includes("(") && c.includes(")"));

  const getOnboardingMessage = () => {
    if (!hasCharacters) {
      return ONBOARDING_MESSAGES.noCharacters[lang];
    }
    if (hasMe) {
      return ONBOARDING_MESSAGES.hasMe[lang];
    }
    return ONBOARDING_MESSAGES.hasCharacters[lang];
  };

  const handleAddCharacter = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !characters.includes(trimmed)) {
      onCharactersChange([...characters, trimmed]);
    }
  };

  const handleRemoveCharacter = (index: number) => {
    onCharactersChange(characters.filter((_, i) => i !== index));
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;

    if (e.key === "Enter" && inputValue.trim()) {
      e.preventDefault();
      handleAddCharacter(inputValue.trim());
      setInputValue("");
    } else if (e.key === "Backspace" && !inputValue && characters.length > 0) {
      handleRemoveCharacter(characters.length - 1);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value.includes(",")) {
      const parts = value
        .split(",")
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      if (parts.length > 0) {
        parts.forEach((part) => handleAddCharacter(part));
        setInputValue("");
        return;
      }
    }
    setInputValue(value);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 relative px-4 pt-2 pb-4">
        <div
          className="absolute left-4 right-4 top-[180px] h-12 rounded-t-2xl"
          style={{
            background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
            zIndex: 1,
          }}
        >
          <div className="flex items-center justify-center h-full">
            <span className="text-white/60 text-sm font-medium">
              {lang === "ko" ? "장르 선택" : "Select Genre"}
            </span>
          </div>
        </div>

        <div
          className="absolute left-4 right-4 top-[220px] h-12 rounded-t-2xl"
          style={{
            background: "linear-gradient(135deg, #374151 0%, #1f2937 100%)",
            zIndex: 0,
          }}
        >
          <div className="flex items-center justify-center h-full">
            <span className="text-white/40 text-sm font-medium">
              {lang === "ko" ? "줄거리 미리보기" : "Plot Preview"}
            </span>
          </div>
        </div>

        <div
          className="relative rounded-2xl p-4 space-y-4"
          style={{
            background: "linear-gradient(135deg, #f8b4c4 0%, #e091a8 100%)",
            zIndex: 10,
          }}
          data-testid="card-character-input"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">
              {lang === "ko" ? "인물 입력" : "Character Input"}
            </h2>
            <button
              type="button"
              onClick={onAddMe}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                hasPersona && hasMe
                  ? "bg-purple-700 text-white/60 cursor-not-allowed"
                  : "bg-purple-700 text-white hover:bg-purple-600"
              }`}
              disabled={hasPersona && hasMe}
              data-testid="button-add-me"
            >
              <User className="w-4 h-4" />
              {lang === "ko" ? "나 추가" : "+ Me"}
            </button>
          </div>

          <div
            className="flex flex-wrap gap-2 items-center p-3 rounded-xl min-h-[48px]"
            style={{
              background: "rgba(255, 255, 255, 0.3)",
              border: "1px solid rgba(139, 92, 246, 0.3)",
            }}
          >
            {characters.map((char, idx) => (
              <div
                key={`char-chip-${idx}`}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-700/80 rounded-full text-sm text-white"
                data-testid={`chip-character-${idx}`}
              >
                <span>{parseDisplayName(char)}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCharacter(idx)}
                  className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                  data-testid={`button-remove-character-${idx}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            <input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              placeholder={
                lang === "ko"
                  ? "(필수) 등장인물의 이름을 입력하세요."
                  : "(Required) Enter character names."
              }
              className="flex-1 min-w-[150px] bg-transparent text-slate-700 placeholder-slate-500/70 text-sm focus:outline-none"
              data-testid="input-character-name"
            />
          </div>

          <div className="text-slate-800/90 text-base leading-relaxed whitespace-pre-line px-1">
            {getOnboardingMessage()}
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 space-y-2">
        <button
          type="button"
          onClick={onGenreClick}
          disabled={!hasCharacters}
          className={`w-full py-3.5 rounded-xl text-base font-medium transition-all ${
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
          className={`w-full py-3.5 rounded-xl text-base font-medium transition-all ${
            hasCharacters
              ? "bg-slate-600 text-white hover:bg-slate-500"
              : "bg-slate-800/50 text-slate-500 cursor-not-allowed"
          }`}
          data-testid="button-plot-preview"
        >
          {lang === "ko" ? "줄거리 미리보기" : "Plot Preview"}
        </button>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onStorageClick}
            className="flex-shrink-0 px-6 py-3.5 rounded-xl text-base font-medium bg-orange-500 text-white hover:bg-orange-400 transition-all"
            data-testid="button-storage"
          >
            {lang === "ko" ? "보관함" : "Storage"}
          </button>

          <button
            type="button"
            onClick={onCreateStoryClick}
            disabled={!hasCharacters || isCreating}
            className={`flex-1 py-3.5 rounded-xl text-base font-medium transition-all ${
              hasCharacters && !isCreating
                ? "bg-slate-800 text-white hover:bg-slate-700 border border-slate-600"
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
    </div>
  );
}
