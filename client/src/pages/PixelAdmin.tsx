import { useState, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Check, X, ArrowLeft, RefreshCw, Sparkles, Eye, Trash2, Settings, Copy, FileText, Upload, Download } from "lucide-react";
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
  fingerprint: string | null;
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
  const [promptPreviewOpen, setPromptPreviewOpen] = useState(false);
  const [lastPromptInfo, setLastPromptInfo] = useState<{
    userPrompt: string;
    presetPrompt: string;
    suffixPrompt: string;
    finalPrompt: string;
    reproPrompt: string;
    negativePrompt: string;
    provider: string;
  } | null>(null);
  
  const [selectedAsset, setSelectedAsset] = useState<AvatarAsset | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadPartType, setUploadPartType] = useState<string>('body');
  const [uploadStylePreset, setUploadStylePreset] = useState<string>('custom');
  const [uploadEmotionHint, setUploadEmotionHint] = useState<string>('');
  const [dragOver, setDragOver] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        if (data.promptInfo) {
          setLastPromptInfo(data.promptInfo);
        }
        setAdminPrompt('');
      } else {
        toast({ title: "생성 실패", description: data.error, variant: "destructive" });
      }
    },
    onError: (error: any) => {
      toast({ title: "오류", description: error.message, variant: "destructive" });
    },
  });

  const buildPreviewPrompt = () => {
    const presetText = `2D pixel art, 8-bit retro style, ${stylePreset} aesthetic.`;
    const suffixText = `Minimal colors, white/transparent background, centered, single asset only.`;
    const finalText = `${presetText} ${adminPrompt}. ${suffixText}`;
    
    const partLabels: Record<string, string> = {
      body: 'BODY BASE ONLY',
      hair: 'HAIR ONLY',
      eyes: 'EYES ONLY',
      mouth: 'MOUTH ONLY',
      accessory: 'ACCESSORY ONLY'
    };
    
    const partDescriptions: Record<string, string> = {
      body: `Create a 64x64 pixel-art sprite of an adult face base (skin only), front-facing, centered, neutral expression.
No hair, no eyes, no mouth, no eyebrows, no accessories—blank face plate with simple shading.`,
      hair: `Create a 64x64 pixel-art sprite of hair style only, front-facing, centered.
No face, no eyes, no background—hair asset only with subtle volume shading.`,
      eyes: `Create a 64x64 pixel-art sprite of eyes only, front-facing, centered.
No face outline, no mouth, no hair—isolated eye pair with ${emotionHint || 'neutral'} expression.
DO NOT draw the rest of the face.`,
      mouth: `Create a 64x64 pixel-art sprite of mouth only, front-facing, centered.
No face outline, no eyes, no nose—isolated mouth with ${emotionHint || 'neutral'} expression.
DO NOT draw the rest of the face.`,
      accessory: `Create a 64x64 pixel-art sprite of accessory only, front-facing, centered.
No face, no body—isolated accessory item with proper perspective.`
    };
    
    const partLabel = partLabels[selectedPartType] || 'ASSET';
    const partDesc = partDescriptions[selectedPartType] || `Create a 64x64 pixel-art sprite, front-facing, centered.`;
    
    const reproPromptText = `Cryptopunk pixel art avatar PART: ${partLabel}.
${partDesc}
User description: ${adminPrompt}
Style: ${stylePreset} aesthetic, limited palette (8–12 colors), high contrast, chunky pixels, crisp edges, retro game sprite.
Background: pure white or transparent. Single asset, centered with padding.`;
    
    const negativePromptText = `photorealistic, 3D render, smooth gradients, blur, anti-aliasing, text, watermark, logo, multiple characters, full body, background scene, shadows, reflections`;
    
    return { 
      presetPrompt: presetText, 
      suffixPrompt: suffixText, 
      finalPrompt: finalText, 
      userPrompt: adminPrompt,
      reproPrompt: reproPromptText,
      negativePrompt: negativePromptText
    };
  };

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast({ title: "복사됨", description: "클립보드에 복사되었습니다." });
  };

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch('/api/avatar-assets/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ 
          title: "업로드 완료", 
          description: data.warnings?.length ? `경고: ${data.warnings.join(', ')}` : "에셋이 등록되었습니다." 
        });
        queryClient.invalidateQueries({ queryKey: ['/api/avatar-assets'] });
        setUploadOpen(false);
        setUploadFile(null);
      } else if (data.existingAssetId) {
        toast({ 
          title: "중복 파일 감지", 
          description: "동일한 파일이 이미 존재합니다.", 
          variant: "destructive" 
        });
      } else {
        toast({ title: "업로드 실패", description: data.error, variant: "destructive" });
      }
    },
    onError: (error: any) => {
      toast({ title: "오류", description: error.message, variant: "destructive" });
    },
  });

  const handleUpload = () => {
    if (!uploadFile) return;
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('partType', uploadPartType);
    if (uploadStylePreset) formData.append('stylePreset', uploadStylePreset);
    if (uploadEmotionHint) formData.append('emotionHint', uploadEmotionHint);
    uploadMutation.mutate(formData);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type === 'image/png') {
      setUploadFile(file);
    } else {
      toast({ title: "PNG만 허용", description: "PNG 파일만 업로드할 수 있습니다.", variant: "destructive" });
    }
  }, [toast]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'image/png') {
      setUploadFile(file);
    } else if (file) {
      toast({ title: "PNG만 허용", description: "PNG 파일만 업로드할 수 있습니다.", variant: "destructive" });
    }
  };

  const openAssetDetail = (asset: AvatarAsset) => {
    setSelectedAsset(asset);
    setDetailOpen(true);
  };

  const downloadAsset = (asset: AvatarAsset) => {
    const link = document.createElement('a');
    link.href = asset.filePath;
    link.download = `${asset.partType}_${asset.id}.png`;
    link.click();
  };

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

                <div className="flex gap-3">
                  <Button 
                    onClick={handleGenerate}
                    disabled={generateMutation.isPending || !isAdmin}
                    className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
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
                  
                  <Dialog open={promptPreviewOpen} onOpenChange={setPromptPreviewOpen}>
                    <DialogTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="border-purple-500 text-purple-300 hover:bg-purple-500/20"
                        disabled={!adminPrompt.trim()}
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        AI 프롬프트 보기
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-slate-800 border-purple-500/50 max-w-2xl">
                      <DialogHeader>
                        <DialogTitle className="text-purple-200">AI 프롬프트 미리보기</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 mt-4">
                        {(() => {
                          const preview = buildPreviewPrompt();
                          return (
                            <>
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-purple-300">사용자 입력 (User Prompt)</Label>
                                  <Button size="sm" variant="ghost" onClick={() => copyToClipboard(preview.userPrompt)} className="h-6 px-2 text-purple-300">
                                    <Copy className="w-3 h-3" />
                                  </Button>
                                </div>
                                <div className="p-3 bg-slate-900 rounded-lg text-sm text-slate-300 font-mono">
                                  {preview.userPrompt || <span className="text-slate-500 italic">입력 없음</span>}
                                </div>
                              </div>
                              
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-blue-300">스타일 프리셋 (Preset Prompt)</Label>
                                  <Button size="sm" variant="ghost" onClick={() => copyToClipboard(preview.presetPrompt)} className="h-6 px-2 text-blue-300">
                                    <Copy className="w-3 h-3" />
                                  </Button>
                                </div>
                                <div className="p-3 bg-blue-900/30 rounded-lg text-sm text-blue-200 font-mono border border-blue-500/30">
                                  {preview.presetPrompt}
                                </div>
                              </div>
                              
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-green-300">최종 프롬프트 (Final Prompt to AI)</Label>
                                  <Button size="sm" variant="ghost" onClick={() => copyToClipboard(preview.finalPrompt)} className="h-6 px-2 text-green-300">
                                    <Copy className="w-3 h-3" />
                                  </Button>
                                </div>
                                <div className="p-3 bg-green-900/30 rounded-lg text-sm text-green-200 font-mono border border-green-500/30 max-h-40 overflow-y-auto">
                                  {preview.finalPrompt}
                                </div>
                              </div>
                              
                              <div className="pt-4 border-t border-pink-500/30 mt-4">
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-pink-300 text-base font-semibold">🎨 ChatGPT 재현 프롬프트</Label>
                                    <Button size="sm" variant="outline" onClick={() => copyToClipboard(preview.reproPrompt)} className="border-pink-500 text-pink-300 hover:bg-pink-500/20">
                                      <Copy className="w-3 h-3 mr-1" />
                                      복사
                                    </Button>
                                  </div>
                                  <p className="text-xs text-pink-200/70">ChatGPT 이미지 생성에서 그대로 사용 가능한 최적화된 프롬프트</p>
                                  <div className="p-3 bg-pink-900/30 rounded-lg text-sm text-pink-200 font-mono border border-pink-500/30 max-h-48 overflow-y-auto whitespace-pre-wrap">
                                    {preview.reproPrompt}
                                  </div>
                                </div>
                                
                                <div className="space-y-2 mt-4">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-red-300">❌ 네거티브 프롬프트</Label>
                                    <Button size="sm" variant="ghost" onClick={() => copyToClipboard(preview.negativePrompt)} className="h-6 px-2 text-red-300">
                                      <Copy className="w-3 h-3" />
                                    </Button>
                                  </div>
                                  <div className="p-2 bg-red-900/20 rounded-lg text-xs text-red-200/80 font-mono border border-red-500/20">
                                    {preview.negativePrompt}
                                  </div>
                                </div>
                              </div>
                              
                              <div className="pt-2 border-t border-slate-700">
                                <p className="text-xs text-slate-400">
                                  프로바이더: <Badge className="ml-1">{providerData?.currentProvider || 'mock'}</Badge>
                                </p>
                              </div>

                              {lastPromptInfo && (
                                <div className="p-3 bg-yellow-900/20 rounded-lg border border-yellow-500/30">
                                  <p className="text-xs text-yellow-300 mb-2">마지막으로 생성된 프롬프트 (실제 전송됨):</p>
                                  <div className="text-xs text-yellow-200 font-mono max-h-20 overflow-y-auto">
                                    {lastPromptInfo.finalPrompt}
                                  </div>
                                  {lastPromptInfo.reproPrompt && (
                                    <div className="mt-2 pt-2 border-t border-yellow-500/20">
                                      <p className="text-xs text-pink-300 mb-1">재현 프롬프트:</p>
                                      <div className="text-xs text-pink-200/80 font-mono max-h-20 overflow-y-auto whitespace-pre-wrap">
                                        {lastPromptInfo.reproPrompt}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="library">
            <Card className="bg-slate-800/50 border-purple-500/30">
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-purple-200">에셋 라이브러리</CardTitle>
                  <div className="flex gap-2 flex-wrap">
                    {isAdmin && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setUploadOpen(true)}
                        className="border-pink-500 text-pink-300 hover:bg-pink-500/20"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        PNG 업로드
                      </Button>
                    )}
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger className="w-[100px] bg-slate-700 border-purple-500/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">모든 상태</SelectItem>
                        <SelectItem value="DRAFT">초안</SelectItem>
                        <SelectItem value="ACTIVE">활성</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={filterPartType} onValueChange={setFilterPartType}>
                      <SelectTrigger className="w-[100px] bg-slate-700 border-purple-500/50">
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
                    에셋이 없습니다. 새 에셋을 생성하거나 업로드해보세요.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {filteredAssets.map(asset => (
                      <div key={asset.id} className="relative group cursor-pointer" onClick={() => openAssetDetail(asset)}>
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
                            <div className="flex gap-1 mt-2" onClick={(e) => e.stopPropagation()}>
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
            
            <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
              <DialogContent className="bg-slate-800 border-purple-500/50 max-w-2xl">
                <DialogHeader>
                  <DialogTitle className="text-purple-200">에셋 상세</DialogTitle>
                </DialogHeader>
                {selectedAsset && (
                  <div className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center">
                        <Label className="text-slate-400 text-xs">Raw (원본)</Label>
                        <div className="bg-slate-900 rounded-lg p-4 mt-1 flex items-center justify-center">
                          {selectedAsset.rawFilePath ? (
                            <img 
                              src={selectedAsset.rawFilePath} 
                              alt="Raw"
                              className="max-w-full max-h-32 object-contain"
                            />
                          ) : (
                            <span className="text-slate-500 text-xs">원본 없음</span>
                          )}
                        </div>
                      </div>
                      <div className="text-center">
                        <Label className="text-slate-400 text-xs">Processed (64x64)</Label>
                        <div className="bg-slate-900 rounded-lg p-4 mt-1 flex items-center justify-center">
                          <img 
                            src={selectedAsset.filePath} 
                            alt="Processed"
                            className="w-16 h-16 object-contain"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <Label className="text-slate-400">파츠 타입</Label>
                        <p className="text-purple-200">{PART_TYPE_LABELS[selectedAsset.partType] || selectedAsset.partType}</p>
                      </div>
                      <div>
                        <Label className="text-slate-400">상태</Label>
                        <Badge variant="outline" className={selectedAsset.status === 'ACTIVE' ? 'border-green-500 text-green-400' : 'border-yellow-500 text-yellow-400'}>
                          {STATUS_LABELS[selectedAsset.status] || selectedAsset.status}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-slate-400">스타일</Label>
                        <p className="text-purple-200">{selectedAsset.stylePreset}</p>
                      </div>
                      <div>
                        <Label className="text-slate-400">프로바이더</Label>
                        <p className="text-purple-200">{selectedAsset.provider}</p>
                      </div>
                      {selectedAsset.emotionHint && (
                        <div>
                          <Label className="text-slate-400">감정 힌트</Label>
                          <p className="text-purple-200">{EMOTIONS.find(e => e.value === selectedAsset.emotionHint)?.label || selectedAsset.emotionHint}</p>
                        </div>
                      )}
                      <div>
                        <Label className="text-slate-400">생성일</Label>
                        <p className="text-purple-200 text-xs">{new Date(selectedAsset.createdAt).toLocaleString('ko-KR')}</p>
                      </div>
                    </div>
                    
                    {selectedAsset.fingerprint && (
                      <div>
                        <Label className="text-slate-400">Fingerprint</Label>
                        <p className="text-xs text-slate-500 font-mono truncate">{selectedAsset.fingerprint}</p>
                      </div>
                    )}
                    
                    <div className="flex gap-2 pt-4 border-t border-slate-700">
                      <Button
                        variant="outline"
                        className="flex-1 border-blue-500 text-blue-300 hover:bg-blue-500/20"
                        onClick={() => downloadAsset(selectedAsset)}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        다운로드
                      </Button>
                      {isAdmin && selectedAsset.status === 'DRAFT' && (
                        <>
                          <Button
                            className="flex-1 bg-green-600 hover:bg-green-700"
                            onClick={() => {
                              approveMutation.mutate(selectedAsset.id);
                              setDetailOpen(false);
                            }}
                          >
                            <Check className="w-4 h-4 mr-2" />
                            승인
                          </Button>
                          <Button
                            variant="destructive"
                            className="flex-1"
                            onClick={() => {
                              rejectMutation.mutate(selectedAsset.id);
                              setDetailOpen(false);
                            }}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            삭제
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
            
            <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
              <DialogContent className="bg-slate-800 border-purple-500/50 max-w-lg">
                <DialogHeader>
                  <DialogTitle className="text-purple-200">PNG 에셋 업로드</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                      dragOver ? 'border-pink-500 bg-pink-500/10' : 'border-slate-600 hover:border-purple-500'
                    }`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                    {uploadFile ? (
                      <div className="space-y-2">
                        <div className="w-16 h-16 mx-auto bg-slate-900 rounded-lg flex items-center justify-center">
                          <img 
                            src={URL.createObjectURL(uploadFile)} 
                            alt="Preview" 
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <p className="text-sm text-purple-200">{uploadFile.name}</p>
                        <p className="text-xs text-slate-400">{(uploadFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-12 h-12 mx-auto text-slate-500 mb-2" />
                        <p className="text-slate-400">PNG 파일을 드래그하거나 클릭하세요</p>
                        <p className="text-xs text-slate-500 mt-1">최대 5MB</p>
                      </>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-purple-200">파츠 타입 *</Label>
                      <Select value={uploadPartType} onValueChange={setUploadPartType}>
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
                      <Label className="text-purple-200">스타일</Label>
                      <Select value={uploadStylePreset} onValueChange={setUploadStylePreset}>
                        <SelectTrigger className="bg-slate-700 border-purple-500/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="custom">커스텀</SelectItem>
                          {STYLE_PRESETS.map(sp => (
                            <SelectItem key={sp.value} value={sp.value}>{sp.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  {(uploadPartType === 'eyes' || uploadPartType === 'mouth') && (
                    <div className="space-y-2">
                      <Label className="text-purple-200">감정 힌트 (선택)</Label>
                      <Select value={uploadEmotionHint || "none"} onValueChange={(v) => setUploadEmotionHint(v === "none" ? "" : v)}>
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
                  )}
                  
                  <div className="p-3 bg-slate-700/50 rounded-lg text-xs text-slate-400">
                    <p className="font-semibold mb-1">자동 처리:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>64x64가 아니면 자동 리사이즈</li>
                      <li>흰 배경은 투명화 처리</li>
                      <li>중복 파일 자동 감지</li>
                    </ul>
                  </div>
                  
                  <Button
                    onClick={handleUpload}
                    disabled={!uploadFile || uploadMutation.isPending}
                    className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                  >
                    {uploadMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        업로드 중...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        업로드
                      </>
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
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
