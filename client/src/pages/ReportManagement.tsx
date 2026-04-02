import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Eye,
  Shield,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Filter
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface ReportSnapshot {
  title?: string;
  authorNickname?: string;
  messages?: Array<{
    speaker?: string;
    content?: string;
  }>;
}

interface ContentReport {
  id: number;
  reportId: string;
  sharedPageId: string;
  reason: string;
  snapshot: ReportSnapshot | null;
  status: string;
  reporterInfo: { country?: string; city?: string; cookieId?: string } | null;
  authorAppeal: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: '대기중', color: 'bg-yellow-500', icon: Clock },
  reviewing: { label: '검토중', color: 'bg-blue-500', icon: Eye },
  blocked: { label: '차단됨', color: 'bg-red-500', icon: XCircle },
  resolved: { label: '처리완료', color: 'bg-green-500', icon: CheckCircle },
  dismissed: { label: '기각', color: 'bg-gray-500', icon: Shield },
};

export default function ReportManagement() {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedReport, setExpandedReport] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<ContentReport | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [authToken, setAuthToken] = useState<string | null>(null);

  const authMutation = useMutation({
    mutationFn: async (pwd: string) => {
      const res = await fetch('/api/reports/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd }),
      });
      if (!res.ok) throw new Error('인증 실패');
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success && data.token) {
        setAuthToken(data.token);
        setIsAuthenticated(true);
        sessionStorage.setItem('report_auth_token', data.token);
      } else {
        setAuthError('비밀번호가 올바르지 않습니다.');
      }
    },
    onError: () => {
      setAuthError('비밀번호가 올바르지 않습니다.');
    },
  });

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    authMutation.mutate(password);
  };

  const { data, isLoading, error } = useQuery<{ success: boolean; reports: ContentReport[] }>({
    queryKey: ['/api/reports', authToken],
    enabled: isAuthenticated && !!authToken,
    queryFn: async () => {
      const res = await fetch('/api/reports', {
        headers: { 'Authorization': `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ reportId, status, adminNote }: { reportId: string; status: string; adminNote?: string }) => {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status, adminNote }),
      });
      if (!res.ok) throw new Error('Update failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/reports'] });
      toast({ title: '상태가 업데이트되었습니다' });
      setSelectedReport(null);
      setAdminNote('');
    },
    onError: () => {
      toast({ title: '업데이트 실패', variant: 'destructive' });
    },
  });

  const reports = data?.reports || [];
  const filteredReports = statusFilter === 'all' 
    ? reports 
    : reports.filter(r => r.status === statusFilter);

  const statusCounts = reports.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const handleStatusChange = (reportId: string, newStatus: string) => {
    updateMutation.mutate({ reportId, status: newStatus, adminNote: adminNote || undefined });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-full max-w-md p-8">
          <div className="text-center mb-8">
            <Shield className="w-16 h-16 text-cyan-400 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-white mb-2">신고 관리</h1>
            <p className="text-slate-400">관리자 비밀번호를 입력하세요</p>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              data-testid="password-input"
              autoFocus
            />
            {authError && (
              <p className="text-red-400 text-sm">{authError}</p>
            )}
            <Button
              type="submit"
              className="w-full bg-cyan-600 hover:bg-cyan-700"
              disabled={authMutation.isPending}
              data-testid="login-button"
            >
              {authMutation.isPending ? '확인 중...' : '로그인'}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-white">로딩 중...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">데이터 로드 실패</h1>
          <p className="text-slate-400">신고 목록을 불러오는데 실패했습니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <AlertTriangle className="w-8 h-8 text-red-400" />
          <h1 className="text-2xl font-bold">신고 관리</h1>
          <Badge variant="outline" className="ml-2 text-white border-slate-500">
            총 {reports.length}건
          </Badge>
        </div>

        <div className="grid grid-cols-5 gap-4 mb-6">
          {Object.entries(STATUS_CONFIG).map(([key, config]) => (
            <Card 
              key={key}
              className={`bg-slate-900 border-slate-700 cursor-pointer transition-all ${
                statusFilter === key ? 'ring-2 ring-blue-500' : ''
              }`}
              onClick={() => setStatusFilter(statusFilter === key ? 'all' : key)}
              data-testid={`filter-${key}`}
            >
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-300 font-medium">{config.label}</p>
                  <p className="text-2xl font-bold text-white">{statusCounts[key] || 0}</p>
                </div>
                <div className={`w-3 h-3 rounded-full ${config.color}`} />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex items-center gap-4 mb-4">
          <Filter className="w-4 h-4 text-slate-400" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48 bg-slate-900 border-slate-700" data-testid="status-filter">
              <SelectValue placeholder="상태 필터" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">전체</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                <SelectItem key={key} value={key}>{config.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-4">
          {filteredReports.length === 0 ? (
            <Card className="bg-slate-900 border-slate-700">
              <CardContent className="p-8 text-center text-slate-400">
                신고 내역이 없습니다
              </CardContent>
            </Card>
          ) : (
            filteredReports.map((report) => {
              const isExpanded = expandedReport === report.reportId;
              const StatusIcon = STATUS_CONFIG[report.status]?.icon || Clock;
              
              return (
                <Card 
                  key={report.reportId} 
                  className="bg-slate-900 border-slate-700"
                  data-testid={`report-${report.reportId}`}
                >
                  <CardHeader 
                    className="cursor-pointer"
                    onClick={() => setExpandedReport(isExpanded ? null : report.reportId)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <StatusIcon className={`w-5 h-5 ${
                          report.status === 'pending' ? 'text-yellow-400' :
                          report.status === 'reviewing' ? 'text-blue-400' :
                          report.status === 'blocked' ? 'text-red-400' :
                          report.status === 'resolved' ? 'text-green-400' :
                          'text-gray-400'
                        }`} />
                        <div>
                          <CardTitle className="text-base text-white">
                            {report.snapshot?.title || '제목 없음'}
                          </CardTitle>
                          <p className="text-sm text-slate-300 mt-1">
                            작성자: {report.snapshot?.authorNickname || '알 수 없음'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge className={STATUS_CONFIG[report.status]?.color || 'bg-gray-500'}>
                          {STATUS_CONFIG[report.status]?.label || report.status}
                        </Badge>
                        <span className="text-sm text-slate-300">
                          {format(new Date(report.createdAt), 'yyyy.MM.dd HH:mm', { locale: ko })}
                        </span>
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </div>
                    </div>
                  </CardHeader>
                  
                  {isExpanded && (
                    <CardContent className="border-t border-slate-700 pt-4 space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-slate-300 mb-1">신고 사유</p>
                          <p className="text-white bg-slate-800 p-3 rounded">{report.reason}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-300 mb-1">신고자 정보</p>
                          <p className="text-white bg-slate-800 p-3 rounded">
                            {report.reporterInfo?.country || '알 수 없음'} / {report.reporterInfo?.city || '알 수 없음'}
                          </p>
                        </div>
                      </div>
                      
                      <div>
                        <p className="text-sm text-slate-300 mb-1">공유 페이지 ID</p>
                        <div className="flex items-center gap-2">
                          <code className="text-xs text-cyan-300 bg-slate-800 px-2 py-1 rounded">{report.sharedPageId}</code>
                          <a 
                            href={`/share/${report.sharedPageId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 flex items-center gap-1 text-sm"
                          >
                            <ExternalLink className="w-4 h-4" />
                            페이지 보기
                          </a>
                        </div>
                      </div>

                      {report.snapshot?.messages && report.snapshot.messages.length > 0 && (
                        <div>
                          <p className="text-sm text-slate-300 mb-1">콘텐츠 미리보기</p>
                          <div className="bg-slate-800 p-3 rounded max-h-40 overflow-y-auto text-sm">
                            {report.snapshot.messages.slice(0, 3).map((msg, idx) => (
                              <div key={idx} className="mb-2">
                                <span className="text-blue-400">{msg.speaker || 'Unknown'}:</span>{' '}
                                <span className="text-slate-300">
                                  {msg.content?.substring(0, 100)}
                                  {(msg.content?.length || 0) > 100 && '...'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {report.adminNote && (
                        <div>
                          <p className="text-sm text-slate-300 mb-1">관리자 메모</p>
                          <p className="text-white bg-slate-800 p-3 rounded">{report.adminNote}</p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-4 border-t border-slate-700">
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-blue-600 hover:bg-blue-700 border-blue-600"
                          onClick={() => {
                            setSelectedReport(report);
                            setAdminNote(report.adminNote || '');
                          }}
                          data-testid={`manage-${report.reportId}`}
                        >
                          상태 변경
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>

      <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
          <DialogHeader>
            <DialogTitle>신고 처리</DialogTitle>
          </DialogHeader>
          {selectedReport && (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-400 mb-2">관리자 메모</p>
                <Textarea
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="처리 내용을 기록하세요..."
                  className="bg-slate-800 border-slate-700"
                  data-testid="admin-note-input"
                />
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-2">상태 변경</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleStatusChange(selectedReport.reportId, 'reviewing')}
                    disabled={updateMutation.isPending}
                    data-testid="status-reviewing"
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    검토중
                  </Button>
                  <Button
                    size="sm"
                    className="bg-red-600 hover:bg-red-700"
                    onClick={() => handleStatusChange(selectedReport.reportId, 'blocked')}
                    disabled={updateMutation.isPending}
                    data-testid="status-blocked"
                  >
                    <XCircle className="w-4 h-4 mr-1" />
                    차단
                  </Button>
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => handleStatusChange(selectedReport.reportId, 'resolved')}
                    disabled={updateMutation.isPending}
                    data-testid="status-resolved"
                  >
                    <CheckCircle className="w-4 h-4 mr-1" />
                    처리완료
                  </Button>
                  <Button
                    size="sm"
                    className="bg-gray-600 hover:bg-gray-700"
                    onClick={() => handleStatusChange(selectedReport.reportId, 'dismissed')}
                    disabled={updateMutation.isPending}
                    data-testid="status-dismissed"
                  >
                    <Shield className="w-4 h-4 mr-1" />
                    기각
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
