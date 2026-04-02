import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Upload, Trash2, RefreshCw, FileText, Database, BarChart3, Loader2 } from 'lucide-react';

interface NewsCard {
  id: number;
  categoryId: string;
  categoryName: string;
  headline: string;
  entity: string | null;
  summary: string | null;
  verdictQuestion: string | null;
  perspectivePro: string | null;
  perspectiveCon: string | null;
  communityComments: string[];
  discussionQuestions: string[];
  searchQuery: string | null;
  sources: Array<{ name: string; url: string }>;
  createdAt: string;
}

interface CategoryStats {
  category: string;
  count: number;
}

const CATEGORIES = [
  { id: 'SPORTS', label: '스포츠', labelEn: 'Sports', icon: '⚽' },
  { id: 'POLITICS', label: '정치', labelEn: 'Politics', icon: '🏛️' },
  { id: 'GAME', label: '게임', labelEn: 'Game', icon: '🎮' },
  { id: 'KPOP', label: 'KPOP', labelEn: 'KPOP', icon: '🎤' },
  { id: 'ENTERTAINMENT', label: '엔터테인먼트', labelEn: 'Entertainment', icon: '🎬' },
  { id: 'QUESTIONS', label: '질문', labelEn: 'Questions', icon: '❓' },
] as const;

export default function NewsAdminPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [activeCategory, setActiveCategory] = useState<string>('SPORTS');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Redirect to login if not authenticated (with returnUrl to come back here after login)
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: '인증 필요',
        description: '뉴스 관리 페이지는 로그인이 필요합니다.',
        variant: 'destructive',
      });
      // Store returnUrl in sessionStorage for reliable redirect after login
      sessionStorage.setItem('authReturnUrl', '/admin/news');
      navigate('/auth?returnUrl=/admin/news');
    }
  }, [authLoading, isAuthenticated, navigate, toast]);

  // Check if user is admin (role-based)
  const isAdmin = user?.role === 'admin' || user?.role === 'agent_admin' || user?.role === 'master';
  
  useEffect(() => {
    if (!authLoading && isAuthenticated && user && !isAdmin) {
      toast({
        title: '권한 없음',
        description: '관리자만 접근할 수 있습니다.',
        variant: 'destructive',
      });
      navigate('/');
    }
  }, [authLoading, isAuthenticated, user, isAdmin, navigate, toast]);

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/admin/news-cards/stats'],
  });

  const { data: cardsData, isLoading: cardsLoading, refetch: refetchCards } = useQuery({
    queryKey: ['/api/admin/news-cards', activeCategory],
    queryFn: () => fetch(`/api/admin/news-cards?category=${activeCategory}`, { credentials: 'include' }).then(r => r.json()),
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, category }: { file: File; category: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', category);
      
      const response = await fetch('/api/admin/news-cards/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: '업로드 성공',
        description: `${data.parsed}개 카드 중 ${data.cards?.length || 0}개가 처리되었습니다.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards/stats'] });
      setSelectedFile(null);
    },
    onError: (error: Error) => {
      toast({
        title: '업로드 실패',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (cardId: number) => apiRequest('DELETE', `/api/admin/news-cards/${cardId}`),
    onSuccess: () => {
      toast({ title: '삭제됨', description: '카드가 삭제되었습니다.' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards/stats'] });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (categoryName: string) => apiRequest('DELETE', `/api/admin/news-cards/category/${categoryName}`),
    onSuccess: (data: any) => {
      toast({ title: '카테고리 삭제됨', description: `${data.count}개의 카드가 삭제되었습니다.` });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/news-cards/stats'] });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (selectedFile && activeCategory) {
      uploadMutation.mutate({ file: selectedFile, category: activeCategory });
    }
  };

  const stats = (statsData as { stats?: CategoryStats[] })?.stats || [];
  const total = (statsData as { total?: number })?.total || 0;
  const cards: NewsCard[] = (cardsData as { cards?: NewsCard[] })?.cards || [];

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mx-auto mb-4" />
          <p className="text-slate-400">인증 확인 중...</p>
        </div>
      </div>
    );
  }

  // Don't render if not authenticated or not admin
  if (!isAuthenticated || !isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/auth')}
            className="text-slate-400 hover:text-white"
            data-testid="button-back"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            돌아가기
          </Button>
          <div>
            <h1 className="text-2xl font-bold">뉴스 DB 관리</h1>
            <p className="text-slate-400 text-sm">News Card Management System</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="bg-slate-900 border-slate-700">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-400 flex items-center gap-2">
                <Database className="w-4 h-4" />
                전체 카드 수
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-cyan-400" data-testid="text-total-cards">{total}</div>
            </CardContent>
          </Card>

          <Card className="bg-slate-900 border-slate-700 md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-400 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                카테고리별 현황
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {stats.map((stat) => {
                  const cat = CATEGORIES.find(c => c.id === stat.category);
                  return (
                    <Badge 
                      key={stat.category} 
                      variant="secondary"
                      className="bg-slate-800 text-slate-200 px-3 py-1"
                      data-testid={`badge-category-${stat.category}`}
                    >
                      {cat?.icon} {cat?.label || stat.category}: {stat.count}
                    </Badge>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="space-y-4">
          <TabsList className="bg-slate-900 border border-slate-700 p-1 flex flex-wrap h-auto gap-1">
            {CATEGORIES.map((cat) => (
              <TabsTrigger 
                key={cat.id}
                value={cat.id}
                className="data-[state=active]:bg-cyan-600 data-[state=active]:text-white px-4 py-2"
                data-testid={`tab-${cat.id}`}
              >
                <span className="mr-1">{cat.icon}</span>
                <span className="hidden sm:inline">{cat.label}</span>
                <span className="sm:hidden">{cat.id.slice(0, 2)}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {CATEGORIES.map((cat) => (
            <TabsContent key={cat.id} value={cat.id} className="space-y-4">
              <Card className="bg-slate-900 border-slate-700">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Upload className="w-5 h-5" />
                      마크다운 파일 업로드
                    </span>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => refetchCards()}
                        className="border-slate-600 text-slate-300"
                        data-testid="button-refresh"
                      >
                        <RefreshCw className="w-4 h-4 mr-1" />
                        새로고침
                      </Button>
                      <Button 
                        variant="destructive" 
                        size="sm"
                        onClick={() => {
                          if (confirm(`${cat.label} 카테고리의 모든 카드를 삭제하시겠습니까?`)) {
                            deleteCategoryMutation.mutate(cat.id);
                          }
                        }}
                        disabled={deleteCategoryMutation.isPending}
                        data-testid="button-delete-category"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        전체 삭제
                      </Button>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4 items-center">
                    <Input
                      type="file"
                      accept=".md,.markdown,.txt"
                      onChange={handleFileChange}
                      className="bg-slate-800 border-slate-600 text-slate-200 max-w-md"
                      data-testid="input-file-upload"
                    />
                    <Button
                      onClick={handleUpload}
                      disabled={!selectedFile || uploadMutation.isPending}
                      className="bg-cyan-600 hover:bg-cyan-500"
                      data-testid="button-upload"
                    >
                      {uploadMutation.isPending ? (
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4 mr-2" />
                      )}
                      업로드
                    </Button>
                    {selectedFile && (
                      <span className="text-sm text-slate-400 flex items-center gap-1">
                        <FileText className="w-4 h-4" />
                        {selectedFile.name}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    * 같은 카테고리 ID가 있으면 업데이트, 없으면 새로 추가됩니다 (Append 방식)
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-slate-900 border-slate-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Database className="w-5 h-5" />
                    저장된 뉴스 카드 ({cards.length}개)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {cardsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                    </div>
                  ) : cards.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Database className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>이 카테고리에 저장된 카드가 없습니다.</p>
                      <p className="text-sm mt-1">마크다운 파일을 업로드하여 카드를 추가하세요.</p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[500px]">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-slate-700 hover:bg-slate-800/50">
                            <TableHead className="text-slate-400">ID</TableHead>
                            <TableHead className="text-slate-400">헤드라인</TableHead>
                            <TableHead className="text-slate-400">엔티티</TableHead>
                            <TableHead className="text-slate-400">질문</TableHead>
                            <TableHead className="text-slate-400">댓글</TableHead>
                            <TableHead className="text-slate-400">토론질문</TableHead>
                            <TableHead className="text-slate-400 text-right">액션</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {cards.map((card) => (
                            <TableRow 
                              key={card.id} 
                              className="border-slate-700 hover:bg-slate-800/30"
                              data-testid={`row-card-${card.id}`}
                            >
                              <TableCell className="font-mono text-cyan-400">{card.categoryId}</TableCell>
                              <TableCell className="max-w-xs truncate text-slate-200" title={card.headline}>
                                {card.headline}
                              </TableCell>
                              <TableCell className="text-slate-400 max-w-[150px] truncate" title={card.entity || ''}>
                                {card.entity || '-'}
                              </TableCell>
                              <TableCell className="text-slate-400 max-w-[200px] truncate" title={card.verdictQuestion || ''}>
                                {card.verdictQuestion ? card.verdictQuestion.slice(0, 50) + '...' : '-'}
                              </TableCell>
                              <TableCell>
                                <Badge variant="secondary" className="bg-slate-700">
                                  {(card.communityComments || []).length}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant="secondary" className="bg-slate-700">
                                  {(card.discussionQuestions || []).length}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteMutation.mutate(card.id)}
                                  disabled={deleteMutation.isPending}
                                  className="text-red-400 hover:text-red-300 hover:bg-red-950/50"
                                  data-testid={`button-delete-${card.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
