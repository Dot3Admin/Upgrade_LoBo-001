import { useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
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

interface ScenarioDropdownsProps {
  value: ScenarioOptionsV2;
  onChange: (value: ScenarioOptionsV2) => void;
  disabled?: boolean;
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
}: DropdownWithCustomProps) {
  const isCustom = value === 'custom';

  return (
    <div className="space-y-2">
      <Label className="text-xs text-gray-400 flex items-center gap-1">
        {icon && <span>{icon}</span>}
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger 
          className="w-full bg-[#1a1f2e] border-gray-700 text-white h-10"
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
        <Input
          value={customValue || ''}
          onChange={(e) => onCustomChange(e.target.value)}
          placeholder={`${label} 직접 입력...`}
          className="bg-[#1a1f2e] border-gray-700 text-white h-10"
          disabled={disabled}
          data-testid={`input-${label.toLowerCase().replace(/\s/g, '-')}-custom`}
        />
      )}
    </div>
  );
}

export function ScenarioDropdowns({ value, onChange, disabled }: ScenarioDropdownsProps) {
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

      <div className="space-y-2">
        <Label className="text-xs text-gray-400 flex items-center gap-1">
          <span>🎭</span>
          Characters (인물)
        </Label>
        <div className="flex gap-2">
          <Input
            value={value.characters}
            onChange={(e) => updateField('characters', e.target.value)}
            placeholder="예: 윤아(소녀시대 멤버), 트럼프 (쉼표로 구분)"
            className="flex-1 bg-[#1a1f2e] border-gray-700 text-white h-10"
            disabled={disabled}
            data-testid="input-characters"
          />
          <button
            onClick={() => {
              const currentChars = value.characters.trim();
              const meTag = '나';
              if (!currentChars.includes(meTag)) {
                updateField('characters', currentChars ? `${currentChars}, ${meTag}` : meTag);
              }
            }}
            disabled={disabled}
            className="px-3 py-2 bg-[#1a1f2e] border border-gray-700 rounded-lg text-cyan-400 hover:bg-gray-700 transition-colors flex items-center gap-1 whitespace-nowrap"
            data-testid="button-add-me"
          >
            <span>👤</span>
            나 추가
          </button>
        </div>
      </div>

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
    hook: 'regression',
    trope: 'fake_dating',
    tone: 'sweet',
    style: 'dialogue',
  };
}
