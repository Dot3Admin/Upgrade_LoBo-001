import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Check, X, ArrowLeft, RefreshCw, Sparkles, Eye, Trash2, Settings } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type AvatarAsset = {
  id: string;
  partType: string;
  status: string;
  filePath: string;
  rawFilePath: string | null;
  prompt: string;
  adminPrompt: string | null;
  provider: string;
  stylePreset: string;
  paletteVersion: string;
  anchorX: number;
  anchorY: number;
  emotionHint: string | null;
  tags: string[] | null;
  createdAt: string;
  approvedAt: string | null;
};

const PART_TYPES = [
  { value: 'body', label: '🧍 몸통' },
  { value: 'hair', label: '💇 머리' },
  { value: 'eyes', label: '👀 눈' },
  { value: 'mouth', label: '👄 입' },
  { value: 'accessory', label: '🎩 악세사리' },
];
const EMOTIONS = [
  { value: 'neutral', label: '😐 중립' },
  { value: 'angry', label: '😠 분노' },
  { value: 'panic', label: '😰 당황' },
  { value: 'greed', label: '🤑 탐욕' },
  { value: 'crying', label: '😭 오열' },
  { value: 'mockery', label: '😏 조롱' },
];
const STYLE_PRESETS = [
  { value: 'cryptopunk_pixel', label: '크립토펑크 픽셀' },
  { value: 'retro_8bit', label: '레트로 8비트' },
  { value: 'cute_chibi', label: '큐트 치비' },
  { value: 'dark_gothic', label: '다크 고딕' },
];

const PART_TYPE_LABELS: Record<string, string> = {
  body: '몸통', hair: '머리', eyes: '눈', mouth: '입', accessory: '악세사리'
};
const STATUS_LABELS: Record<string, string> = {
  DRAFT: '초안', ACTIVE: '활성'
};

export default function PixelAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedPartType, setSelectedPartType] = useState<string>('body');
  const [adminPrompt, setAdminPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState('cryptopunk_pixel');
  const [emotionHint, setEmotionHint] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPartType, setFilterPartType] = useState<string>('all');

  const { data: assetsData, isLoading: assetsLoading, refetch: refetchAssets } = useQuery<{ success: boolean; assets: AvatarAsset[]; isAdmin: boolean }>({
    queryKey: ['/api/avatar-assets'],
  });

  const { data: providerData } = useQuery<{ success: boolean; currentProvider: string; availableProviders: string[] }>({
    queryKey: ['/api/avatar-system/provider'],
  });

  const generateMutation = useMutation({
    mutationFn: async (data: { partType: string; adminPrompt: string; stylePreset: string; emotionHint?: string }) => {
      const response = await apiRequest('POST', '/api/avatar-assets/generate', data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "생성 완료", description: `${data.asset.partType} 에셋이 생성되었습니다.` });
        queryClient.invalidateQueries({ queryKey: ['/api/avatar-assets'] });
        setAdminPrompt('');
      } else {
        toast({ title: "생성 실패", description: data.error, variant: "destructive" });
      }
    },
    onError: (error: any) => {
      toast({ title: "오류", description: error.message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (assetId: string) => {
      const response = await apiRequest('POST', `/api/avatar-assets/${assetId}/approve`);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "승인 완료", description: "에셋이 활성화되었습니다." });
        queryClient.invalidateQueries({ queryKey: ['/api/avatar-assets'] });
      }
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (assetId: string) => {
      const response = await apiRequest('DELETE', `/api/avatar-assets/${assetId}/reject`);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "거부됨", description: "에셋이 삭제되었습니다." });
        queryClient.invalidateQueries({ queryKey: ['/api/avatar-assets'] });
      }
    },
  });

  const handleGenerate = () => {
    if (!adminPrompt.trim()) {
      toast({ title: "입력 필요", description: "프롬프트를 입력해주세요.", variant: "destructive" });
      return;
    }
    generateMutation.mutate({
      partType: selectedPartType,
      adminPrompt: adminPrompt.trim(),
      stylePreset,
      emotionHint: emotionHint || undefined,
    });
  };

  const filteredAssets = (assetsData?.assets || []).filter(asset => {
    if (filterStatus !== 'all' && asset.status !== filterStatus) return false;
    if (filterPartType !== 'all' && asset.partType !== filterPartType) return false;
    return true;
  });

  const isAdmin = assetsData?.isAdmin ?? false;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => window.location.href = '/'} className="text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" />
              돌아가기
            </Button>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              🎨 Pixel Avatar Studio
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-purple-300 border-purple-500">
              Provider: {providerData?.currentProvider || 'loading...'}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => refetchAssets()} className="border-purple-500 text-purple-300 hover:bg-purple-500/20">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {!isAdmin && (
          <Card className="mb-6 bg-yellow-500/20 border-yellow-500">
            <CardContent className="py-4">
              <p className="text-yellow-200">⚠️ 관리자 권한이 필요합니다. 로그인 후 다시 시도해주세요.</p>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="generate" className="space-y-6">
          <TabsList className="bg-slate-800 border border-purple-500/30">
            <TabsTrigger value="generate" className="data-[state=active]:bg-purple-600">
              <Sparkles className="w-4 h-4 mr-2" />
              생성
            </TabsTrigger>
            <TabsTrigger value="library" className="data-[state=active]:bg-purple-600">
              <Eye className="w-4 h-4 mr-2" />
              라이브러리
            </TabsTrigger>
            <TabsTrigger value="settings" className="data-[state=active]:bg-purple-600">
              <Settings className="w-4 h-4 mr-2" />
              설정
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generate">
            <Card className="bg-slate-800/50 border-purple-500/30">
              <CardHeader>
                <CardTitle className="text-purple-200">새 에셋 생성</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-purple-200">파츠 타입</Label>
                    <Select value={selectedPartType} onValueChange={setSelectedPartType}>
                      <SelectTrigger className="bg-slate-700 border-purple-500/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PART_TYPES.map(pt => (
                          <SelectItem key={pt.value} value={pt.value}>{pt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-purple-200">스타일 프리셋</Label>
                    <Select value={stylePreset} onValueChange={setStylePreset}>
                      <SelectTrigger className="bg-slate-700 border-purple-500/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STYLE_PRESETS.map(sp => (
                          <SelectItem key={sp.value} value={sp.value}>{sp.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-purple-200">감정 힌트 (눈/입 전용)</Label>
                    <Select value={emotionHint || "none"} onValueChange={(v) => setEmotionHint(v === "none" ? "" : v)}>
                      <SelectTrigger className="bg-slate-700 border-purple-500/50">
                        <SelectValue placeholder="선택 안함" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">선택 안함</SelectItem>
                        {EMOTIONS.map(em => (
                          <SelectItem key={em.value} value={em.value}>{em.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-purple-200">프롬프트 (설명)</Label>
                  <Textarea
                    value={adminPrompt}
                    onChange={(e) => setAdminPrompt(e.target.value)}
                    placeholder="예: 빨간 머리카락, 스파이키 헤어스타일, 펑크 감성"
                    className="bg-slate-700 border-purple-500/50 min-h-[100px]"
                  />
                  <p className="text-xs text-slate-400">
                    스타일 프리셋이 자동으로 주입됩니다. 에셋 특징만 설명해주세요.
                  </p>
                </div>

                <Button 
                  onClick={handleGenerate}
                  disabled={generateMutation.isPending || !isAdmin}
                  className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                >
                  {generateMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      생성 중...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      에셋 생성
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="library">
            <Card className="bg-slate-800/50 border-purple-500/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-purple-200">에셋 라이브러리</CardTitle>
                  <div className="flex gap-2">
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger className="w-[120px] bg-slate-700 border-purple-500/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">모든 상태</SelectItem>
                        <SelectItem value="DRAFT">초안</SelectItem>
                        <SelectItem value="ACTIVE">활성</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={filterPartType} onValueChange={setFilterPartType}>
                      <SelectTrigger className="w-[120px] bg-slate-700 border-purple-500/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">모든 타입</SelectItem>
                        {PART_TYPES.map(pt => (
                          <SelectItem key={pt.value} value={pt.value}>{pt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {assetsLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                  </div>
                ) : filteredAssets.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    에셋이 없습니다. 새 에셋을 생성해보세요.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {filteredAssets.map(asset => (
                      <div key={asset.id} className="relative group">
                        <div className="bg-slate-700/50 rounded-lg p-2 border border-purple-500/20 hover:border-purple-500/50 transition-colors">
                          <div className="aspect-square bg-slate-900 rounded-md mb-2 flex items-center justify-center overflow-hidden">
                            <img 
                              src={asset.filePath} 
                              alt={asset.partType}
                              className="w-16 h-16 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>
                          <div className="flex items-center justify-between mb-1">
                            <Badge variant="outline" className={`text-xs ${asset.status === 'ACTIVE' ? 'border-green-500 text-green-400' : 'border-yellow-500 text-yellow-400'}`}>
                              {STATUS_LABELS[asset.status] || asset.status}
                            </Badge>
                            <span className="text-xs text-slate-400">{PART_TYPE_LABELS[asset.partType] || asset.partType}</span>
                          </div>
                          {asset.emotionHint && (
                            <span className="text-xs text-purple-300">😊 {EMOTIONS.find(e => e.value === asset.emotionHint)?.label || asset.emotionHint}</span>
                          )}
                          
                          {isAdmin && asset.status === 'DRAFT' && (
                            <div className="flex gap-1 mt-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="flex-1 h-7 text-green-400 hover:bg-green-500/20"
                                onClick={() => approveMutation.mutate(asset.id)}
                                disabled={approveMutation.isPending}
                              >
                                <Check className="w-3 h-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="flex-1 h-7 text-red-400 hover:bg-red-500/20"
                                onClick={() => rejectMutation.mutate(asset.id)}
                                disabled={rejectMutation.isPending}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings">
            <Card className="bg-slate-800/50 border-purple-500/30">
              <CardHeader>
                <CardTitle className="text-purple-200">시스템 설정</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-slate-700/50 rounded-lg">
                  <h3 className="font-semibold text-purple-200 mb-2">이미지 프로바이더</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-slate-400">현재:</span> <Badge>{providerData?.currentProvider}</Badge></p>
                    <p><span className="text-slate-400">사용 가능:</span> {providerData?.availableProviders?.join(', ')}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      환경변수 IMAGE_PROVIDER를 설정하여 프로바이더를 변경할 수 있습니다. (mock | dalle3 | gptimage)
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-slate-700/50 rounded-lg">
                  <h3 className="font-semibold text-purple-200 mb-2">에셋 통계</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-slate-400">전체:</span>
                      <span className="ml-2 font-bold">{assetsData?.assets?.length || 0}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">활성:</span>
                      <span className="ml-2 font-bold text-green-400">
                        {assetsData?.assets?.filter(a => a.status === 'ACTIVE').length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">초안:</span>
                      <span className="ml-2 font-bold text-yellow-400">
                        {assetsData?.assets?.filter(a => a.status === 'DRAFT').length || 0}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
