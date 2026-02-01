import { useState, useEffect, type KeyboardEvent, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, User, Edit3, RefreshCw, Settings2 } from "lucide-react";
import { GENRE_PRESETS, getRandomPreset, type GenrePreset } from "@/constants/genrePresets";

interface MyDeluHomeProps {
  onCreateNovel: (characters: string[], preset: GenrePreset, fields?: { coreSituation: string; storyDevelopment: string; worldview: string }) => void;
  onOpenStorage: () => void;
  hasPersona: boolean;
  userPersona: { alias: string } | null;
  onOpenPersonaModal: () => void;
  isGenerating?: boolean;
}

type OnboardingMessage = {
  noCharacters: string[];
  hasCharacters: string[];
  hasCharactersWithMe: string[];
};

const ONBOARDING_MESSAGES: OnboardingMessage = {
  noCharacters: [
    '"누구를 상상하고 있나요?"\n이름 하나면\n당신의 \'망상\'은\n이미 소설이 됩니다."',
  ],
  hasCharacters: [
    '취향의 농도를 결정하세요.\n"장르를 선택"하면\n더 깊은 이야기가 열립니다.',
  ],
  hasCharactersWithMe: [
    '나를 추가해 보세요.\n주인공이 되어 그와 직접 눈을\n맞출 수 있습니다."',
  ],
};

export function MyDeluHome({
  onCreateNovel,
  onOpenStorage,
  hasPersona,
  userPersona,
  onOpenPersonaModal,
  isGenerating = false,
}: MyDeluHomeProps) {
  const { t } = useTranslation();
  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [inputFocused, setInputFocused] = useState(false);

  const hasCharacters = characters.length >= 1;
  const hasMinCharacters = characters.length >= 2;
  const meLabel = hasPersona && userPersona ? `${t("callnask:characters.me")}(${userPersona.alias})` : "";
  const hasMe = characters.some((c) => c.startsWith(`${t("callnask:characters.me")}(`));

  const getOnboardingMessage = () => {
    if (!hasCharacters) {
      return ONBOARDING_MESSAGES.noCharacters[0];
    }
    if (hasPersona && !hasMe) {
      return ONBOARDING_MESSAGES.hasCharactersWithMe[0];
    }
    return ONBOARDING_MESSAGES.hasCharacters[0];
  };

  const handleAddCharacter = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !characters.includes(trimmed)) {
      setCharacters((prev) => [...prev, trimmed]);
    }
  };

  const handleRemoveCharacter = (index: number) => {
    setCharacters((prev) => prev.filter((_, i) => i !== index));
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
      const parts = value.split(",").map((p) => p.trim()).filter((p) => p.length > 0);
      if (parts.length > 0) {
        parts.forEach((part) => handleAddCharacter(part));
        setInputValue("");
        return;
      }
    }
    setInputValue(value);
  };

  const handleAddMe = () => {
    if (!hasPersona) {
      onOpenPersonaModal();
      return;
    }
    if (meLabel && !characters.includes(meLabel) && !hasMe) {
      setCharacters((prev) => [...prev, meLabel]);
    }
  };

  const handleCreateNovel = () => {
    if (!hasMinCharacters) return;
    const preset = getRandomPreset();
    onCreateNovel(characters, preset);
  };

  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      {/* 상단 배경 (라벤더) */}
      <div className="absolute inset-x-0 top-0 h-[120px] bg-[#c5b8d4]" />
      {/* 하단 배경 (다크) */}
      <div className="absolute inset-x-0 bottom-0 top-[120px] bg-[#1a1625]" />
      
      {/* 스택 레이아웃 컨테이너 */}
      <div className="flex-1 relative overflow-hidden">
        {/* 인물 입력 카드 (가장 아래 레이어 - z-10) */}
        <div 
          className="absolute inset-x-0 z-10 mx-4"
          style={{ top: "16px", bottom: "110px" }}
        >
          <div className="bg-[#e8a4b8] rounded-t-2xl h-full flex flex-col overflow-hidden shadow-lg">
            {/* 카드 헤더 */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#d4919f]/30">
              <h2 className="text-lg font-bold text-[#4a3347]">인물 입력</h2>
              <div className="flex items-center gap-2">
                {/* 나 추가 버튼 */}
                <button
                  type="button"
                  onClick={handleAddMe}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    hasMe
                      ? "bg-[#7a2d5b]/30 text-[#7a2d5b]/50 cursor-not-allowed"
                      : hasPersona
                        ? "bg-[#7a2d5b] text-white hover:bg-[#8a3d6b]"
                        : "bg-[#7a2d5b] text-white hover:bg-[#8a3d6b]"
                  }`}
                  disabled={hasMe}
                  data-testid="button-add-me-home"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>
                    {hasPersona
                      ? t("callnask:characters.addMe")
                      : t("callnask:characters.setProfile")}
                  </span>
                </button>
                {/* 프로필 편집 버튼 */}
                {hasPersona && (
                  <button
                    type="button"
                    onClick={onOpenPersonaModal}
                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#7a2d5b]/20 text-[#7a2d5b] hover:bg-[#7a2d5b]/30 transition-all"
                    title={t("callnask:characters.editProfile")}
                    data-testid="button-edit-profile-home"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 입력 필드 */}
            <div className="px-4 py-3">
              <div className="bg-[#d4919f]/40 rounded-full px-4 py-2 flex items-center gap-2 flex-wrap">
                {/* 캐릭터 칩들 */}
                {characters.map((char, idx) => (
                  <div
                    key={`char-${idx}`}
                    className="flex items-center gap-1.5 px-3 py-1 bg-[#7a2d5b]/80 rounded-full text-sm text-white"
                    data-testid={`chip-character-${idx}`}
                  >
                    <span>{char}</span>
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
                {/* 입력 필드 */}
                <input
                  type="text"
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleInputKeyDown}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder={characters.length === 0 ? "(필수) 등장인물의 이름을 입력하세요." : ""}
                  className="flex-1 min-w-[120px] bg-transparent text-[#4a3347] placeholder-[#7a2d5b]/60 text-sm focus:outline-none"
                  data-testid="input-character-home"
                />
              </div>
            </div>

            {/* 온보딩 메시지 */}
            <div className="flex-1 flex items-center justify-center px-6 pb-4">
              <p className="text-[#4a3347] text-lg leading-relaxed whitespace-pre-line text-center font-medium">
                {getOnboardingMessage()}
              </p>
            </div>
          </div>
        </div>

        {/* 장르 선택 카드 (중간 레이어 - z-20) */}
        <div 
          className="absolute inset-x-0 z-20 mx-4"
          style={{ bottom: "55px", height: "55px" }}
        >
          <div 
            className={`h-full flex items-center justify-center shadow-lg transition-all ${
              hasMinCharacters 
                ? "bg-[#1a3a5a] cursor-pointer hover:bg-[#254a7a]" 
                : "bg-[#1a3a5a] cursor-not-allowed"
            }`}
          >
            <h2 className="text-lg font-bold text-white">
              장르 선택
            </h2>
          </div>
        </div>

        {/* 줄거리 미리보기 카드 (상단 레이어 - z-30) */}
        <div 
          className="absolute inset-x-0 z-30 mx-4"
          style={{ bottom: "0px", height: "55px" }}
        >
          <div 
            className={`h-full flex items-center justify-center shadow-lg transition-all ${
              hasMinCharacters 
                ? "bg-[#d4c494] cursor-pointer hover:bg-[#e4d4a4]" 
                : "bg-[#d4c494] cursor-not-allowed"
            }`}
          >
            <h2 className={`text-lg font-bold ${hasMinCharacters ? "text-[#3a3020]" : "text-[#5a5045]"}`}>
              줄거리 미리보기
            </h2>
          </div>
        </div>
      </div>

      {/* 하단 고정 프레임 (최상위 레이어 - z-40) */}
      <div className="relative z-40 bg-[#1a1625] px-4 py-3 flex gap-3">
        {/* 보관함 버튼 */}
        <button
          type="button"
          onClick={onOpenStorage}
          className="flex-shrink-0 px-6 py-3 bg-[#4a7a4a] hover:bg-[#5a8a5a] text-white font-bold rounded-lg transition-all"
          data-testid="button-storage"
        >
          보관함
        </button>
        
        {/* 나만의 소설 만들기 버튼 */}
        <button
          type="button"
          onClick={handleCreateNovel}
          disabled={!hasMinCharacters || isGenerating}
          className={`flex-1 py-3 font-bold rounded-lg transition-all ${
            hasMinCharacters && !isGenerating
              ? "bg-[#9a3a6a] hover:bg-[#aa4a7a] text-white"
              : "bg-[#4a3a4a] text-slate-500 cursor-not-allowed"
          }`}
          data-testid="button-create-novel"
        >
          {isGenerating ? "생성 중..." : "나만의 소설 만들기"}
        </button>
      </div>
    </div>
  );
}
