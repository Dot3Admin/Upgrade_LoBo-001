import { useState, useEffect, useRef, type KeyboardEvent, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, User, Edit3, RefreshCw, Settings2, ChevronUp, ChevronDown, Check } from "lucide-react";
import { GENRE_PRESETS, getRandomPreset, getNValueForPreset, type GenrePreset } from "@/constants/genrePresets";
import { getAdultLabelByLanguage } from "@/lib/countryConfig";
import {
  RELATIONSHIP_OPTIONS,
  LOCATION_OPTIONS,
  TIME_OPTIONS,
  HOOK_OPTIONS,
  TROPE_OPTIONS,
  TONE_OPTIONS,
  STYLE_OPTIONS,
} from "@shared/scenarioOptionsV2";
import { correctParticlesForNames } from "@shared/koreanParticles";
import { lockScroll, unlockScroll } from "@shared/scrollLock";

export interface MyDeluStorySettings {
  location: string | null;
  era: string | null;
  trope: string | null;
  tone: string | null;
  plotSummary: string | null;
  mustSeeScenes: string | null;
}

interface MyDeluHomeProps {
  onCreateNovel: (characters: string[], preset: GenrePreset, storySettings?: MyDeluStorySettings) => void;
  onOpenStorage: () => void;
  hasPersona: boolean;
  userPersona: { alias: string } | null;
  onOpenPersonaModal: () => void;
  isGenerating?: boolean;
  isAdultOn?: boolean;
  onAdultToggle?: () => void;
}


export function MyDeluHome({
  onCreateNovel,
  onOpenStorage,
  hasPersona,
  userPersona,
  onOpenPersonaModal,
  isGenerating = false,
  isAdultOn = false,
  onAdultToggle,
}: MyDeluHomeProps) {
  const { t, i18n } = useTranslation();
  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [isGenreExpanded, setIsGenreExpanded] = useState(false);
  const [isPlotExpanded, setIsPlotExpanded] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<GenrePreset | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const settingsScrollRef = useRef<HTMLDivElement>(null);
  
  // V643: 기본값을 null로 설정 - 사용자가 명시적으로 선택하지 않으면 AI가 장르에 맞게 창의적으로 채움
  const [detailSettings, setDetailSettings] = useState<{
    relationship: string | null;
    location: string | null;
    era: string | null;
    trigger: string | null;
    trope: string | null;
    mood: string | null;
    style: string | null;
  }>({
    relationship: null,
    location: null,
    era: null,
    trigger: null,
    trope: null,
    mood: null,
    style: null,
  });

  // 3개 입력 필드 상태
  const [plotFields, setPlotFields] = useState({
    plotSummary: "",
    keyScene: "",
    tension: "",
  });
  
  // AI 자동 생성 관련 상태
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [lastGeneratedHash, setLastGeneratedHash] = useState<string | null>(null);
  
  // 현재 설정의 해시값 계산 (변경 감지용)
  const getCurrentSettingsHash = () => {
    const settingsData = {
      characters: characters.sort().join(","),
      preset: selectedPreset?.id || "random",
      isAdultOn,
      ...detailSettings,
    };
    return JSON.stringify(settingsData);
  };

  const hasCharacters = characters.length >= 1;
  const hasMinCharacters = characters.length >= 2;
  const meLabel = hasPersona && userPersona ? `${t("callnask:characters.me")}(${userPersona.alias})` : "";
  const hasMe = characters.some((c) => c.startsWith(`${t("callnask:characters.me")}(`));
  
  const adultLabel = getAdultLabelByLanguage(i18n.language);

  const getOnboardingMessage = () => {
    if (!hasCharacters) {
      return t("callnask:myDeluHome.onboarding.noCharacters");
    }
    // 한 명의 캐릭터만 입력된 경우
    if (characters.length === 1) {
      if (hasMe) {
        // "나"가 추가된 경우
        return t("callnask:myDeluHome.onboarding.oneCharacterWithMe");
      } else {
        // "나"가 추가되지 않은 경우
        return t("callnask:myDeluHome.onboarding.oneCharacterNoMe");
      }
    }
    // 두 명 이상의 캐릭터가 입력된 경우
    return t("callnask:myDeluHome.onboarding.hasCharacters");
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

  const handleGenreCardClick = () => {
    if (!hasMinCharacters) return;
    setIsGenreExpanded(!isGenreExpanded);
    setIsPlotExpanded(false);
  };

  const handlePresetSelect = (preset: GenrePreset) => {
    setSelectedPreset(preset);
    // 프리셋 선택만 하고 카드 이동은 하지 않음 (사용자가 직접 이동)
  };

  const handleCreateNovel = () => {
    if (!hasMinCharacters) return;
    const preset = selectedPreset || getRandomPreset();
    
    // 줄거리 미리보기 카드 확장하고 장르 카드 닫기
    setIsPlotExpanded(true);
    setIsGenreExpanded(false);
    setIsSettingsOpen(false);
    
    // 선택된 프리셋 저장 (랜덤 선택된 경우도 포함)
    if (!selectedPreset) {
      setSelectedPreset(preset);
    }
    
    // V643: 세부 설정 + 줄거리/꼭 보고 싶은 장면을 함께 전달
    const storySettings: MyDeluStorySettings = {
      location: detailSettings.location || preset.location || null,
      era: detailSettings.era || preset.era || null,
      trope: detailSettings.trope || preset.trope || null,
      tone: detailSettings.mood || null,
      plotSummary: plotFields.plotSummary?.trim() || null,
      mustSeeScenes: plotFields.keyScene?.trim() || null,
    };
    
    console.log("[🎬 V643] MyDeluHome passing storySettings:", storySettings);
    
    // 소설 생성 시작 - 세부 설정 포함
    onCreateNovel(characters, preset, storySettings);
  };

  const handleAdultToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAdultToggle) {
      onAdultToggle();
    }
  };

  const handleSettingsClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // 선택된 프리셋이 있으면 해당 프리셋의 세부 설정으로 초기화 (null 값은 기본값 유지)
    if (selectedPreset) {
      setDetailSettings(prev => ({
        relationship: prev.relationship,
        location: selectedPreset.location || prev.location,
        era: selectedPreset.era || prev.era,
        trigger: prev.trigger,
        trope: selectedPreset.trope || prev.trope,
        mood: prev.mood,
        style: prev.style,
      }));
    }
    
    setIsSettingsOpen(true);
    setIsGenreExpanded(true);
    setIsPlotExpanded(false);
  };

  const handleSettingsClose = () => {
    setIsSettingsOpen(false);
  };

  // AI 필드 자동 생성
  const generatePlotFields = async () => {
    const currentHash = getCurrentSettingsHash();
    
    // 이미 같은 설정으로 생성했다면 스킵
    if (lastGeneratedHash === currentHash && plotFields.plotSummary) {
      return;
    }
    
    setIsAiGenerating(true);
    
    try {
      const response = await fetch("/api/mydelu/ai-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characters,
          genre: selectedPreset?.genre || "romance",
          relationship: detailSettings.relationship,
          location: detailSettings.location,
          era: detailSettings.era,
          trigger: detailSettings.trigger,
          trope: detailSettings.trope,
          mood: detailSettings.mood,
          style: detailSettings.style,
          languageCode: i18n.language,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setPlotFields({
          plotSummary: data.plotSummary || "",
          keyScene: data.keyScene || "",
          tension: data.tension || "",
        });
        setLastGeneratedHash(currentHash);
      }
    } catch (error) {
      console.error("[MyDeluHome] AI field generation failed:", error);
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleSettingsConfirm = () => {
    setIsSettingsOpen(false);
  };

  const handleCharacterCardClick = () => {
    setIsGenreExpanded(false);
    setIsPlotExpanded(false);
    setIsSettingsOpen(false);
  };

  const handlePlotCardClick = () => {
    if (!hasMinCharacters) return;
    
    const wasExpanded = isPlotExpanded;
    setIsPlotExpanded(!isPlotExpanded);
    setIsGenreExpanded(false);
    setIsSettingsOpen(false);
    
    // 카드가 확장될 때만 AI 자동 생성
    if (!wasExpanded) {
      generatePlotFields();
    }
  };

  const updateDetailSetting = (key: string, value: string) => {
    setDetailSettings(prev => ({ ...prev, [key]: value }));
  };

  // Adult 토글 변경 시 줄거리 자동 재생성
  useEffect(() => {
    if (isPlotExpanded && hasMinCharacters && selectedPreset) {
      setLastGeneratedHash(null);
      generatePlotFields();
    }
  }, [isAdultOn]);

  // 🔓 V654.2: 모바일에서 전체 화면 스크롤 방지 - 단일 관리자 유틸 사용
  useEffect(() => {
    lockScroll("MyDeluHome");
    return () => {
      unlockScroll("MyDeluHome");
    };
  }, []);

  return (
    <div className="relative flex flex-col h-full bg-[#0F1020]" style={{ overscrollBehavior: 'contain' }}>
      
      {/* 스택 레이아웃 컨테이너 */}
      <div className="flex-1 relative overflow-visible">
        {/* 인물 입력 카드 (가장 아래 레이어 - z-10) - 항상 전체 높이 유지 */}
        <div 
          className="absolute inset-x-0 z-10 mx-4"
          style={{ 
            top: "16px", 
            bottom: "55px"
          }}
        >
          <div 
            className="h-full flex flex-col overflow-visible relative"
            style={{ 
              background: "linear-gradient(180deg, rgba(30,27,46,0.92) 0%, rgba(16,18,43,0.92) 100%)",
              borderRadius: "24px 24px 0 0",
              boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
            }}
          >
            {/* 이음새 페이드 오버레이 */}
            <div 
              className="absolute bottom-0 left-0 right-0 h-[10px] pointer-events-none z-10"
              style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 100%)" }}
            />
            {/* 카드 헤더 - 클릭하면 장르/줄거리 카드 닫힘 */}
            <div 
              className="flex items-center justify-center px-4 py-3 cursor-pointer relative"
              style={{ 
                background: "linear-gradient(180deg, rgba(21,23,51,0.95) 0%, rgba(21,23,51,0.70) 100%)",
                borderRadius: "24px 24px 0 0",
                boxShadow: "0 1px 0 rgba(255,255,255,0.03)" 
              }}
              onClick={handleCharacterCardClick}
              data-testid="button-character-header"
            >
              <h2 
                className="text-lg font-bold text-[#F5F1FF]"
                dangerouslySetInnerHTML={{ __html: t("callnask:myDeluHome.cardTitle") }}
              />
              <div className="flex items-center gap-2 absolute right-4">
                {/* 나 추가 버튼 */}
                <button
                  type="button"
                  onClick={handleAddMe}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-all"
                  style={{ 
                    background: hasMe ? "rgba(245,241,255,0.03)" : "rgba(30,27,46,0.85)",
                    border: hasMe ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(181,107,255,0.20)",
                    borderRadius: "999px",
                    color: hasMe ? "#64748b" : "#F5F1FF",
                    cursor: hasMe ? "not-allowed" : "pointer"
                  }}
                  onMouseEnter={(e) => {
                    if (!hasMe) {
                      e.currentTarget.style.background = "rgba(30,27,46,1)";
                      e.currentTarget.style.border = "1px solid rgba(181,107,255,0.35)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!hasMe) {
                      e.currentTarget.style.background = "rgba(30,27,46,0.85)";
                      e.currentTarget.style.border = "1px solid rgba(181,107,255,0.20)";
                    }
                  }}
                  disabled={hasMe}
                  data-testid="button-add-me-home"
                >
                  <User className="w-3.5 h-3.5" style={{ color: hasMe ? "#64748b" : "#B56BFF" }} />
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
                    className="flex items-center justify-center w-8 h-8 transition-all"
                    style={{ 
                      background: "rgba(30,27,46,0.85)",
                      border: "1px solid rgba(181,107,255,0.20)",
                      borderRadius: "999px",
                      color: "#F5F1FF"
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(30,27,46,1)";
                      e.currentTarget.style.border = "1px solid rgba(181,107,255,0.35)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "rgba(30,27,46,0.85)";
                      e.currentTarget.style.border = "1px solid rgba(181,107,255,0.20)";
                    }}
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
              <div 
                  className="px-4 flex items-center justify-center transition-all"
                  style={{ 
                    background: "#1E1B2E",
                    borderRadius: "16px",
                    height: "48px",
                    border: inputFocused 
                      ? "1px solid #B56BFF" 
                      : "1px solid rgba(181,107,255,0.22)",
                    boxShadow: inputFocused 
                      ? "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)" 
                      : "inset 0 1px 0 rgba(255,255,255,0.06)" 
                  }}
                >
                <input
                  type="text"
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleInputKeyDown}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder={characters.length === 1 
                    ? t("callnask:myDeluHome.onboarding.inputPlaceholderOneChar")
                    : t("callnask:myDeluHome.inputPlaceholder")}
                  className="w-full bg-transparent text-[#F5F1FF] text-lg text-center focus:outline-none"
                  style={{ color: "#F5F1FF" }}
                  data-testid="input-character-home"
                />
              </div>
              
              <p className="text-[#B8AFD1] text-sm text-center mt-2 flex items-center justify-center gap-1">
                <span className="text-[#F6C177]">💡</span>
                {t("callnask:myDeluHome.inputHelperText")}
              </p>
              
              {/* 캐릭터 칩들 - 입력 필드 아래 왼쪽 정렬 */}
              {characters.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap mt-3 px-1">
                  {characters.map((char, idx) => (
                    <div
                      key={`char-${idx}`}
                      className="flex items-center gap-1.5 px-4 py-2 text-sm"
                      style={{ 
                        background: "rgba(30,27,46,0.90)",
                        border: "1px solid rgba(255,255,255,0.06)",
                        borderRadius: "999px",
                        color: "#F5F1FF"
                      }}
                      data-testid={`chip-character-${idx}`}
                    >
                      <span>{char}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCharacter(idx)}
                        className="w-4 h-4 flex items-center justify-center rounded-full transition-colors ml-1"
                        style={{ color: "rgba(245,241,255,0.75)" }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = "#FF2D8D"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = "rgba(245,241,255,0.75)"; }}
                        data-testid={`button-remove-character-${idx}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 온보딩 메시지 */}
            <div className="flex-1 flex items-start justify-center px-6 pt-6">
              <p 
                className="text-[#B8AFD1] text-lg leading-relaxed text-center font-medium"
                dangerouslySetInnerHTML={{ __html: getOnboardingMessage().replace(/\n/g, '<br>') }}
              />
            </div>
          </div>
        </div>

        {/* 장르 선택 카드 (중간 레이어 - z-20) */}
        <div 
          className="absolute inset-x-0 z-20 mx-4 overflow-visible"
          style={{ 
            top: (isGenreExpanded || isPlotExpanded) ? "72px" : "auto",
            bottom: "0px", 
            height: (isGenreExpanded || isPlotExpanded) ? "auto" : "110px",
            transition: "all 0.2s ease-out",
            borderRadius: "0",
            transform: (isGenreExpanded || isPlotExpanded) ? "translateY(0)" : "translateY(8px)",
            opacity: 1
          }}
        >
          <div 
            className="h-full flex flex-col relative"
            style={{ 
              background: (isGenreExpanded || isPlotExpanded) 
                ? "linear-gradient(180deg, #3A0F2E 0%, #2A1028 100%)"
                : "linear-gradient(180deg, rgba(30,27,46,0.92) 0%, rgba(16,18,43,0.92) 100%)",
              borderRadius: "0",
              boxShadow: (isGenreExpanded || isPlotExpanded) 
                ? "0 22px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(181,107,255,0.18)"
                : "0 12px 30px rgba(0,0,0,0.35)",
              transition: "all 0.2s ease-out"
            }}
          >
            {/* 열린 상태 핑크 하이라이트 라인 */}
            {(isGenreExpanded || isPlotExpanded) && (
              <div 
                className="absolute top-0 left-0 right-0 z-10"
                style={{ 
                  height: "2px",
                  background: "linear-gradient(90deg, rgba(255,45,141,0), rgba(255,45,141,0.9), rgba(255,45,141,0))"
                }}
              />
            )}
            {/* 상단 고정 헤더 - 세부 설정 모드 또는 장르 선택 모드 */}
            {isSettingsOpen ? (
              /* 세부 설정 헤더 */
              <div 
                className="flex items-center justify-between px-4 py-3 bg-[#10122B]"
                style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.05)" }}
              >
                <button
                  type="button"
                  onClick={handleSettingsClose}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-orange-500 text-white"
                  data-testid="button-settings-close"
                >
                  <X className="w-5 h-5" />
                </button>
                <h3 className="text-lg font-bold text-[#F5F1FF]">{t("callnask:myDeluHome.genreDetailTitle")}</h3>
                <button
                  type="button"
                  onClick={handleSettingsConfirm}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-green-500 text-white"
                  data-testid="button-settings-confirm"
                >
                  <Check className="w-5 h-5" />
                </button>
              </div>
            ) : (
              /* 장르 선택 헤더 */
              <div 
                className={`flex items-center justify-between px-4 py-3 bg-[#10122B] ${
                  hasMinCharacters ? "cursor-pointer" : "cursor-not-allowed"
                }`}
                style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.05)" }}
                onClick={handleGenreCardClick}
                data-testid="button-genre-header"
              >
                {/* 좌측: 세부 설정 아이콘 */}
                <button
                  type="button"
                  className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${isGenreExpanded ? "text-[#B56BFF]" : "text-[#B8AFD1]"} hover:text-[#B56BFF] hover:bg-white/10`}
                  onClick={handleSettingsClick}
                  data-testid="button-genre-settings"
                >
                  <Settings2 className="w-5 h-5" />
                </button>
                
                {/* 중앙: 타이틀 */}
                <div className="flex items-center gap-2">
                  <h2 className={`text-lg font-bold ${hasMinCharacters ? "text-[#F5F1FF]" : "text-[#F5F1FF]/40"}`}>
                    {selectedPreset ? correctParticlesForNames(t(`callnask:${selectedPreset.labelKey}`, { 인물1: characters[0] || "{{인물1}}", 인물2: characters[1] || "{{인물2}}", n: getNValueForPreset(selectedPreset.id) }), characters.filter(Boolean)) : t("callnask:myDeluHome.genreTitle")}
                  </h2>
                  {isGenreExpanded ? (
                    <ChevronDown className={`w-5 h-5 ${hasMinCharacters ? "text-[#B56BFF]" : "text-[#B8AFD1]/40"}`} />
                  ) : (
                    <ChevronUp className={`w-5 h-5 ${hasMinCharacters ? "text-[#B8AFD1]" : "text-[#B8AFD1]/40"}`} />
                  )}
                </div>
                
                {/* 우측: +18 토글 버튼 */}
                <button
                  type="button"
                  onClick={handleAdultToggleClick}
                  className={`w-10 h-10 flex items-center justify-center rounded-full font-bold text-sm transition-all ${
                    isAdultOn
                      ? "bg-red-500 text-white"
                      : "bg-white/20 text-white/60 hover:bg-white/30"
                  }`}
                  data-testid="button-adult-toggle"
                >
                  {adultLabel}
                </button>
              </div>
            )}
            
            {/* 줄거리 미리보기 열렸을 때만 캐릭터 칩 영역 표시 */}
            {isPlotExpanded && characters.length > 0 && (
              <div className="bg-[#F27F90] px-4 py-2 flex items-center gap-2 flex-wrap">
                {characters.map((char, idx) => (
                  <div
                    key={`genre-char-${idx}`}
                    className="flex items-center gap-1.5 px-3 py-1 bg-[#7a2d5b]/80 rounded-full text-sm text-white"
                  >
                    <span>{char}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveCharacter(idx);
                      }}
                      className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            
            {/* 하단 스크롤 영역: 세부 설정 또는 프리셋 목록 */}
            {isGenreExpanded && (
              isSettingsOpen ? (
                <div 
                  ref={settingsScrollRef}
                  className="flex-1 overflow-y-auto bg-[#4a1230]"
                  style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}
                >
                  {/* 세부 설정 드롭다운들 */}
                  <div className="p-4 space-y-4 pb-24">
                    {/* 관계 설정 & 장소 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="💕"
                        label={t("callnask:myDeluHome.settings.relationship")}
                        dropdownId="relationship"
                        value={detailSettings.relationship}
                        options={RELATIONSHIP_OPTIONS}
                        onChange={(v) => updateDetailSetting('relationship', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="📍"
                        label={t("callnask:myDeluHome.settings.location")}
                        dropdownId="location"
                        value={detailSettings.location}
                        options={LOCATION_OPTIONS}
                        onChange={(v) => updateDetailSetting('location', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>
                    
                    {/* 시대 & 계기 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="🌏"
                        label={t("callnask:myDeluHome.settings.era")}
                        dropdownId="era"
                        value={detailSettings.era}
                        options={TIME_OPTIONS}
                        onChange={(v) => updateDetailSetting('era', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="🔗"
                        label={t("callnask:myDeluHome.settings.trigger")}
                        dropdownId="trigger"
                        value={detailSettings.trigger}
                        options={HOOK_OPTIONS}
                        onChange={(v) => updateDetailSetting('trigger', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>
                    
                    {/* 트로프 & 분위기 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="🎭"
                        label={t("callnask:myDeluHome.settings.trope")}
                        dropdownId="trope"
                        value={detailSettings.trope}
                        options={TROPE_OPTIONS}
                        onChange={(v) => updateDetailSetting('trope', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="🎨"
                        label={t("callnask:myDeluHome.settings.mood")}
                        dropdownId="mood"
                        value={detailSettings.mood}
                        options={TONE_OPTIONS}
                        onChange={(v) => updateDetailSetting('mood', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>
                    
                    {/* 문체 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="✍️"
                        label={t("callnask:myDeluHome.settings.style")}
                        dropdownId="style"
                        value={detailSettings.style}
                        options={STYLE_OPTIONS}
                        onChange={(v) => updateDetailSetting('style', v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto" style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
                  {GENRE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetSelect(preset)}
                      className="w-full px-4 py-3 text-left transition-all"
                      style={{
                        background: selectedPreset?.id === preset.id 
                          ? "rgba(90,30,60,0.85)" 
                          : "transparent"
                      }}
                      onMouseEnter={(e) => {
                        if (selectedPreset?.id !== preset.id) {
                          e.currentTarget.style.background = "rgba(70,20,50,0.6)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedPreset?.id !== preset.id) {
                          e.currentTarget.style.background = "transparent";
                        }
                      }}
                      data-testid={`button-preset-${preset.id}`}
                    >
                      <div 
                        className="font-medium text-base"
                        style={{ color: selectedPreset?.id === preset.id ? "#F6C177" : "#F5F1FF" }}
                      >
                        {correctParticlesForNames(t(`callnask:${preset.labelKey}`, { 인물1: characters[0] || "{{인물1}}", 인물2: characters[1] || "{{인물2}}", n: getNValueForPreset(preset.id) }), characters.filter(Boolean))}
                      </div>
                      <div className="text-sm text-[#B8AFD1] mt-0.5">
                        {getPresetDescription(preset, t)}
                      </div>
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
        </div>

        {/* 줄거리 미리보기 카드 (상단 레이어 - z-30) */}
        <div 
          className="absolute inset-x-0 z-30 mx-4 overflow-visible"
          style={{ 
            bottom: "0px", 
            top: isPlotExpanded ? "128px" : "auto",
            height: isPlotExpanded ? "auto" : "55px",
            transition: "all 0.2s ease-out",
            borderRadius: "0 0 24px 24px",
            transform: isPlotExpanded ? "translateY(0)" : "translateY(10px)",
            opacity: 1
          }}
        >
          <div 
            className={`h-full flex flex-col relative ${
              hasMinCharacters 
                ? "cursor-pointer" 
                : "cursor-not-allowed"
            }`}
            style={{ 
              background: hasMinCharacters 
                ? "linear-gradient(180deg, rgba(30,27,46,0.92) 0%, rgba(16,18,43,0.92) 100%)" 
                : "rgba(16,18,43,0.70)",
              borderRadius: "0 0 24px 24px",
              boxShadow: isPlotExpanded 
                ? "0 22px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(181,107,255,0.18)"
                : "0 12px 30px rgba(0,0,0,0.35)",
              transition: "all 0.2s ease-out"
            }}
            onClick={handlePlotCardClick}
            data-testid="button-plot-card"
          >
            {/* 열린 상태 핑크 하이라이트 라인 */}
            {isPlotExpanded && (
              <div 
                className="absolute top-0 left-0 right-0 z-10"
                style={{ 
                  height: "2px",
                  background: "linear-gradient(90deg, rgba(255,45,141,0), rgba(255,45,141,0.9), rgba(255,45,141,0))"
                }}
              />
            )}
            {/* 헤더 - 새로고침 버튼 포함 */}
            <div 
              className="flex items-center justify-between px-4 py-3"
              style={{ 
                background: "linear-gradient(180deg, rgba(21,23,51,0.95) 0%, rgba(21,23,51,0.70) 100%)",
                boxShadow: "0 1px 0 rgba(255,255,255,0.05)" 
              }}
            >
              <div className="w-10" /> {/* 좌측 여백 */}
              <div className="flex items-center gap-2">
                <h2 className={`text-lg font-bold ${hasMinCharacters ? "text-[#F5F1FF]" : "text-[#F5F1FF]/50"}`}>
                  {t("callnask:myDeluHome.plotTitle")}
                </h2>
                {isPlotExpanded ? (
                  <ChevronDown className={`w-5 h-5 ${hasMinCharacters ? "text-[#B56BFF]" : "text-[#B8AFD1]/50"}`} />
                ) : (
                  <ChevronUp className={`w-5 h-5 ${hasMinCharacters ? "text-[#B8AFD1]" : "text-[#B8AFD1]/50"}`} />
                )}
              </div>
              {/* 새로고침 버튼 - 타이틀 바 우측 */}
              {isPlotExpanded ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLastGeneratedHash(null);
                    generatePlotFields();
                  }}
                  disabled={isAiGenerating}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#d4708a]/30 transition-colors"
                  data-testid="button-refresh-fields"
                >
                  <RefreshCw className={`w-5 h-5 text-[#8a4060] ${isAiGenerating ? "animate-spin" : ""}`} />
                </button>
              ) : (
                <div className="w-10" />
              )}
            </div>
            
            {/* 확장된 내용 */}
            {isPlotExpanded && (
              <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4" style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }} onClick={(e) => e.stopPropagation()}>
                {isAiGenerating ? (
                  /* AI 생성 중 상태 */
                  <div className="flex flex-col items-center justify-center py-8 space-y-4">
                    <div className="relative">
                      <div className="w-12 h-12 border-4 border-[#d4708a] border-t-[#8a4060] rounded-full animate-spin" />
                    </div>
                    <div className="text-center">
                      <p className="text-[#F5F1FF] font-bold text-lg">{t("callnask:myDeluHome.plot.generating")}</p>
                      <p className="text-[#8a4060] text-sm mt-1">
                        {t("callnask:myDeluHome.plot.generatingStory", { characters: characters.join(", ") })}
                      </p>
                    </div>
                  </div>
                ) : (
                  /* 3개 입력 필드 */
                  <div className="text-[#F5F1FF] text-sm space-y-4">
                    {/* 줄거리 필드 */}
                    <div>
                      <p className="text-sm text-[#B8AFD1] mb-2">{t("callnask:myDeluHome.plot.summaryLabel")}</p>
                      <textarea
                        value={plotFields.plotSummary}
                        onChange={(e) => setPlotFields(prev => ({ ...prev, plotSummary: e.target.value }))}
                        placeholder={t("callnask:myDeluHome.plot.summaryPlaceholder")}
                        className="w-full text-sm resize-none outline-none focus:outline-none"
                        style={{
                          background: "#1E1B2E",
                          borderRadius: "16px",
                          padding: "12px 16px",
                          minHeight: "96px",
                          color: "#F5F1FF",
                          border: "1px solid rgba(181,107,255,0.22)",
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)"
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.border = "1px solid #B56BFF";
                          e.currentTarget.style.boxShadow = "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.border = "1px solid rgba(181,107,255,0.22)";
                          e.currentTarget.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        rows={3}
                        data-testid="input-plot-summary"
                      />
                    </div>

                    {/* 꼭 보고 싶은 장면 필드 */}
                    <div>
                      <p className="text-sm text-[#B8AFD1] mb-2">{t("callnask:myDeluHome.plot.keySceneLabel")}</p>
                      <textarea
                        value={plotFields.keyScene}
                        onChange={(e) => setPlotFields(prev => ({ ...prev, keyScene: e.target.value }))}
                        placeholder={t("callnask:myDeluHome.plot.keyScenePlaceholder")}
                        className="w-full text-sm resize-none outline-none focus:outline-none"
                        style={{
                          background: "#1E1B2E",
                          borderRadius: "16px",
                          padding: "12px 16px",
                          minHeight: "96px",
                          color: "#F5F1FF",
                          border: "1px solid rgba(181,107,255,0.22)",
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)"
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.border = "1px solid #B56BFF";
                          e.currentTarget.style.boxShadow = "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.border = "1px solid rgba(181,107,255,0.22)";
                          e.currentTarget.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        rows={3}
                        data-testid="input-key-scene"
                      />
                    </div>

                    {/* 텐션 필드 */}
                    <div>
                      <p className="text-sm text-[#B8AFD1] mb-2">{t("callnask:myDeluHome.plot.tensionLabel")}</p>
                      <textarea
                        value={plotFields.tension}
                        onChange={(e) => setPlotFields(prev => ({ ...prev, tension: e.target.value }))}
                        placeholder={t("callnask:myDeluHome.plot.tensionPlaceholder")}
                        className="w-full text-sm resize-none outline-none focus:outline-none"
                        style={{
                          background: "#1E1B2E",
                          borderRadius: "16px",
                          padding: "12px 16px",
                          minHeight: "72px",
                          color: "#F5F1FF",
                          border: "1px solid rgba(181,107,255,0.22)",
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)"
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.border = "1px solid #B56BFF";
                          e.currentTarget.style.boxShadow = "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.border = "1px solid rgba(181,107,255,0.22)";
                          e.currentTarget.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,0.06)";
                        }}
                        rows={2}
                        data-testid="input-tension"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 하단 고정 프레임 (최상위 레이어 - z-40) - 상단 헤더와 동일한 라벤더 배경 (#D8D0F0) */}
      <div className="relative z-40 bg-[#151733] px-4 py-3 pb-safe flex-shrink-0 flex gap-3">
        {/* 보관함 버튼 */}
        <button
          type="button"
          onClick={onOpenStorage}
          className="flex-shrink-0 px-6 py-3 text-[#07210F] font-medium transition-all"
          style={{ 
            background: "#22C55E",
            borderRadius: "16px",
            boxShadow: "0 10px 24px rgba(0,0,0,0.45)"
          }}
          data-testid="button-storage"
        >
          {t("callnask:myDeluHome.storageButton")}
        </button>
        
        {/* 나만의 소설 만들기 버튼 */}
        <button
          type="button"
          onClick={handleCreateNovel}
          disabled={!hasMinCharacters || isGenerating}
          className="flex-1 py-3 font-bold transition-all"
          style={{ 
            borderRadius: "16px",
            background: hasMinCharacters && !isGenerating ? "#FF2D8D" : "rgba(245,241,255,0.12)",
            color: hasMinCharacters && !isGenerating ? "#FFFFFF" : "rgba(245,241,255,0.35)",
            boxShadow: hasMinCharacters && !isGenerating 
              ? "0 10px 28px rgba(255,45,141,0.25), 0 10px 24px rgba(0,0,0,0.45)" 
              : "none",
            cursor: hasMinCharacters && !isGenerating ? "pointer" : "not-allowed"
          }}
          data-testid="button-create-novel"
        >
          {isGenerating ? t("callnask:myDeluHome.creatingButton") : t("callnask:myDeluHome.createButton")}
        </button>
      </div>
    </div>
  );
}

interface SettingDropdownProps {
  icon: string;
  label: string;
  dropdownId: string;
  value: string;
  options: readonly { value: string; labelKey: string }[];
  onChange: (value: string) => void;
  openDropdown: string | null;
  setOpenDropdown: (id: string | null) => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement>;
}

function SettingDropdown({ 
  icon, 
  label, 
  dropdownId, 
  value, 
  options, 
  onChange, 
  openDropdown, 
  setOpenDropdown,
  scrollContainerRef
}: SettingDropdownProps) {
  const { t } = useTranslation();
  const isOpen = openDropdown === dropdownId;
  const isCustom = value === 'custom' || (value?.startsWith('[직접]') ?? false);
  const [customText, setCustomText] = useState(value?.startsWith('[직접]') ? value.replace('[직접]', '') : '');
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const selectedOption = options.find(o => o.value === value);
  const displayValue = isCustom 
    ? (customText || t("callnask:myDeluHome.settings.customInput")) 
    : (selectedOption ? t(selectedOption.labelKey) : t("callnask:myDeluHome.settings.selectPlaceholder"));
  const hasSelectedValue = !!selectedOption || isCustom;
  
  const handleToggle = () => {
    if (isOpen) {
      setOpenDropdown(null);
    } else {
      setOpenDropdown(dropdownId);
      setTimeout(() => {
        if (scrollContainerRef?.current && dropdownRef.current) {
          const container = scrollContainerRef.current;
          const dropdown = dropdownRef.current;
          const dropdownRect = dropdown.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          if (dropdownRect.bottom > containerRect.bottom - 200) {
            container.scrollTo({
              top: container.scrollTop + 150,
              behavior: 'smooth'
            });
          }
        }
      }, 50);
    }
  };
  
  const handleCustomSelect = () => {
    onChange('custom');
    setOpenDropdown(null);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };
  
  const handleCustomInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setCustomText(text);
    if (text) {
      onChange(`[직접]${text}`);
    } else {
      onChange('custom');
    }
  };
  
  return (
    <div className="space-y-1.5" ref={dropdownRef}>
      <div className="text-xs text-[#B8AFD1] flex items-center gap-1">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="relative">
        {isCustom ? (
          <div className="flex gap-1">
            <input
              ref={inputRef}
              type="text"
              value={customText}
              onChange={handleCustomInput}
              placeholder={t("callnask:myDeluHome.settings.customInputPlaceholder")}
              className="flex-1 px-4 text-sm font-medium focus:outline-none"
              style={{ 
                background: "#1E1B2E",
                color: "#F5F1FF",
                height: "48px",
                borderRadius: "16px",
                border: "1px solid #B56BFF",
                boxShadow: "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)"
              }}
              data-testid={`input-custom-${dropdownId}`}
              autoFocus
            />
            <button
              type="button"
              onClick={handleToggle}
              className="w-12 flex items-center justify-center transition-all"
              style={{
                background: "#1E1B2E",
                height: "48px",
                borderRadius: "16px",
                border: isOpen ? "1px solid #B56BFF" : "1px solid rgba(181,107,255,0.22)",
                boxShadow: isOpen 
                  ? "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)"
                  : "inset 0 1px 0 rgba(255,255,255,0.06)",
                color: isOpen ? "#B56BFF" : "#B8AFD1"
              }}
              data-testid={`dropdown-${dropdownId}-toggle`}
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleToggle}
            className="w-full px-4 text-sm font-medium flex items-center justify-between transition-all"
            style={{
              background: "#1E1B2E",
              height: "48px",
              borderRadius: "16px",
              border: isOpen ? "1px solid #B56BFF" : "1px solid rgba(181,107,255,0.22)",
              boxShadow: isOpen 
                ? "0 0 0 3px rgba(181,107,255,0.22), inset 0 1px 0 rgba(255,255,255,0.06)"
                : "inset 0 1px 0 rgba(255,255,255,0.06)"
            }}
            data-testid={`dropdown-${dropdownId}`}
          >
            <span 
              className="truncate"
              style={{ color: hasSelectedValue ? "#F5F1FF" : "rgba(184,175,209,0.75)" }}
            >
              {displayValue}
            </span>
            <ChevronDown 
              className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
              style={{ color: isOpen ? "#B56BFF" : "#B8AFD1" }}
            />
          </button>
        )}
        
        {isOpen && (
          <div 
            className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg max-h-48 overflow-y-auto"
            style={{ 
              background: "#151733",
              border: "1px solid rgba(181,107,255,0.35)",
              boxShadow: "0 16px 40px rgba(0,0,0,0.55)"
            }}
          >
            {options.filter(o => o.value !== 'custom').map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpenDropdown(null);
                    setCustomText('');
                  }}
                  className="w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2"
                  style={{
                    background: isSelected ? "rgba(181,107,255,0.18)" : "transparent",
                    color: isSelected ? "#FFCC00" : "#F5F1FF"
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "rgba(181,107,255,0.18)";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "transparent";
                  }}
                >
                  {isSelected && <span style={{ color: "#FFCC00", fontSize: "10px" }}>●</span>}
                  <span>{t(option.labelKey)}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleCustomSelect}
              className="w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2"
              style={{
                borderTop: "1px solid rgba(184,175,209,0.12)",
                background: isCustom ? "rgba(181,107,255,0.18)" : "transparent",
                color: isCustom ? "#FFCC00" : "#F5F1FF"
              }}
              onMouseEnter={(e) => {
                if (!isCustom) e.currentTarget.style.background = "rgba(181,107,255,0.18)";
              }}
              onMouseLeave={(e) => {
                if (!isCustom) e.currentTarget.style.background = "transparent";
              }}
            >
              {isCustom && <span style={{ color: "#FFCC00", fontSize: "10px" }}>●</span>}
              <span>✏️ {t("callnask:myDeluHome.settings.customInput")}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 장르/트롭/시대 한국어 매핑
const GENRE_LABELS: Record<string, string> = {
  romance: "로맨스", fantasy: "판타지", action: "액션", drama: "드라마",
  comedy: "코미디", horror: "호러", mystery: "미스터리", scifi: "SF",
  thriller: "스릴러", slice_of_life: "일상", adventure: "모험", historical: "사극"
};
const TROPE_LABELS: Record<string, string> = {
  school: "학원물", campus: "캠퍼스", rivals: "라이벌", office: "직장",
  ceo: "재벌", idol: "아이돌", enemies: "적에서 연인", childhood: "소꿉친구",
  marriage: "계약결혼", royal: "왕실", vampire: "뱀파이어", werewolf: "늑대인간",
  magic: "마법", academy: "아카데미", dungeon: "던전", regression: "회귀",
  reincarnation: "환생", apocalypse: "아포칼립스", zombie: "좀비", secret: "비밀연애",
  fake: "가짜연애", redemption: "복수극", inheritance: "재벌상속", blind_date: "소개팅"
};
const ERA_LABELS: Record<string, string> = {
  modern: "현대", joseon: "조선시대", medieval: "중세", future: "미래",
  ancient: "고대", victorian: "빅토리아", edo: "에도시대", war: "전쟁시대"
};

function getPresetDescription(preset: GenrePreset, _t: (key: string) => string): string {
  const parts: string[] = [];
  
  if (preset.genre && GENRE_LABELS[preset.genre]) {
    parts.push(GENRE_LABELS[preset.genre]);
  }
  if (preset.trope && TROPE_LABELS[preset.trope]) {
    parts.push(TROPE_LABELS[preset.trope]);
  }
  if (preset.era && ERA_LABELS[preset.era]) {
    parts.push(ERA_LABELS[preset.era]);
  }
  
  return parts.length > 0 ? parts.join(" · ") : "";
}
