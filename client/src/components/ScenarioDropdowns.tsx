import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  GENRE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  LOCATION_OPTIONS,
  TIME_OPTIONS,
  HOOK_OPTIONS,
  TROPE_OPTIONS,
  TONE_OPTIONS,
  STYLE_OPTIONS,
  GENRE_AUTO_FILL,
  getGenreFromOptions,
  type ScenarioOptionsV2,
  type GenreValue,
} from '@shared/scenarioOptionsV2';

// V521: CSS keyframes for sequential inner-dropdown blink animation
// V522: 1회만 깜빡이고 5배 빠르게 (0.3s*2 → 0.06s*1)
const blinkAnimationStyle = `
@keyframes dropdownBlink {
  0%, 100% { background-color: #1a1f2e; }
  50% { background-color: rgba(6, 182, 212, 0.3); }
}
.dropdown-blink-animate {
  animation: dropdownBlink 0.06s ease-in-out 1;
}
`;

interface ScenarioDropdownsProps {
  value: ScenarioOptionsV2;
  onChange: (value: ScenarioOptionsV2) => void;
  disabled?: boolean;
  hideGenreAndAdult?: boolean; // V521.1: Hide genre buttons and +19 toggle (rendered externally)
  onAdultToggle?: () => void; // V405: Custom handler for adult toggle with consent check
}

interface DropdownWithCustomProps {
  label: string;
  icon?: string;
  options: readonly { value: string; label: string }[];
  value: string;
  customValue?: string;
  onChange: (value: string) => void;
  onCustomChange: (value: string) => void;
  disabled?: boolean;
  blinkActive?: boolean; // V521: Sequential blink animation
  blinkDelayMs?: number; // V521: Delay before blink starts
  translationPrefix?: string; // i18n: Translation key prefix for options (e.g., 'callnask:relationshipOptions')
  t?: (key: string) => string; // i18n: Translation function
}

// V523: +19 ON/OFF 버튼 (드롭다운과 동일한 디자인)
interface AdultContentButtonProps {
  value: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  blinkActive?: boolean;
  blinkDelayMs?: number;
  t?: (key: string) => string;
}

function AdultContentButton({
  value,
  onChange,
  disabled,
  blinkActive,
  blinkDelayMs = 0,
  t,
}: AdultContentButtonProps) {
  const [shouldBlink, setShouldBlink] = useState(false);

  useEffect(() => {
    if (blinkActive) {
      const timer = setTimeout(() => {
        setShouldBlink(true);
        setTimeout(() => setShouldBlink(false), 60);
      }, blinkDelayMs);
      return () => clearTimeout(timer);
    } else {
      setShouldBlink(false);
    }
  }, [blinkActive, blinkDelayMs]);

  const onLabel = t ? t('adult.on') : 'ON';
  const offLabel = t ? t('adult.off') : 'OFF';

  return (
    <div className="space-y-2">
      <Label className="text-xs text-gray-400 flex items-center gap-1">
        <span>🔞</span>
        {t ? t('options.adult') : '+19'}
      </Label>
      <button
        type="button"
        onClick={() => onChange(!value)}
        disabled={disabled}
        className={`w-full h-10 px-3 rounded-md border text-sm font-medium transition-all flex items-center justify-between ${
          shouldBlink ? 'dropdown-blink-animate' : ''
        } ${
          value
            ? 'bg-pink-600/30 border-pink-500 text-pink-300'
            : 'bg-[#1a1f2e] border-gray-700 text-gray-400'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-700'}`}
        data-testid="toggle-adult-content"
      >
        <span>{value ? onLabel : offLabel}</span>
        <span className={`w-3 h-3 rounded-full ${value ? 'bg-pink-400' : 'bg-gray-600'}`} />
      </button>
    </div>
  );
}

function DropdownWithCustom({
  label,
  icon,
  options,
  value,
  customValue,
  onChange,
  onCustomChange,
  disabled,
  blinkActive,
  blinkDelayMs = 0,
  translationPrefix,
  t,
}: DropdownWithCustomProps) {
  const isCustom = value === 'custom';
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [shouldBlink, setShouldBlink] = useState(false);

  // V521: Sequential blink animation with delay
  // V522: 5배 빠르게 (600ms → 60ms)
  useEffect(() => {
    if (blinkActive) {
      const timer = setTimeout(() => {
        setShouldBlink(true);
        // Reset after animation completes (0.06s * 1 iteration = 60ms)
        setTimeout(() => setShouldBlink(false), 60);
      }, blinkDelayMs);
      return () => clearTimeout(timer);
    } else {
      setShouldBlink(false);
    }
  }, [blinkActive, blinkDelayMs]);

  // V521.4: Auto-resize textarea on initial render and when customValue changes
  useEffect(() => {
    if (textareaRef.current && isCustom) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [customValue, isCustom]);

  // i18n: Get translated option label
  const getOptionLabel = (optionValue: string, fallbackLabel: string) => {
    if (t && translationPrefix) {
      return t(`${translationPrefix}.${optionValue}`);
    }
    return fallbackLabel;
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs text-gray-400 flex items-center gap-1">
        {icon && <span>{icon}</span>}
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger 
          className={`w-full bg-[#1a1f2e] border-gray-700 text-white h-10 ${shouldBlink ? 'dropdown-blink-animate' : ''}`}
          data-testid={`select-${label.toLowerCase().replace(/\s/g, '-')}`}
        >
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent className="bg-[#1a1f2e] border-gray-700">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="text-white hover:bg-gray-700"
              data-testid={`option-${option.value}`}
            >
              {getOptionLabel(option.value, option.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isCustom && (
        <textarea
          ref={textareaRef}
          value={customValue || ''}
          onChange={(e) => {
            onCustomChange(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
          }}
          placeholder={t && translationPrefix ? t(`${translationPrefix}.custom`) : `${label}...`}
          className="bg-[#1a1f2e] border-gray-700 text-white px-3 py-2 text-sm rounded-md resize-none overflow-hidden w-full border"
          disabled={disabled}
          rows={1}
          style={{ minHeight: '40px' }}
          data-testid={`input-${label.toLowerCase().replace(/\s/g, '-')}-custom`}
        />
      )}
    </div>
  );
}

// V405 Phase 2.1: 팁 풍선 (5초 페이드아웃) → 로드맵 고지 (팁 사라진 후 표시)
function AdultModeTipAndRoadmap({ 
  isActive, 
  t 
}: { 
  isActive: boolean; 
  t: ReturnType<typeof useTranslation>['t']; 
}) {
  const [showTip, setShowTip] = useState(false);
  const [isFading, setIsFading] = useState(false);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const prevActiveRef = useRef(isActive);
  
  useEffect(() => {
    // ON으로 전환될 때만 팁 표시
    if (isActive && !prevActiveRef.current) {
      setShowTip(true);
      setIsFading(false);
      setShowRoadmap(false);
      
      // 5초 후 페이드아웃 시작
      const fadeTimer = setTimeout(() => {
        setIsFading(true);
      }, 5000);
      
      // 페이드아웃 완료 후 팁 숨기고 로드맵 표시 (0.5초 트랜지션)
      const hideTimer = setTimeout(() => {
        setShowTip(false);
        setShowRoadmap(true);
      }, 5500);
      
      prevActiveRef.current = isActive;
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    }
    
    // OFF로 전환되면 모두 숨기고 상태 리셋
    if (!isActive && prevActiveRef.current) {
      setShowTip(false);
      setIsFading(false);
      setShowRoadmap(false);
      prevActiveRef.current = isActive;
    }
  }, [isActive]);

  if (!isActive) return null;

  return (
    <div className="mt-3">
      {/* 팁 풍선 - 5초 후 페이드아웃 (아이콘 없음) */}
      {showTip && (
        <div 
          className={`text-xs text-orange-400/90 bg-orange-500/10 rounded-lg px-3 py-2 border border-orange-500/20 transition-opacity duration-500 ${
            isFading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {t ? t('callnask:adult_mode.combo_tip') : 'Intensity changes completely based on combos. Mix settings to discover your own level!'}
        </div>
      )}
      {/* 🚀 로드맵 고지 - 팁이 사라진 후 표시 */}
      {showRoadmap && (
        <p className="text-[10px] text-gray-500 leading-relaxed animate-fade-in">
          {t ? t('callnask:adult_mode.roadmap_notice') : "Alpha version is limited. The 'Limitless Engine,' freeing your imagination, will be unlocked in the full version."}
        </p>
      )}
    </div>
  );
}

export function ScenarioDropdowns({ value, onChange, disabled, hideGenreAndAdult, onAdultToggle }: ScenarioDropdownsProps) {
  const { t } = useTranslation('callnask');
  
  // V521: Track genre changes for blink animation
  const [isBlinking, setIsBlinking] = useState(false);
  const prevGenreRef = useRef<GenreValue | undefined>(value.genre);
  
  // V521: Detect genre change and trigger sequential blink animation
  // V522: 5배 빠르게 - 마지막 delay(840ms) + animation(60ms) + buffer
  useEffect(() => {
    if (prevGenreRef.current !== value.genre && value.genre) {
      setIsBlinking(true);
      // Total duration: last delay (840ms) + animation (60ms) + buffer
      const timer = setTimeout(() => setIsBlinking(false), 1000);
      prevGenreRef.current = value.genre;
      return () => clearTimeout(timer);
    }
  }, [value.genre]);

  const updateField = <K extends keyof ScenarioOptionsV2>(
    field: K,
    fieldValue: ScenarioOptionsV2[K]
  ) => {
    const newValue = { ...value, [field]: fieldValue };
    
    if (field !== 'genre' && field !== 'adultContent') {
      const detectedGenre = getGenreFromOptions(newValue);
      if (detectedGenre !== value.genre) {
        newValue.genre = detectedGenre;
      }
    }
    
    onChange(newValue);
  };

  const handleGenreChange = (genre: GenreValue) => {
    const autoFill = GENRE_AUTO_FILL[genre];
    onChange({
      ...value,
      genre,
      ...autoFill,
    });
  };

  return (
    <div className="space-y-4">
      {/* V521: Inject CSS for blink animation */}
      <style dangerouslySetInnerHTML={{ __html: blinkAnimationStyle }} />
      {/* Genre buttons and +19 toggle - can be hidden when rendered externally */}
      {/* V523: +19 토글을 드롭다운 그리드로 이동, 장르 버튼만 여기에 표시 */}
      {!hideGenreAndAdult && (
        <div className="flex flex-wrap gap-2">
          {GENRE_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => handleGenreChange(option.value)}
              disabled={disabled}
              className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                value.genre === option.value
                  ? 'bg-cyan-500 text-white'
                  : 'bg-[#1a1f2e] text-gray-300 hover:bg-gray-700'
              }`}
              data-testid={`genre-${option.value}`}
            >
              {t(`genres.${option.value}`, option.label)}
            </button>
          ))}
        </div>
      )}

      {/* V521: Grid with sequential inner-dropdown blink animation */}
      {/* V522: delay 간격을 140ms로 줄여서 5배 빠르게 (700ms → 140ms) */}
      <div className="grid grid-cols-2 gap-3">
        <DropdownWithCustom
          label={t('options.relationship')}
          icon="💕"
          options={RELATIONSHIP_OPTIONS}
          value={value.relationship}
          customValue={value.relationshipCustom}
          onChange={(v) => updateField('relationship', v as ScenarioOptionsV2['relationship'])}
          onCustomChange={(v) => updateField('relationshipCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={0}
          translationPrefix="relationshipOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.location')}
          icon="📍"
          options={LOCATION_OPTIONS}
          value={value.location}
          customValue={value.locationCustom}
          onChange={(v) => updateField('location', v as ScenarioOptionsV2['location'])}
          onCustomChange={(v) => updateField('locationCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={140}
          translationPrefix="locationOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.time')}
          icon="⏰"
          options={TIME_OPTIONS}
          value={value.time}
          customValue={value.timeCustom}
          onChange={(v) => updateField('time', v as ScenarioOptionsV2['time'])}
          onCustomChange={(v) => updateField('timeCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={280}
          translationPrefix="timeOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.hook')}
          icon="🪝"
          options={HOOK_OPTIONS}
          value={value.hook}
          customValue={value.hookCustom}
          onChange={(v) => updateField('hook', v as ScenarioOptionsV2['hook'])}
          onCustomChange={(v) => updateField('hookCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={420}
          translationPrefix="hookOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.trope')}
          icon="🎭"
          options={TROPE_OPTIONS}
          value={value.trope}
          customValue={value.tropeCustom}
          onChange={(v) => updateField('trope', v as ScenarioOptionsV2['trope'])}
          onCustomChange={(v) => updateField('tropeCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={560}
          translationPrefix="tropeOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.tone')}
          icon="🎨"
          options={TONE_OPTIONS}
          value={value.tone}
          customValue={value.toneCustom}
          onChange={(v) => updateField('tone', v as ScenarioOptionsV2['tone'])}
          onCustomChange={(v) => updateField('toneCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={700}
          translationPrefix="toneOptions"
          t={t}
        />

        <DropdownWithCustom
          label={t('options.style')}
          icon="✍️"
          options={STYLE_OPTIONS}
          value={value.style}
          customValue={value.styleCustom}
          onChange={(v) => updateField('style', v as ScenarioOptionsV2['style'])}
          onCustomChange={(v) => updateField('styleCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={840}
          translationPrefix="styleOptions"
          t={t}
        />

        {/* V523: +19 ON/OFF 버튼 (드롭다운과 동일한 디자인) */}
        {/* V405: Use onAdultToggle callback for consent-based toggle if provided */}
        {/* V405 Phase 2.1: +19 버튼과 팁/로드맵을 수직으로 묶음 */}
        <div className="flex flex-col">
          <AdultContentButton
            value={value.adultContent}
            onChange={onAdultToggle ? () => onAdultToggle() : (checked) => updateField('adultContent', checked)}
            disabled={disabled}
            blinkActive={isBlinking}
            blinkDelayMs={980}
            t={t}
          />
          {/* V405 Phase 2.1: 팁 풍선 (5초 후 페이드아웃) + 로드맵 고지 (고정) */}
          <AdultModeTipAndRoadmap 
            isActive={value.adultContent} 
            t={t} 
          />
        </div>
      </div>
    </div>
  );
}

export function getDefaultScenarioOptionsV2(): ScenarioOptionsV2 {
  return {
    genre: 'romance',
    adultContent: false,
    characters: '',
    relationship: 'first_love',
    location: 'office',
    time: 'modern',
    hook: 'amnesia', // V521.2: 기억상실 (사용자 요청)
    trope: 'fake_dating',
    tone: 'sweet',
    style: 'dialogue',
  };
}
