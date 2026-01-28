import { useState, useEffect, type KeyboardEvent, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CharacterOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAutofill: (characters: string[], isFirstVisit: boolean) => void;
  isFirstVisit: boolean;
}

export function CharacterOnboardingModal({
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
    if (hasMinCharacters) {
      onAutofill(characters, isFirstVisit);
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
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-700 text-white">
        <DialogHeader className="text-center">
          <DialogTitle 
            className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent"
            data-testid="text-onboarding-welcome"
          >
            {t("callnask:onboarding.welcome")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-slate-300 text-center" data-testid="text-onboarding-instruction">
            {t("callnask:onboarding.instruction")}
          </p>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 items-center min-h-[40px]">
              {characters.map((char, idx) => (
                <div
                  key={`onboarding-char-${idx}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600/30 to-pink-600/30 border border-purple-500/50 rounded-full text-sm text-white"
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
                className="flex-1 min-w-[200px] px-4 py-2 bg-slate-800 border border-slate-600 rounded-full text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                data-testid="input-onboarding-character"
                autoFocus
              />
            </div>

            <p 
              className={`text-xs text-center transition-colors ${hasMinCharacters ? "text-green-400" : "text-slate-500"}`}
              data-testid="text-onboarding-min-characters"
            >
              {t("callnask:onboarding.minCharacters")}
            </p>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg text-sm font-medium transition-colors"
            data-testid="button-onboarding-close"
          >
            {t("callnask:onboarding.close")}
          </button>
          <button
            type="button"
            onClick={handleAutofillClick}
            disabled={!hasMinCharacters}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              hasMinCharacters
                ? "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-lg shadow-purple-500/25"
                : "bg-slate-700 text-slate-500 cursor-not-allowed"
            }`}
            data-testid="button-onboarding-autofill"
          >
            <Sparkles className="w-4 h-4" />
            {t("callnask:onboarding.autofill")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
