import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { User, Save, Trash2 } from 'lucide-react';
import { useUserPersona } from '@/hooks/useUserPersona';
import { useToast } from '@/hooks/use-toast';

interface UserPersonaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserPersonaModal({ open, onOpenChange }: UserPersonaModalProps) {
  const { persona, setPersona, clearPersona, hasPersona } = useUserPersona();
  const { toast } = useToast();
  
  const [alias, setAlias] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (open) {
      setAlias(persona.alias);
      setDescription(persona.description);
    }
  }, [open, persona]);

  const handleSave = () => {
    if (!alias.trim()) {
      toast({
        title: '이름을 입력해주세요',
        description: '"나"로 사용할 이름(별명)을 입력해주세요.',
        variant: 'destructive',
      });
      return;
    }

    setPersona({
      alias: alias.trim(),
      description: description.trim(),
    });

    toast({
      title: '프로필 저장됨',
      description: `"${alias.trim()}" 프로필이 저장되었습니다.`,
    });

    onOpenChange(false);
  };

  const handleClear = () => {
    clearPersona();
    setAlias('');
    setDescription('');
    toast({
      title: '프로필 삭제됨',
      description: '내 프로필 정보가 삭제되었습니다.',
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <User className="w-5 h-5 text-cyan-400" />
            내 프로필 설정
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            시나리오에서 "나"로 참여할 때 사용할 프로필을 설정하세요.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="alias" className="text-slate-300">
              이름 (별명) <span className="text-red-400">*</span>
            </Label>
            <Input
              id="alias"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="예: 민수, Alex, 나"
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
              maxLength={30}
              data-testid="input-persona-alias"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-slate-300">
              상세 자기소개 (선택)
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="예: 30대 개발자, 논리적인 말투 선호, INTJ, 커피를 좋아함"
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              maxLength={500}
              data-testid="input-persona-description"
            />
            <p className="text-xs text-slate-500">{description.length}/500</p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              onClick={handleSave}
              className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white"
              data-testid="button-save-persona"
            >
              <Save className="w-4 h-4 mr-2" />
              저장
            </Button>
            {hasPersona && (
              <Button
                onClick={handleClear}
                variant="outline"
                className="border-red-600 text-red-400 hover:bg-red-600/20"
                data-testid="button-clear-persona"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                삭제
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
