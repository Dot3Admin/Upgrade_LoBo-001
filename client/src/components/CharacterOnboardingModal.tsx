import { useState, useEffect, type KeyboardEvent, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getRandomPreset, type GenrePreset } from "@/constants/genrePresets";

interface CharacterOnboardingModalProps {
  onDetailedSetup?: (characters: string[], preset: GenrePreset) => void;
  isOpen: boolean;
  onClose: () => void;
  onAutofill: (characters: string[], isFirstVisit: boolean, preset: GenrePreset) => void;
  isFirstVisit: boolean;
}

export function CharacterOnboardingModal({
  onDetailedSetup,
  isOpen,
  onClose,
  onAutofill,
  isFirstVisit,
}: CharacterOnboardingModalProps) {
  const { t } = useTranslation();
  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");

  const hasMinCharacters = characters.length >= 2;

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

  const handleAutofillClick = () => {
    console.log("🔴🔴🔴 [V600 STEP1] handleAutofillClick ENTERED, hasMinCharacters:", hasMinCharacters);
    if (hasMinCharacters) {
      console.log("🔴🔴🔴 [V600 STEP2] Calling getRandomPreset()");
      const preset = getRandomPreset();
      console.log("🔴🔴🔴 [V600 STEP3] Got preset:", preset?.labelKey, preset);
      console.log("🔴🔴🔴 [V600 STEP4] Calling onAutofill callback");
      onAutofill(characters, isFirstVisit, preset);
      console.log("🔴🔴🔴 [V600 STEP5] onAutofill callback completed");
    }
  };

  const handleDetailedSetupClick = () => {
    console.log("🟢🟢🟢 [V600 STEP1] handleDetailedSetupClick ENTERED, hasMinCharacters:", hasMinCharacters);
    if (hasMinCharacters) {
      console.log("🟢🟢🟢 [V600 STEP2] Calling getRandomPreset()");
      const preset = getRandomPreset();
      console.log("🟢🟢🟢 [V600 STEP3] Got preset:", preset?.labelKey, preset);
      if (onDetailedSetup) {
        console.log("🟢🟢🟢 [V600 STEP4] Calling onDetailedSetup callback");
        onDetailedSetup(characters, preset);
        console.log("🟢🟢🟢 [V600 STEP5] onDetailedSetup callback completed");
      }
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setCharacters([]);
      setInputValue("");
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        className="sm:max-w-md bg-[#0f1729] border-slate-700/50 text-white"
        onInteractOutside={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <DialogHeader className="text-left">
          <DialogTitle 
            className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent"
            data-testid="text-onboarding-welcome"
          >
            {t("callnask:onboarding.welcome")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <p className="text-slate-300 text-sm leading-relaxed" data-testid="text-onboarding-instruction">
            {t("callnask:onboarding.instruction")}
          </p>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 items-center min-h-[40px]">
              {characters.map((char, idx) => (
                <div
                  key={`onboarding-char-${idx}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600/40 to-pink-600/40 border border-purple-500/50 rounded-full text-sm text-white"
                  data-testid={`chip-onboarding-character-${idx}`}
                >
                  <span>{char}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCharacter(idx)}
                    className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                    data-testid={`button-remove-onboarding-character-${idx}`}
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
                placeholder={t("callnask:characters.placeholder")}
                className="flex-1 min-w-[200px] px-4 py-2 bg-transparent border border-slate-600 rounded-full text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                data-testid="input-onboarding-character"
                autoFocus
              />
            </div>

            <p 
              className={`text-xs text-center transition-colors ${hasMinCharacters ? "text-purple-400" : "text-slate-500"}`}
              data-testid="text-onboarding-min-characters"
            >
              {t("callnask:onboarding.minCharacters")}
            </p>
          </div>
        </div>

        {/* V599.4: 버튼 디자인 개선 */}
        <div className="flex flex-col gap-3 pt-2">
          {/* 상세 설정 버튼 - 네이비 배경 + 보라색 테두리 */}
          <button
            type="button"
            onClick={handleDetailedSetupClick}
            disabled={!hasMinCharacters}
            className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all text-left ${
              hasMinCharacters
                ? "bg-[#1a1f35] border border-purple-500/60 hover:border-purple-400 hover:bg-[#1e2440]"
                : "bg-[#1a1f35]/50 border border-slate-700/50 cursor-not-allowed opacity-50"
            }`}
            data-testid="button-onboarding-close"
          >
            <span className="text-xl">✍️</span>
            <div className="flex flex-col">
              <span className={`text-base font-semibold ${hasMinCharacters ? "text-white" : "text-slate-400"}`}>
                {t("callnask:onboarding.detailedSetup")}
              </span>
              <span className={`text-xs mt-0.5 ${hasMinCharacters ? "text-slate-400" : "text-slate-500"}`}>
                {t("callnask:onboarding.detailedSetupDesc")}
              </span>
            </div>
          </button>

          {/* 자동 생성 버튼 - 핑크-보라 네온 그라데이션 */}
          <button
            type="button"
            onClick={handleAutofillClick}
            disabled={!hasMinCharacters}
            className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all text-left ${
              hasMinCharacters
                ? "bg-gradient-to-r from-pink-500 via-purple-500 to-violet-500 hover:from-pink-400 hover:via-purple-400 hover:to-violet-400 shadow-lg shadow-purple-500/30"
                : "bg-gradient-to-r from-slate-600 to-slate-700 cursor-not-allowed opacity-50"
            }`}
            data-testid="button-onboarding-autofill"
          >
            <span className="text-xl">✨</span>
            <div className="flex flex-col">
              <span className={`text-base font-semibold ${hasMinCharacters ? "text-white" : "text-slate-400"}`}>
                {t("callnask:onboarding.autoGenerate")}
              </span>
              <span className={`text-xs mt-0.5 ${hasMinCharacters ? "text-white/70" : "text-slate-500"}`}>
                {t("callnask:onboarding.autoGenerateDesc")}
              </span>
            </div>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
