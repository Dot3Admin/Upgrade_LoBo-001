import { useState, useRef, useEffect } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
          <SelectValue placeholder={`${label} 선택`} />
        </SelectTrigger>
        <SelectContent className="bg-[#1a1f2e] border-gray-700">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="text-white hover:bg-gray-700"
              data-testid={`option-${option.value}`}
            >
              {option.label}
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
          placeholder={`${label} 직접 입력...`}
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

export function ScenarioDropdowns({ value, onChange, disabled, hideGenreAndAdult }: ScenarioDropdownsProps) {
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
      {!hideGenreAndAdult && (
        <>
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
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between py-2 px-3 bg-[#1a1f2e] rounded-lg">
            <Label htmlFor="adult-content" className="text-sm text-gray-300 flex items-center gap-2">
              <span className="text-pink-400">+19</span>
              성인 콘텐츠
            </Label>
            <Switch
              id="adult-content"
              checked={value.adultContent}
              onCheckedChange={(checked) => updateField('adultContent', checked)}
              disabled={disabled}
              data-testid="toggle-adult-content"
            />
          </div>
        </>
      )}

      {/* V521: Grid with sequential inner-dropdown blink animation */}
      {/* V522: delay 간격을 140ms로 줄여서 5배 빠르게 (700ms → 140ms) */}
      <div className="grid grid-cols-2 gap-3">
        <DropdownWithCustom
          label="관계 설정"
          icon="💕"
          options={RELATIONSHIP_OPTIONS}
          value={value.relationship}
          customValue={value.relationshipCustom}
          onChange={(v) => updateField('relationship', v as ScenarioOptionsV2['relationship'])}
          onCustomChange={(v) => updateField('relationshipCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={0}
        />

        <DropdownWithCustom
          label="Location"
          icon="📍"
          options={LOCATION_OPTIONS}
          value={value.location}
          customValue={value.locationCustom}
          onChange={(v) => updateField('location', v as ScenarioOptionsV2['location'])}
          onCustomChange={(v) => updateField('locationCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={140}
        />

        <DropdownWithCustom
          label="Time"
          icon="⏰"
          options={TIME_OPTIONS}
          value={value.time}
          customValue={value.timeCustom}
          onChange={(v) => updateField('time', v as ScenarioOptionsV2['time'])}
          onCustomChange={(v) => updateField('timeCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={280}
        />

        <DropdownWithCustom
          label="Hook"
          icon="🪝"
          options={HOOK_OPTIONS}
          value={value.hook}
          customValue={value.hookCustom}
          onChange={(v) => updateField('hook', v as ScenarioOptionsV2['hook'])}
          onCustomChange={(v) => updateField('hookCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={420}
        />

        <DropdownWithCustom
          label="Trope"
          icon="🎭"
          options={TROPE_OPTIONS}
          value={value.trope}
          customValue={value.tropeCustom}
          onChange={(v) => updateField('trope', v as ScenarioOptionsV2['trope'])}
          onCustomChange={(v) => updateField('tropeCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={560}
        />

        <DropdownWithCustom
          label="Tone"
          icon="🎨"
          options={TONE_OPTIONS}
          value={value.tone}
          customValue={value.toneCustom}
          onChange={(v) => updateField('tone', v as ScenarioOptionsV2['tone'])}
          onCustomChange={(v) => updateField('toneCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={700}
        />

        <DropdownWithCustom
          label="Style"
          icon="✍️"
          options={STYLE_OPTIONS}
          value={value.style}
          customValue={value.styleCustom}
          onChange={(v) => updateField('style', v as ScenarioOptionsV2['style'])}
          onCustomChange={(v) => updateField('styleCustom', v)}
          disabled={disabled}
          blinkActive={isBlinking}
          blinkDelayMs={840}
        />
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
