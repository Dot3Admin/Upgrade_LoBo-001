import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { ko } from 'date-fns/locale';
import { 
  RefreshCw, Users, DollarSign, Globe, Monitor, UserX, 
  Lock, Eye, EyeOff, TrendingUp, Smartphone, Laptop, CalendarIcon,
  Clock, LogOut, Sparkles, Share2, MousePointerClick, BarChart3
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';

interface DashboardData {
  periodVisitors: number;
  periodCost: number;
  byCountry: Array<{ country: string; city: string; visitors: number; cost: number; percentage: number }>;
  byModel: Array<{ model: string; tokens: number; cost: number; calls: number }>;
  byFeature: Array<{ feature: string; model: string; calls: number; tokens: number; cost: number }>;
}

interface DailyTrend {
  date: string;
  models: Array<{ model: string; tokens: number; cost: number }>;
}

interface DeviceStats {
  devices: Array<{ type: string; count: number; percentage: number }>;
  browsers: Array<{ name: string; count: number; percentage: number }>;
  os: Array<{ name: string; count: number; percentage: number }>;
  legacyCount?: number;
  v401Count?: number;
}

interface Country {
  code: string;
  name: string;
  count: number;
}

interface DailyBreakdown {
  date: string;
  visitors: number;
  totalCost: number;
  costPerUser: number;
  requests: number;
}

interface GrowthStats {
  activeUsers: {
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
    stickinessPercent: string;
  };
  sessionMetrics: {
    totalSessions: number;
    avgDurationSec: number;
    avgDurationFormatted: string;
    bounceRate: number;
    bounceRatePercent: string;
    bounceSessions: number;
  };
  dailyActiveUsersTrend: Array<{
    date: string;
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
  }>;
  userSegmentation: {
    newUsers: number;
    returningUsers: number;
    newUserPercent: string;
    returningUserPercent: string;
    totalUniqueVisitors: number;
  };
  referrerAnalysis: {
    sharePageUsers: number;
    directUsers: number;
    sharePageRetention: number;
    directRetention: number;
    sharePageRetentionPercent: string;
    directRetentionPercent: string;
  };
  creatorMetrics: {
    totalVisitors: number;
    totalCreators: number;
    conversionRate: number;
    conversionRatePercent: string;
    avgContentPerUser: number;
    avgContentPerCreator: number;
    dailyCreatorStats: Array<{
      date: string;
      creators: number;
      contentCount: number;
      avgPerCreator: number;
    }>;
  };
  period: {
    from: string;
    to: string;
    days: number;
  };
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#8dd1e1'];
const GROWTH_COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function SecretAdminDashboard() {
  const params = useParams<{ secretPath: string }>();
  const secretPath = params.secretPath;

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [token, setToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 페이지 새로고침 시 저장된 토큰 복원
  useEffect(() => {
    const savedToken = sessionStorage.getItem(`admin_token_${secretPath}`);
    if (savedToken) {
      setToken(savedToken);
      setIsAuthenticated(true);
    }
  }, [secretPath]);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dailyTrends, setDailyTrends] = useState<DailyTrend[]>([]);
  const [deviceStats, setDeviceStats] = useState<DeviceStats | null>(null);
  const [countries, setCountries] = useState<Country[]>([]);
  const [dailyBreakdown, setDailyBreakdown] = useState<DailyBreakdown[]>([]);
  const [growthStats, setGrowthStats] = useState<GrowthStats | null>(null);
  const [activeTab, setActiveTab] = useState('analytics');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: subDays(new Date(), 30),
    to: new Date(),
  });
  const [excludeLegacy, setExcludeLegacy] = useState(false);
  const [excludeAdminIp, setExcludeAdminIp] = useState(true);

  const fetchData = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const countryParam = selectedCountry !== 'all' ? `&country=${selectedCountry}` : '';
      // UTC 경계로 정규화하여 시간대 문제 방지
      const startDate = startOfDay(dateRange.from).toISOString();
      const endDate = endOfDay(dateRange.to).toISOString();
      const dateParams = `startDate=${startDate}&endDate=${endDate}`;

      const legacyParam = `&excludeLegacy=${excludeLegacy}&excludeAdminIp=${excludeAdminIp}`;
      // 🎯 V408: countries API에도 excludeAdminIp 파라미터 추가
      const [dashboardRes, trendsRes, deviceRes, countriesRes, dailyRes] = await Promise.all([
        fetch(`/api/secret-admin/${secretPath}/dashboard?${dateParams}${countryParam}${legacyParam}`, { headers }),
        fetch(`/api/secret-admin/${secretPath}/daily-trends?${dateParams}${countryParam}${legacyParam}`, { headers }),
        fetch(`/api/secret-admin/${secretPath}/device-stats?${dateParams}${countryParam}${legacyParam}&v401=true`, { headers }),
        fetch(`/api/secret-admin/${secretPath}/countries?${dateParams}${legacyParam}`, { headers }),
        fetch(`/api/secret-admin/${secretPath}/daily-breakdown?${dateParams}${countryParam}${legacyParam}`, { headers }),
      ]);

      if (!dashboardRes.ok || !trendsRes.ok || !deviceRes.ok) {
        if (dashboardRes.status === 401) {
          setIsAuthenticated(false);
          setToken('');
          sessionStorage.removeItem(`admin_token_${secretPath}`);
          return;
        }
        throw new Error('API 요청 실패');
      }

      const [dashboardData, trendsData, deviceData, countriesData, dailyData] = await Promise.all([
        dashboardRes.json(),
        trendsRes.json(),
        deviceRes.json(),
        countriesRes.json(),
        dailyRes.ok ? dailyRes.json() : [],
      ]);

      setDashboard(dashboardData);
      setDailyTrends(trendsData);
      setDeviceStats(deviceData);
      setCountries(countriesData);
      setDailyBreakdown(dailyData);
    } catch (error) {
      console.error('데이터 조회 실패:', error);
    } finally {
      setIsLoading(false);
    }
  }, [token, secretPath, selectedCountry, dateRange, excludeLegacy, excludeAdminIp]);

  const fetchGrowthStats = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const startDate = dateRange.from.toISOString().split('T')[0];
      const endDate = dateRange.to.toISOString().split('T')[0];
      const countryParam = selectedCountry && selectedCountry !== 'all' ? `&country=${encodeURIComponent(selectedCountry)}` : '';
      const res = await fetch(`/api/secret-admin/${secretPath}/growth-stats?startDate=${startDate}&endDate=${endDate}${countryParam}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setGrowthStats(data);
      }
    } catch (error) {
      console.error('Growth stats 조회 실패:', error);
    } finally {
      setIsLoading(false);
    }
  }, [token, secretPath, dateRange, selectedCountry]);

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchData();
    }
  }, [isAuthenticated, token, fetchData]);

  useEffect(() => {
    if (isAuthenticated && token && activeTab === 'growth') {
      fetchGrowthStats();
    }
  }, [isAuthenticated, token, activeTab, fetchGrowthStats]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoading(true);

    try {
      const res = await fetch(`/api/secret-admin/${secretPath}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        const data = await res.json();
        setToken(data.token);
        setIsAuthenticated(true);
        setPassword('');
        // 토큰을 sessionStorage에 저장하여 새로고침 후에도 유지
        sessionStorage.setItem(`admin_token_${secretPath}`, data.token);
      } else if (res.status === 404) {
        window.location.href = '/';
      } else {
        setAuthError('비밀번호가 올바르지 않습니다.');
      }
    } catch {
      setAuthError('인증 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    const MIN_DISPLAY = 0.000001;
    const displayValue = value > 0 && value < MIN_DISPLAY ? MIN_DISPLAY : value;
    return `$${displayValue.toFixed(6)}`;
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('ko-KR').format(value);
  };

  const prepareLineChartData = () => {
    if (!dailyTrends.length) return [];

    const allModels = new Set<string>();
    dailyTrends.forEach(day => {
      day.models.forEach(m => allModels.add(m.model));
    });

    return dailyTrends.map(day => {
      const dataPoint: Record<string, string | number> = { date: day.date.slice(5) };
      day.models.forEach(m => {
        dataPoint[m.model] = m.cost;
      });
      return dataPoint;
    });
  };

  const getUniqueModels = () => {
    const models = new Set<string>();
    dailyTrends.forEach(day => {
      day.models.forEach(m => models.add(m.model));
    });
    return Array.from(models);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4" data-testid="login-container">
        <Card className="w-full max-w-md bg-slate-800 border-slate-700">
          <CardHeader className="text-center">
            <Lock className="w-12 h-12 mx-auto text-cyan-400 mb-4" />
            <CardTitle className="text-white text-xl">mydelu.ai Admin</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="관리자 비밀번호"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-slate-700 border-slate-600 text-white pr-10"
                  data-testid="input-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  data-testid="button-toggle-password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {authError && (
                <p className="text-red-400 text-sm" data-testid="text-auth-error">{authError}</p>
              )}
              <Button
                type="submit"
                className="w-full bg-cyan-600 hover:bg-cyan-700"
                disabled={isLoading || !password}
                data-testid="button-login"
              >
                {isLoading ? '인증 중...' : '로그인'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}초`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}분`;
    return `${Math.round(seconds / 3600)}시간`;
  };

  const prepareReferrerChartData = () => {
    if (!growthStats) return [];
    return [
      { name: '공유링크 유입', value: growthStats.referrerAnalysis.sharePageUsers, fill: GROWTH_COLORS[0] },
      { name: '직접 유입', value: growthStats.referrerAnalysis.directUsers, fill: GROWTH_COLORS[1] },
    ];
  };

  const prepareCreatorPieData = () => {
    if (!growthStats) return [];
    const nonCreators = growthStats.creatorMetrics.totalVisitors - growthStats.creatorMetrics.totalCreators;
    return [
      { name: 'Creator', value: growthStats.creatorMetrics.totalCreators, fill: GROWTH_COLORS[2] },
      { name: '일반 방문자', value: nonCreators > 0 ? nonCreators : 0, fill: GROWTH_COLORS[3] },
    ];
  };

  return (
    <div className="min-h-screen bg-slate-900 p-4 md:p-6" data-testid="dashboard-container">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">mydelu.ai Analytics</h1>
            <p className="text-slate-400 text-sm">실시간 비용 및 사용량 분석</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={selectedCountry} onValueChange={setSelectedCountry}>
              <SelectTrigger className="w-40 bg-slate-800 border-slate-700 text-white" data-testid="select-country">
                <SelectValue placeholder="국가 선택" />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="all" className="text-white">모든 국가</SelectItem>
                {countries.map(c => (
                  <SelectItem key={c.code} value={c.code} className="text-white">
                    {c.name} ({c.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-[280px] justify-start text-left font-normal bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                  data-testid="button-date-range"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(dateRange.from, 'yyyy.MM.dd', { locale: ko })} - {format(dateRange.to, 'yyyy.MM.dd', { locale: ko })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 bg-slate-800 border-slate-700" align="end">
                <div className="p-3 border-b border-slate-700 flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-300 hover:bg-slate-700"
                    onClick={() => setDateRange({ from: subDays(new Date(), 7), to: new Date() })}
                    data-testid="button-quick-7days"
                  >
                    7일
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-300 hover:bg-slate-700"
                    onClick={() => setDateRange({ from: subDays(new Date(), 14), to: new Date() })}
                    data-testid="button-quick-14days"
                  >
                    14일
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-300 hover:bg-slate-700"
                    onClick={() => setDateRange({ from: subDays(new Date(), 30), to: new Date() })}
                    data-testid="button-quick-30days"
                  >
                    30일
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-300 hover:bg-slate-700"
                    onClick={() => setDateRange({ from: subDays(new Date(), 90), to: new Date() })}
                    data-testid="button-quick-90days"
                  >
                    90일
                  </Button>
                </div>
                <Calendar
                  mode="range"
                  selected={{ from: dateRange.from, to: dateRange.to }}
                  onSelect={(range) => {
                    if (range?.from && range?.to) {
                      setDateRange({ from: range.from, to: range.to });
                    } else if (range?.from) {
                      setDateRange({ from: range.from, to: range.from });
                    }
                  }}
                  numberOfMonths={2}
                  className="rounded-md bg-slate-800 text-white"
                  locale={ko}
                />
              </PopoverContent>
            </Popover>
            <div className="flex items-center gap-2 mr-4">
              <Checkbox 
                id="excludeAdminIp"
                checked={excludeAdminIp}
                onCheckedChange={(checked) => setExcludeAdminIp(!!checked)}
                className="border-slate-600"
              />
              <label htmlFor="excludeAdminIp" className="text-sm text-slate-400 cursor-pointer flex items-center gap-1">
                <UserX className="w-3 h-3" />
                관리자 제외
              </label>
            </div>
            <Button
              onClick={activeTab === 'growth' ? fetchGrowthStats : fetchData}
              variant="outline"
              className="border-cyan-600 bg-cyan-600/10 text-cyan-400 hover:bg-cyan-600/20 hover:text-cyan-300 font-medium"
              disabled={isLoading}
              data-testid="button-refresh"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              새로고침
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-slate-900 border border-slate-700 mb-4 p-1">
            <TabsTrigger 
              value="analytics" 
              className="data-[state=active]:bg-cyan-600 data-[state=active]:text-white data-[state=inactive]:text-slate-400 data-[state=inactive]:hover:text-white transition-all" 
              data-testid="tab-analytics"
            >
              <BarChart3 className="w-4 h-4 mr-2" />
              Analytics
            </TabsTrigger>
            <TabsTrigger 
              value="growth" 
              className="data-[state=active]:bg-cyan-600 data-[state=active]:text-white data-[state=inactive]:text-slate-400 data-[state=inactive]:hover:text-white transition-all" 
              data-testid="tab-growth"
            >
              <TrendingUp className="w-4 h-4 mr-2" />
              Growth
            </TabsTrigger>
          </TabsList>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
          <Card className="bg-slate-800 border-slate-700" data-testid="card-period-visitors">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 text-xs">기간 내 방문자</p>
                  <p className="text-2xl font-bold text-white">{formatNumber(dashboard?.periodVisitors || 0)}</p>
                </div>
                <Users className="w-8 h-8 text-cyan-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="bg-slate-800 border-slate-700" data-testid="card-period-cost">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 text-xs">기간 내 비용</p>
                  <p className="text-2xl font-bold text-white">{formatCurrency(dashboard?.periodCost || 0)}</p>
                </div>
                <DollarSign className="w-8 h-8 text-yellow-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-slate-800 border-slate-700" data-testid="card-country-pie">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <Globe className="w-5 h-5 text-cyan-400" />
                국가/도시별 방문 비중
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dashboard?.byCountry?.length ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dashboard.byCountry.slice(0, 8)}
                        dataKey="visitors"
                        nameKey="country"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ country, percentage }) => `${country} (${percentage}%)`}
                      >
                        {dashboard.byCountry.slice(0, 8).map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                        labelStyle={{ color: '#fff' }}
                        formatter={(value: number, name: string) => [`${formatNumber(value)}명`, name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-slate-500">
                  데이터가 없습니다
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700" data-testid="card-line-chart">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-400" />
                일간 모델별 비용 추이
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dailyTrends.length ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={prepareLineChartData()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `$${Number(v).toFixed(4)}`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                        labelStyle={{ color: '#fff' }}
                        formatter={(value: number) => [formatCurrency(value), '']}
                      />
                      <Legend />
                      {getUniqueModels().map((model, index) => (
                        <Line
                          key={model}
                          type="monotone"
                          dataKey={model}
                          stroke={COLORS[index % COLORS.length]}
                          strokeWidth={2}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-slate-500">
                  데이터가 없습니다
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-slate-800 border-slate-700" data-testid="card-device-stats">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <Monitor className="w-5 h-5 text-purple-400" />
                디바이스
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {deviceStats?.devices?.map((d, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {d.type === 'mobile' ? (
                        <Smartphone className="w-4 h-4 text-slate-400" />
                      ) : (
                        <Laptop className="w-4 h-4 text-slate-400" />
                      )}
                      <span className="text-slate-300">{d.type}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-purple-500"
                          style={{ width: `${d.percentage}%` }}
                        />
                      </div>
                      <span className="text-slate-400 text-sm w-12 text-right">{d.percentage}%</span>
                    </div>
                  </div>
                )) || <p className="text-slate-500 text-center">데이터 없음</p>}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700" data-testid="card-browser-stats">
            <CardHeader>
              <CardTitle className="text-white text-lg">브라우저</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {deviceStats?.browsers?.slice(0, 5).map((b, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-slate-300 truncate max-w-[120px]">{b.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-cyan-500"
                          style={{ width: `${b.percentage}%` }}
                        />
                      </div>
                      <span className="text-slate-400 text-sm w-12 text-right">{b.percentage}%</span>
                    </div>
                  </div>
                )) || <p className="text-slate-500 text-center">데이터 없음</p>}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700" data-testid="card-os-stats">
            <CardHeader>
              <CardTitle className="text-white text-lg">운영체제</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {deviceStats?.os?.slice(0, 5).map((o, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-slate-300 truncate max-w-[120px]">{o.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500"
                          style={{ width: `${o.percentage}%` }}
                        />
                      </div>
                      <span className="text-slate-400 text-sm w-12 text-right">{o.percentage}%</span>
                    </div>
                  </div>
                )) || <p className="text-slate-500 text-center">데이터 없음</p>}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-slate-800 border-slate-700" data-testid="card-feature-table">
          <CardHeader>
            <CardTitle className="text-white text-lg">SUMMON 기능별 API 사용량</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-3 px-4 text-slate-400 font-medium">기능</th>
                    <th className="py-3 px-4 text-slate-400 font-medium">모델</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">호출 수</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">토큰</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">비용</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard?.byFeature?.length ? dashboard.byFeature.map((f, i) => (
                    <tr key={i} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="py-3 px-4 text-white font-medium">{f.feature}</td>
                      <td className="py-3 px-4 text-purple-400">{f.model}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(f.calls)}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(f.tokens)}</td>
                      <td className="py-3 px-4 text-cyan-400 text-right font-mono">{formatCurrency(f.cost)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        데이터가 없습니다
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700" data-testid="card-model-table">
          <CardHeader>
            <CardTitle className="text-white text-lg">모델별 상세 통계</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-3 px-4 text-slate-400 font-medium">모델</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">호출 수</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">토큰</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">비용</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard?.byModel?.map((m, i) => (
                    <tr key={i} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="py-3 px-4 text-white font-medium">{m.model}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(m.calls)}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(m.tokens)}</td>
                      <td className="py-3 px-4 text-cyan-400 text-right font-mono">{formatCurrency(m.cost)}</td>
                    </tr>
                  )) || (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500">
                        데이터가 없습니다
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700" data-testid="card-daily-breakdown">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
                일별 상세 통계
              </CardTitle>
              <div className="flex items-center gap-2 text-sm">
                <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeLegacy}
                    onChange={(e) => setExcludeLegacy(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-700"
                    data-testid="checkbox-exclude-legacy"
                  />
                  과거 데이터 제외
                </label>
                {deviceStats?.legacyCount !== undefined && (
                  <span className="text-slate-500 text-xs">
                    (Legacy: {formatNumber(deviceStats.legacyCount)} / V401+: {formatNumber(deviceStats.v401Count || 0)})
                  </span>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-3 px-4 text-slate-400 font-medium">날짜</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">방문자 수</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">총 비용</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">인당 평균</th>
                    <th className="py-3 px-4 text-slate-400 font-medium text-right">요청 수</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyBreakdown.length > 0 ? dailyBreakdown.map((d, i) => (
                    <tr key={i} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="py-3 px-4 text-white font-medium">{d.date}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(d.visitors)}</td>
                      <td className="py-3 px-4 text-cyan-400 text-right font-mono">{formatCurrency(d.totalCost)}</td>
                      <td className="py-3 px-4 text-yellow-400 text-right font-mono">{formatCurrency(d.costPerUser)}</td>
                      <td className="py-3 px-4 text-slate-300 text-right">{formatNumber(d.requests)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {excludeLegacy ? 'V401+ 데이터가 아직 없습니다. 새로운 접속이 발생하면 표시됩니다.' : '데이터가 없습니다'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
          </TabsContent>

          <TabsContent value="growth" className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <Card className="bg-slate-800 border-slate-700" data-testid="card-dau">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">DAU (일간)</p>
                      <p className="text-xl font-bold text-white">{formatNumber(growthStats?.activeUsers.dau || 0)}</p>
                    </div>
                    <Users className="w-6 h-6 text-emerald-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-wau">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">WAU (주간)</p>
                      <p className="text-xl font-bold text-white">{formatNumber(growthStats?.activeUsers.wau || 0)}</p>
                    </div>
                    <Users className="w-6 h-6 text-blue-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-mau">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">MAU (월간)</p>
                      <p className="text-xl font-bold text-white">{formatNumber(growthStats?.activeUsers.mau || 0)}</p>
                    </div>
                    <Users className="w-6 h-6 text-purple-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-stickiness">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">Stickiness</p>
                      <p className="text-xl font-bold text-white">{growthStats?.activeUsers.stickinessPercent || '0%'}</p>
                    </div>
                    <TrendingUp className="w-6 h-6 text-amber-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-avg-duration">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">평균 체류시간</p>
                      <p className="text-xl font-bold text-white">{growthStats?.sessionMetrics.avgDurationFormatted || '0초'}</p>
                    </div>
                    <Clock className="w-6 h-6 text-cyan-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-bounce-rate">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">이탈률</p>
                      <p className="text-xl font-bold text-white">{growthStats?.sessionMetrics.bounceRatePercent || '0%'}</p>
                    </div>
                    <LogOut className="w-6 h-6 text-red-400" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="bg-slate-800 border-slate-700" data-testid="card-stickiness-trend">
              <CardHeader>
                <CardTitle className="text-white text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-amber-400" />
                  Stickiness 추이 (DAU/MAU %)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {growthStats?.dailyActiveUsersTrend.length ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={growthStats.dailyActiveUsersTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                        <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickFormatter={(v) => v.slice(5)} />
                        <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `${v}%`} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                          labelStyle={{ color: '#fff' }}
                          formatter={(value: number, name: string) => [
                            name === 'stickiness' ? `${value}%` : formatNumber(value),
                            name === 'stickiness' ? 'Stickiness' : name === 'dau' ? 'DAU' : name === 'wau' ? 'WAU' : 'MAU'
                          ]}
                        />
                        <Legend formatter={(value) => value === 'stickiness' ? 'Stickiness (%)' : value.toUpperCase()} />
                        <Line type="monotone" dataKey="stickiness" stroke="#f59e0b" strokeWidth={2} dot={{ r: 2 }} />
                        <Line type="monotone" dataKey="dau" stroke="#10b981" strokeWidth={1} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-500">
                    데이터가 없습니다
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-slate-800 border-slate-700" data-testid="card-creator-pie">
                <CardHeader>
                  <CardTitle className="text-white text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-400" />
                    Creator 전환율
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {growthStats ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={prepareCreatorPieData()}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            label={({ name, percent }) => `${name} (${(percent * 100).toFixed(1)}%)`}
                          >
                            {prepareCreatorPieData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                            formatter={(value: number) => [`${formatNumber(value)}명`, '']}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="text-center mt-2">
                        <span className="text-slate-400 text-sm">전환율: </span>
                        <span className="text-blue-400 font-bold">{growthStats.creatorMetrics.conversionRatePercent}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-slate-500">
                      데이터가 없습니다
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700" data-testid="card-referrer-bar">
                <CardHeader>
                  <CardTitle className="text-white text-lg flex items-center gap-2">
                    <Share2 className="w-5 h-5 text-emerald-400" />
                    유입 경로 분석
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {growthStats ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={prepareReferrerChartData()} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                          <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                          <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={12} width={100} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                            formatter={(value: number) => [`${formatNumber(value)}명`, '']}
                          />
                          <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]}>
                            {prepareReferrerChartData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                      <div className="flex justify-between mt-2 text-sm">
                        <span className="text-slate-400">공유링크 재방문율: <span className="text-emerald-400">{growthStats.referrerAnalysis.sharePageRetentionPercent}</span></span>
                        <span className="text-slate-400">직접유입 재방문율: <span className="text-amber-400">{growthStats.referrerAnalysis.directRetentionPercent}</span></span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-slate-500">
                      데이터가 없습니다
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-slate-800 border-slate-700" data-testid="card-new-users">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">신규 방문자</p>
                      <p className="text-2xl font-bold text-white">{formatNumber(growthStats?.userSegmentation.newUsers || 0)}</p>
                      <p className="text-emerald-400 text-xs">{growthStats?.userSegmentation.newUserPercent || '0%'}</p>
                    </div>
                    <MousePointerClick className="w-8 h-8 text-emerald-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-returning-users">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">재방문자</p>
                      <p className="text-2xl font-bold text-white">{formatNumber(growthStats?.userSegmentation.returningUsers || 0)}</p>
                      <p className="text-blue-400 text-xs">{growthStats?.userSegmentation.returningUserPercent || '0%'}</p>
                    </div>
                    <Users className="w-8 h-8 text-blue-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-avg-content-per-user">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">인당 평균 콘텐츠</p>
                      <p className="text-2xl font-bold text-white">{growthStats?.creatorMetrics.avgContentPerUser?.toFixed(2) || '0'}</p>
                    </div>
                    <Sparkles className="w-8 h-8 text-purple-400" />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-slate-800 border-slate-700" data-testid="card-avg-content-per-creator">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-xs">Creator당 평균 콘텐츠</p>
                      <p className="text-2xl font-bold text-white">{growthStats?.creatorMetrics.avgContentPerCreator?.toFixed(2) || '0'}</p>
                    </div>
                    <TrendingUp className="w-8 h-8 text-cyan-400" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="bg-slate-800 border-slate-700" data-testid="card-daily-production">
              <CardHeader>
                <CardTitle className="text-white text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                  일별 콘텐츠 생산량
                </CardTitle>
              </CardHeader>
              <CardContent>
                {growthStats?.creatorMetrics.dailyCreatorStats.length ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={growthStats.creatorMetrics.dailyCreatorStats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                        <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickFormatter={(v) => v.slice(5)} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                          labelStyle={{ color: '#fff' }}
                          formatter={(value: number, name: string) => [
                            formatNumber(value),
                            name === 'contentCount' ? '콘텐츠 수' : name === 'creators' ? 'Creator 수' : '평균'
                          ]}
                        />
                        <Legend formatter={(value) => value === 'contentCount' ? '콘텐츠 수' : value === 'creators' ? 'Creator 수' : value} />
                        <Line type="monotone" dataKey="contentCount" stroke="#10b981" strokeWidth={2} name="contentCount" />
                        <Line type="monotone" dataKey="creators" stroke="#3b82f6" strokeWidth={2} name="creators" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-500">
                    데이터가 없습니다
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
