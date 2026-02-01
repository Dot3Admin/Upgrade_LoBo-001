import { useState, useEffect, type KeyboardEvent, type ChangeEvent } from "react";
import { X, User, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRandomPreset, type GenrePreset } from "@/constants/genrePresets";

interface MyDeluHomeProps {
  onCreateNovel: (characters: string[], preset: GenrePreset) => void;
  onOpenArchive?: () => void;
  onRequestAddMe?: () => void;
  addMeName?: string | null;
}

export function MyDeluHome({ 
  onCreateNovel, 
  onOpenArchive, 
  onRequestAddMe,
  addMeName 
}: MyDeluHomeProps) {
  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");

  const hasCharacters = characters.length > 0;

  // 외부에서 '나' 추가 시 캐릭터 목록에 반영
  useEffect(() => {
    if (addMeName && !characters.includes(addMeName)) {
      setCharacters((prev) => [...prev, addMeName]);
    }
  }, [addMeName]);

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

  const handleCreateNovel = () => {
    if (hasCharacters) {
      const preset = getRandomPreset();
      onCreateNovel(characters, preset);
    }
  };

  const handleAddMeClick = () => {
    onRequestAddMe?.();
  };

  const handleArchiveClick = () => {
    onOpenArchive?.();
  };

  return (
    <div 
      className="min-h-screen flex flex-col"
      style={{ background: "linear-gradient(180deg, #9b8cba 0%, #7c6b9e 100%)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button className="flex items-center gap-1 text-white/80 hover:text-white" data-testid="button-user-menu">
          <User className="w-5 h-5" />
          <span className="text-xs">▼</span>
        </button>
        
        {/* Logo */}
        <div className="flex flex-col items-center">
          <div className="relative">
            <span 
              className="text-4xl font-bold italic"
              style={{ 
                fontFamily: "'Comic Sans MS', cursive, sans-serif",
                color: "#ff9eb5",
                textShadow: "3px 3px 0 #fff, -1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff",
                letterSpacing: "-2px"
              }}
            >
              my
            </span>
            <span 
              className="text-4xl font-bold italic"
              style={{ 
                fontFamily: "'Comic Sans MS', cursive, sans-serif",
                color: "#ff6b9d",
                textShadow: "3px 3px 0 #fff, -1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff",
                letterSpacing: "-2px"
              }}
            >
              Delu
            </span>
            <span className="absolute -top-1 -right-3 text-purple-400 text-lg">☆</span>
          </div>
        </div>
        
        <button className="flex items-center gap-1 text-white/80 hover:text-white" data-testid="button-language">
          <Globe className="w-5 h-5" />
          <span className="text-xs">▼</span>
        </button>
      </div>

      {/* Main Content Area - Stacked Cards */}
      <div className="flex-1 flex flex-col px-3 pb-0 relative overflow-hidden">
        
        {/* Character Input Card (Top Layer - Pink) */}
        <div 
          className="rounded-t-3xl flex-1 flex flex-col relative z-30 min-h-0"
          style={{ backgroundColor: "#e8a0a0" }}
        >
          {/* Card Header */}
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="text-xl font-bold text-gray-800">인물 입력</h2>
            <Button
              onClick={handleAddMeClick}
              className="px-5 py-2 text-sm font-semibold rounded-lg shadow-md hover:opacity-90 transition-opacity"
              style={{ backgroundColor: "#8b2050", color: "white" }}
              data-testid="button-add-me"
            >
              나 추가
            </Button>
          </div>

          {/* Input Field */}
          <div className="px-5 pb-4">
            <div 
              className="flex flex-wrap gap-2 items-center px-4 py-3 rounded-full min-h-[52px]"
              style={{ backgroundColor: "rgba(180, 130, 130, 0.5)" }}
            >
              {characters.map((char, idx) => (
                <div
                  key={`char-${idx}`}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium text-white"
                  style={{ backgroundColor: "#9b7090" }}
                  data-testid={`chip-character-${idx}`}
                >
                  <span>{char}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCharacter(idx)}
                    className="w-4 h-4 flex items-center justify-center hover:bg-white/30 rounded-full transition-colors"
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
                placeholder="(필수) 등장인물의 이름을 입력하세요."
                className="flex-1 min-w-[180px] bg-transparent text-gray-700 placeholder-gray-600/80 text-sm outline-none"
                data-testid="input-character-name"
              />
            </div>
          </div>

          {/* Onboarding Message */}
          <div className="flex-1 flex flex-col justify-center px-6 pb-6">
            {!hasCharacters ? (
              <div className="space-y-1">
                <p className="text-xl text-gray-800 leading-relaxed font-medium">"누구를 상상하고 있나요?"</p>
                <p className="text-xl text-gray-800 leading-relaxed">이름 하나면</p>
                <p className="text-xl text-gray-800 leading-relaxed">당신의 '망상'은</p>
                <p className="text-xl text-gray-800 leading-relaxed">이미 소설이 됩니다."</p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xl text-gray-800 leading-relaxed font-medium">취향의 농도를 결정하세요.</p>
                <p className="text-xl text-gray-800 leading-relaxed">"장르를 선택"하면</p>
                <p className="text-xl text-gray-800 leading-relaxed">더 깊은 이야기가 열립니다.</p>
              </div>
            )}
          </div>
        </div>

        {/* Genre Selection Card (Middle Layer - Dark) */}
        <div 
          className={`rounded-t-3xl relative z-20 transition-opacity duration-300 ${
            !hasCharacters ? "opacity-50" : "opacity-100"
          }`}
          style={{ 
            backgroundColor: "#2a3441",
            marginTop: "-24px"
          }}
        >
          <div className="flex items-center justify-center py-5">
            <h3 className="text-white font-semibold text-lg">장르 선택</h3>
          </div>
        </div>

        {/* Plot Preview Card (Bottom Layer - Gold) */}
        <div 
          className={`rounded-t-3xl relative z-10 transition-opacity duration-300 ${
            !hasCharacters ? "opacity-50" : "opacity-100"
          }`}
          style={{ 
            backgroundColor: "#c9a86c",
            marginTop: "-12px"
          }}
        >
          <div className="flex items-center justify-center py-5">
            <h3 className="text-gray-800 font-semibold text-lg">줄거리 미리보기</h3>
          </div>
        </div>
      </div>

      {/* Fixed Bottom Frame */}
      <div 
        className="px-4 py-5 flex gap-3 relative z-40"
        style={{ backgroundColor: "#1a1a1a" }}
      >
        <Button
          onClick={handleArchiveClick}
          className="flex-1 py-7 rounded-xl text-lg font-semibold hover:opacity-90 transition-opacity"
          style={{ backgroundColor: "#4a7c4e", color: "white" }}
          data-testid="button-archive"
        >
          보관함
        </Button>
        <Button
          onClick={handleCreateNovel}
          disabled={!hasCharacters}
          className={`flex-[2] py-7 rounded-xl text-lg font-semibold transition-all ${
            hasCharacters 
              ? "hover:opacity-90" 
              : "cursor-not-allowed"
          }`}
          style={{ 
            backgroundColor: hasCharacters ? "#a83279" : "#6b5b7b", 
            color: "white",
            opacity: hasCharacters ? 1 : 0.5
          }}
          data-testid="button-create-novel"
        >
          나만의 소설 만들기
        </Button>
      </div>
    </div>
  );
}
