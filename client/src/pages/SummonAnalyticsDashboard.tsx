import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  FunnelChart,
  Funnel,
  LabelList,
} from "recharts";
import {
  ArrowLeft,
  Users,
  Globe,
  MousePointer,
  Clock,
  RefreshCw,
  TrendingUp,
  Activity,
  Search,
  MessageSquare,
  BarChart3,
  Calendar,
  DollarSign,
  Cpu,
  Zap,
  Hand,
  Filter,
  Beaker,
  Bot,
  UserCheck,
  MapPin,
  Shield,
  Server,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16"];

interface AnalyticsSummary {
  totalVisitors: number;
  totalSessions: number;
  totalInteractions: number;
  avgSessionDuration: number;
  returningVisitorRate: number;
  todayVisitors: number;
  weeklyGrowth: number;
}

interface DailyVisitors {
  date: string;
  visitors: number;
  sessions: number;
  interactions: number;
}

interface CountryDistribution {
  country: string;
  countryCode: string;
  visitors: number;
  percentage: number;
}

interface CityDistribution {
  city: string;
  country: string;
  visitors: number;
}

interface InteractionStats {
  eventType: string;
  count: number;
  label: string;
}

interface TopicStats {
  topic: string;
  count: number;
}

interface CostData {
  daily: Array<{
    date: string;
    totalCost: number;
    totalTokens: number;
    apiCalls: number;
  }>;
  summary: {
    totalCost: number;
    totalTokens: number;
    totalCalls: number;
    avgDailyCost: number;
  };
  byModel: Record<string, { cost: number; tokens: number; calls: number }>;
  byFeature: Record<string, { cost: number; tokens: number; calls: number }>;
}

interface RetentionData {
  cohort: string;
  day1: number;
  day7: number;
  day14: number;
  day30: number;
}

// Analytics v2 Types
type TrafficQuality = "engaged_human" | "human" | "all_traffic" | "bot_suspicious";

interface V2DashboardMetrics {
  visitors: number;
  sessions: number;
  avgSessionDurationSec: number;
  pageViews: number;
  interactions: number;
  cardClicks: number;
  searchSubmits: number;
  betClicks: number;
  handShown: number;
  handClicks: number;
  suggestedSubmit: number;
  bounceSessions: number;
  bounceRate: number;
  returningVisitors: number;
  returnRate: number;
  handClickRate: number;
  suggestedSubmitRate: number;
  geoMismatchRate?: number;
}

interface GeoStats {
  sourceDistribution: { cf: number; ip_lookup: number; self_reported: number; none: number };
  confidenceDistribution: { high: number; medium: number; low: number };
  datacenterCount: number;
  datacenterRate: number;
  totalWithGeo: number;
  geoRate: number;
}

interface V2DashboardResponse {
  summary: V2DashboardMetrics;
  timeseries: Array<{ date: string; metrics: Partial<V2DashboardMetrics> }>;
  breakdown: {
    countries?: Array<{ country: string; metrics: Partial<V2DashboardMetrics> }>;
    cities?: Array<{ city: string; metrics: Partial<V2DashboardMetrics> }>;
    tabs?: Array<{ tab: string; metrics: Partial<V2DashboardMetrics> }>;
  };
  geoStats?: GeoStats;
}

export default function SummonAnalyticsDashboard() {
  const [, setLocation] = useLocation();
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("7d");
  const [dashboardTab, setDashboardTab] = useState<"legacy" | "beta">("legacy");
  const [trafficQuality, setTrafficQuality] = useState<TrafficQuality>("engaged_human");

  const { data: summary, isLoading: summaryLoading } = useQuery<AnalyticsSummary>({
    queryKey: ["/api/summon/analytics/summary", dateRange],
  });

  const { data: dailyVisitors, isLoading: dailyLoading } = useQuery<DailyVisitors[]>({
    queryKey: ["/api/summon/analytics/daily", dateRange],
  });

  const { data: countryDistribution, isLoading: countryLoading } = useQuery<CountryDistribution[]>({
    queryKey: ["/api/summon/analytics/countries", dateRange],
  });

  const { data: cityDistribution, isLoading: cityLoading } = useQuery<CityDistribution[]>({
    queryKey: ["/api/summon/analytics/cities", dateRange],
  });

  const { data: interactions, isLoading: interactionsLoading } = useQuery<InteractionStats[]>({
    queryKey: ["/api/summon/analytics/interactions", dateRange],
  });

  const { data: topTopics, isLoading: topicsLoading } = useQuery<TopicStats[]>({
    queryKey: ["/api/summon/analytics/topics", dateRange],
  });

  const { data: costData, isLoading: costLoading } = useQuery<CostData>({
    queryKey: [`/api/summon/analytics/costs?dateRange=${dateRange}`],
  });

  // Analytics v2 Query
  const v2DateRange = useMemo(() => {
    const now = new Date();
    const to = now.toISOString();
    let from: Date;
    switch (dateRange) {
      case "7d": from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); break;
      case "30d": from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
      case "90d": from = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); break;
      default: from = new Date("2024-01-01");
    }
    return { from: from.toISOString(), to };
  }, [dateRange]);

  const { data: v2Data, isLoading: v2Loading } = useQuery<V2DashboardResponse>({
    queryKey: ["/api/v2/analytics/dashboard", trafficQuality, v2DateRange.from, v2DateRange.to],
    queryFn: async () => {
      const params = new URLSearchParams({
        trafficQuality,
        from: v2DateRange.from,
        to: v2DateRange.to,
        geoMode: "selected",
      });
      const res = await fetch(`/api/v2/analytics/dashboard?${params}`);
      if (!res.ok) throw new Error("Failed to fetch v2 analytics");
      return res.json();
    },
  });

  // Transform v2 country/city data for legacy charts
  const v2CountryData = useMemo(() => {
    if (!v2Data?.breakdown?.countries) return [];
    const total = v2Data.breakdown.countries.reduce((sum, c) => sum + (c.metrics?.visitors || 0), 0);
    return v2Data.breakdown.countries.map(c => ({
      country: c.country || "Unknown",
      visitors: c.metrics?.visitors || 0,
      percentage: total > 0 ? ((c.metrics?.visitors || 0) / total) * 100 : 0,
    }));
  }, [v2Data]);

  const v2CityData = useMemo(() => {
    if (!v2Data?.breakdown?.cities) return [];
    return v2Data.breakdown.cities.map(c => ({
      city: c.city || "Unknown",
      visitors: c.metrics?.visitors || 0,
    }));
  }, [v2Data]);

  // Hand funnel data for visualization
  const handFunnelData = useMemo(() => {
    if (!v2Data?.summary) return [];
    return [
      { name: "손아이콘 표시", value: v2Data.summary.handShown, fill: "#3B82F6" },
      { name: "클릭", value: v2Data.summary.handClicks, fill: "#10B981" },
      { name: "질문 제출", value: v2Data.summary.suggestedSubmit, fill: "#F59E0B" },
    ];
  }, [v2Data]);

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}초`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}분`;
    return `${Math.round(seconds / 3600)}시간 ${Math.round((seconds % 3600) / 60)}분`;
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/")}
              className="text-white hover:bg-white/10"
              data-testid="button-back"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">SUMMON 분석 대시보드</h1>
              <p className="text-slate-400 text-sm">서비스 사용 현황 모니터링</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {dashboardTab === "beta" && (
              <Select value={trafficQuality} onValueChange={(v) => setTrafficQuality(v as TrafficQuality)}>
                <SelectTrigger className="w-[180px] bg-slate-800 border-slate-700" data-testid="select-traffic-quality">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="engaged_human">
                    <span className="flex items-center gap-2"><UserCheck className="w-4 h-4 text-green-400" /> 참여 사용자</span>
                  </SelectItem>
                  <SelectItem value="human">
                    <span className="flex items-center gap-2"><Users className="w-4 h-4 text-blue-400" /> 전체 사용자</span>
                  </SelectItem>
                  <SelectItem value="all_traffic">
                    <span className="flex items-center gap-2"><Globe className="w-4 h-4 text-yellow-400" /> 전체 트래픽</span>
                  </SelectItem>
                  <SelectItem value="bot_suspicious">
                    <span className="flex items-center gap-2"><Bot className="w-4 h-4 text-red-400" /> 봇/의심</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={dateRange} onValueChange={(v) => setDateRange(v as typeof dateRange)}>
              <SelectTrigger className="w-[140px] bg-slate-800 border-slate-700" data-testid="select-date-range">
                <Calendar className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">최근 7일</SelectItem>
                <SelectItem value="30d">최근 30일</SelectItem>
                <SelectItem value="90d">최근 90일</SelectItem>
                <SelectItem value="all">전체 기간</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Dashboard Tabs */}
        <Tabs value={dashboardTab} onValueChange={(v) => setDashboardTab(v as "legacy" | "beta")}>
          <TabsList className="bg-slate-800 border border-slate-700">
            <TabsTrigger value="legacy" className="data-[state=active]:bg-slate-700" data-testid="tab-legacy">
              <BarChart3 className="w-4 h-4 mr-2" />
              기존 대시보드
            </TabsTrigger>
            <TabsTrigger value="beta" className="data-[state=active]:bg-green-600" data-testid="tab-beta">
              <Beaker className="w-4 h-4 mr-2" />
              Beta (v2)
            </TabsTrigger>
          </TabsList>

          {/* Legacy Tab Content */}
          <TabsContent value="legacy" className="space-y-6 mt-6">

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-total-visitors">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <Users className="w-4 h-4" />
                총 방문자
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold">{formatNumber(summary?.totalVisitors || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-today-visitors">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <Activity className="w-4 h-4" />
                오늘 방문자
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold text-green-400">{formatNumber(summary?.todayVisitors || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-total-sessions">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                총 세션
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold">{formatNumber(summary?.totalSessions || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-total-interactions">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <MousePointer className="w-4 h-4" />
                총 인터랙션
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold">{formatNumber(summary?.totalInteractions || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-avg-duration">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                평균 체류시간
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold">{formatDuration(summary?.avgSessionDuration || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-returning-rate">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                재방문률
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className="text-2xl font-bold text-blue-400">{(summary?.returningVisitorRate || 0).toFixed(1)}%</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-weekly-growth">
            <CardHeader className="pb-2">
              <CardDescription className="text-slate-400 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                주간 성장률
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-8 w-20 bg-slate-700" />
              ) : (
                <div className={`text-2xl font-bold ${(summary?.weeklyGrowth || 0) >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {(summary?.weeklyGrowth || 0) >= 0 ? "+" : ""}{(summary?.weeklyGrowth || 0).toFixed(1)}%
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Daily Visitors Chart */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-daily-visitors">
            <CardHeader>
              <CardTitle className="text-lg">일별 방문자 추이</CardTitle>
              <CardDescription className="text-slate-400">방문자 수, 세션 수, 인터랙션 수</CardDescription>
            </CardHeader>
            <CardContent>
              {dailyLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={dailyVisitors || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} />
                    <YAxis stroke="#9CA3AF" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                      labelStyle={{ color: "#F9FAFB" }}
                    />
                    <Legend />
                    <Area type="monotone" dataKey="visitors" name="방문자" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} />
                    <Area type="monotone" dataKey="sessions" name="세션" stroke="#10B981" fill="#10B981" fillOpacity={0.3} />
                    <Area type="monotone" dataKey="interactions" name="인터랙션" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.3} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Country Distribution (v2 data) */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-country-distribution">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Globe className="w-5 h-5" />
                국가별 방문자
                <span className="text-xs bg-green-600 text-white px-1.5 py-0.5 rounded">v2</span>
              </CardTitle>
              <CardDescription className="text-slate-400">접속 국가 분포 (Analytics v2)</CardDescription>
            </CardHeader>
            <CardContent>
              {v2Loading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <div className="flex">
                  <ResponsiveContainer width="50%" height={300}>
                    <PieChart>
                      <Pie
                        data={v2CountryData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="visitors"
                        nameKey="country"
                        label={({ country, percentage }) => `${country} ${percentage.toFixed(1)}%`}
                        labelLine={false}
                      >
                        {v2CountryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="w-1/2 flex flex-col justify-center space-y-2">
                    {v2CountryData.slice(0, 6).map((country, index) => (
                      <div key={country.country} className="flex items-center gap-2" data-testid={`country-row-${index}`}>
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                        <span className="text-sm text-slate-300">{country.country}</span>
                        <span className="text-sm text-slate-500 ml-auto">{formatNumber(country.visitors)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Interaction Types */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-interactions">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MousePointer className="w-5 h-5" />
                인터랙션 유형별 분석
              </CardTitle>
              <CardDescription className="text-slate-400">카드 클릭, 검색, 추천 클릭 등</CardDescription>
            </CardHeader>
            <CardContent>
              {interactionsLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={interactions || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis type="number" stroke="#9CA3AF" fontSize={12} />
                    <YAxis dataKey="label" type="category" stroke="#9CA3AF" fontSize={12} width={120} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                    />
                    <Bar dataKey="count" name="횟수" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Top Topics */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-topics">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Search className="w-5 h-5" />
                인기 검색 주제 TOP 10
              </CardTitle>
              <CardDescription className="text-slate-400">가장 많이 검색된 주제</CardDescription>
            </CardHeader>
            <CardContent>
              {topicsLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto">
                  {(topTopics || []).slice(0, 10).map((topic, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-2 rounded-lg bg-slate-700/30"
                      data-testid={`topic-row-${index}`}
                    >
                      <span className="text-lg font-bold text-slate-500 w-6">#{index + 1}</span>
                      <span className="flex-1 text-sm text-slate-200 truncate">{topic.topic}</span>
                      <span className="text-sm font-medium text-blue-400">{formatNumber(topic.count)}</span>
                    </div>
                  ))}
                  {(!topTopics || topTopics.length === 0) && (
                    <div className="text-center text-slate-500 py-8">아직 검색 데이터가 없습니다</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 3 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* City Distribution (v2 data) */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-cities">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                도시별 방문자 TOP 10
                <span className="text-xs bg-green-600 text-white px-1.5 py-0.5 rounded">v2</span>
              </CardTitle>
              <CardDescription className="text-slate-400">세부 지역 분포 (Analytics v2)</CardDescription>
            </CardHeader>
            <CardContent>
              {v2Loading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={v2CityData.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="city" stroke="#E5E7EB" fontSize={10} angle={-45} textAnchor="end" height={80} tick={{ fill: '#E5E7EB' }} />
                    <YAxis stroke="#9CA3AF" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                    />
                    <Bar dataKey="visitors" name="방문자" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Visitor Retention Analysis */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="card-retention">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <RefreshCw className="w-5 h-5" />
                방문 지속성 분석
              </CardTitle>
              <CardDescription className="text-slate-400">재방문자 vs 신규 방문자</CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <div className="flex flex-col items-center justify-center h-[300px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: "재방문자", value: summary?.returningVisitorRate || 0 },
                          { name: "신규 방문자", value: 100 - (summary?.returningVisitorRate || 0) },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
                      >
                        <Cell fill="#3B82F6" />
                        <Cell fill="#10B981" />
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex gap-6 mt-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-blue-500" />
                      <span className="text-sm text-slate-300">재방문자</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-green-500" />
                      <span className="text-sm text-slate-300">신규 방문자</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* API Cost Analysis Section */}
        <div className="mt-8 pt-6 border-t border-slate-700">
          <h2 className="text-xl font-bold text-amber-400 mb-4 flex items-center gap-2">
            <DollarSign className="w-6 h-6" />
            API 비용 분석
          </h2>
          
          {/* Cost Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Card className="bg-amber-900/30 border-amber-500/30" data-testid="card-total-cost">
              <CardHeader className="pb-2">
                <CardDescription className="text-amber-300 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  총 API 비용
                </CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-8 w-20 bg-amber-700" />
                ) : (
                  <div className="text-2xl font-bold text-amber-400">
                    ${costData?.summary.totalCost.toFixed(4) || '0.0000'}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-amber-900/30 border-amber-500/30" data-testid="card-avg-daily-cost">
              <CardHeader className="pb-2">
                <CardDescription className="text-amber-300 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  일 평균 비용
                </CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-8 w-20 bg-amber-700" />
                ) : (
                  <div className="text-2xl font-bold text-amber-400">
                    ${costData?.summary.avgDailyCost.toFixed(4) || '0.0000'}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-amber-900/30 border-amber-500/30" data-testid="card-total-tokens">
              <CardHeader className="pb-2">
                <CardDescription className="text-amber-300 flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  총 토큰 사용
                </CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-8 w-20 bg-amber-700" />
                ) : (
                  <div className="text-2xl font-bold text-amber-400">
                    {formatNumber(costData?.summary.totalTokens || 0)}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-amber-900/30 border-amber-500/30" data-testid="card-api-calls">
              <CardHeader className="pb-2">
                <CardDescription className="text-amber-300 flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  API 호출 수
                </CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-8 w-20 bg-amber-700" />
                ) : (
                  <div className="text-2xl font-bold text-amber-400">
                    {formatNumber(costData?.summary.totalCalls || 0)}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Cost Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Cost Chart */}
            <Card className="bg-slate-800/50 border-amber-500/30" data-testid="chart-daily-cost">
              <CardHeader>
                <CardTitle className="text-lg text-amber-300">일별 API 비용 추이</CardTitle>
                <CardDescription className="text-slate-400">날짜별 비용 및 호출 수</CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-[300px] w-full bg-slate-700" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={(costData?.daily || []).slice().reverse()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="date" stroke="#9CA3AF" fontSize={10} angle={-45} textAnchor="end" height={60} />
                      <YAxis stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => `$${v.toFixed(3)}`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #F59E0B", borderRadius: "8px" }}
                        formatter={(value: number) => [`$${value.toFixed(4)}`, '비용']}
                        labelStyle={{ color: "#F9FAFB" }}
                      />
                      <Area type="monotone" dataKey="totalCost" name="비용" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.3} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Model Usage Breakdown */}
            <Card className="bg-slate-800/50 border-amber-500/30" data-testid="chart-model-usage">
              <CardHeader>
                <CardTitle className="text-lg text-amber-300">모델별 사용량</CardTitle>
                <CardDescription className="text-slate-400">AI 모델별 비용 분석</CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-[300px] w-full bg-slate-700" />
                ) : (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto">
                    {Object.entries(costData?.byModel || {})
                      .sort((a, b) => b[1].cost - a[1].cost)
                      .map(([model, stats], index) => (
                        <div
                          key={model}
                          className="flex items-center gap-3 p-3 rounded-lg bg-slate-700/30 border border-amber-500/20"
                          data-testid={`model-row-${index}`}
                        >
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs"
                            style={{ backgroundColor: COLORS[index % COLORS.length] + '40', color: COLORS[index % COLORS.length] }}>
                            <Cpu className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-slate-200 truncate">{model}</div>
                            <div className="text-xs text-slate-400">{formatNumber(stats.tokens)} tokens | {stats.calls} calls</div>
                          </div>
                          <div className="text-sm font-bold text-amber-400">${stats.cost.toFixed(4)}</div>
                        </div>
                      ))}
                    {(!costData?.byModel || Object.keys(costData.byModel).length === 0) && (
                      <div className="text-center text-slate-500 py-8">아직 API 사용 데이터가 없습니다</div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Feature Usage */}
          <div className="mt-6">
            <Card className="bg-slate-800/50 border-amber-500/30" data-testid="chart-feature-usage">
              <CardHeader>
                <CardTitle className="text-lg text-amber-300">기능별 API 사용량</CardTitle>
                <CardDescription className="text-slate-400">어떤 기능이 API를 많이 사용하는지</CardDescription>
              </CardHeader>
              <CardContent>
                {costLoading ? (
                  <Skeleton className="h-[200px] w-full bg-slate-700" />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.entries(costData?.byFeature || {})
                      .sort((a, b) => b[1].cost - a[1].cost)
                      .map(([feature, stats], index) => (
                        <div
                          key={feature}
                          className="p-3 rounded-lg bg-slate-700/30 border border-slate-600"
                          data-testid={`feature-row-${index}`}
                        >
                          <div className="text-sm font-medium text-slate-200 mb-1">{feature}</div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-400">{stats.calls} calls</span>
                            <span className="text-sm font-bold text-amber-400">${stats.cost.toFixed(4)}</span>
                          </div>
                          <div className="mt-2 h-1.5 bg-slate-600 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500"
                              style={{
                                width: `${Math.min(100, (stats.cost / (costData?.summary.totalCost || 1)) * 100)}%`
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    {(!costData?.byFeature || Object.keys(costData.byFeature).length === 0) && (
                      <div className="col-span-full text-center text-slate-500 py-8">아직 기능별 데이터가 없습니다</div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
          </TabsContent>

          {/* Beta Tab Content - Analytics v2 */}
          <TabsContent value="beta" className="space-y-6 mt-6">
            {/* v2 Info Banner */}
            <div className="p-4 rounded-lg bg-green-900/30 border border-green-500/50 flex items-center gap-3">
              <Beaker className="w-5 h-5 text-green-400" />
              <div>
                <p className="text-green-300 font-medium">Analytics v2 Beta</p>
                <p className="text-green-400/70 text-sm">정확한 세션 시간, 봇 분리, 손아이콘 퍼널 추적이 가능한 새로운 분석 시스템입니다.</p>
              </div>
            </div>

            {/* Geo v2 Stats - Source Distribution */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-slate-800/50 border-blue-500/30" data-testid="geo-stat-rate">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-400" />
                    Geo 수집률
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <>
                      <Skeleton className="h-8 w-16 bg-slate-700" />
                      <Skeleton className="h-3 w-24 bg-slate-700 mt-1" />
                    </>
                  ) : (
                    <>
                      <div className="text-2xl font-bold text-blue-400">{v2Data?.geoStats?.geoRate || 0}%</div>
                      <div className="text-xs text-slate-500">{v2Data?.geoStats?.totalWithGeo || 0} / {v2Data?.summary?.sessions || 0} 세션</div>
                    </>
                  )}
                </CardContent>
              </Card>
              
              <Card className="bg-slate-800/50 border-purple-500/30" data-testid="geo-stat-source">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-purple-400" />
                    Geo 소스 분포
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1">
                  {v2Loading ? (
                    <>
                      <Skeleton className="h-3 w-full bg-slate-700" />
                      <Skeleton className="h-3 w-full bg-slate-700" />
                      <Skeleton className="h-3 w-full bg-slate-700" />
                      <Skeleton className="h-3 w-full bg-slate-700" />
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-xs">
                        <span className="text-green-400">CF</span>
                        <span>{v2Data?.geoStats?.sourceDistribution?.cf || 0}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-blue-400">IP Lookup</span>
                        <span>{v2Data?.geoStats?.sourceDistribution?.ip_lookup || 0}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-yellow-400">Self-reported</span>
                        <span>{v2Data?.geoStats?.sourceDistribution?.self_reported || 0}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">None</span>
                        <span>{v2Data?.geoStats?.sourceDistribution?.none || 0}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
              
              <Card className="bg-slate-800/50 border-cyan-500/30" data-testid="geo-stat-confidence">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-cyan-400" />
                    신뢰도 분포
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1">
                  {v2Loading ? (
                    <>
                      <Skeleton className="h-3 w-full bg-slate-700" />
                      <Skeleton className="h-3 w-full bg-slate-700" />
                      <Skeleton className="h-3 w-full bg-slate-700" />
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-xs">
                        <span className="text-green-400">High</span>
                        <span>{v2Data?.geoStats?.confidenceDistribution?.high || 0}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-yellow-400">Medium</span>
                        <span>{v2Data?.geoStats?.confidenceDistribution?.medium || 0}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-red-400">Low</span>
                        <span>{v2Data?.geoStats?.confidenceDistribution?.low || 0}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
              
              <Card className="bg-slate-800/50 border-orange-500/30" data-testid="geo-stat-datacenter">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <Server className="w-4 h-4 text-orange-400" />
                    데이터센터 의심
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <>
                      <Skeleton className="h-8 w-16 bg-slate-700" />
                      <Skeleton className="h-3 w-20 bg-slate-700 mt-1" />
                    </>
                  ) : (
                    <>
                      <div className="text-2xl font-bold text-orange-400">{v2Data?.geoStats?.datacenterRate || 0}%</div>
                      <div className="text-xs text-slate-500">{v2Data?.geoStats?.datacenterCount || 0} 세션</div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* v2 Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-visitors">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <Users className="w-4 h-4 text-green-400" />
                    방문자
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold text-green-400">{formatNumber(v2Data?.summary.visitors || 0)}</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-sessions">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-green-400" />
                    세션
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold">{formatNumber(v2Data?.summary.sessions || 0)}</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-duration">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-green-400" />
                    평균 체류시간
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold text-emerald-400">{formatDuration(v2Data?.summary.avgSessionDurationSec || 0)}</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-bounce">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-400" />
                    이탈률
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold text-orange-400">{v2Data?.summary.bounceRate || 0}%</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-interactions">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <MousePointer className="w-4 h-4 text-green-400" />
                    인터랙션
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold">{formatNumber(v2Data?.summary.interactions || 0)}</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-card-return-rate">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-green-400" />
                    재방문률
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-8 w-20 bg-slate-700" />
                  ) : (
                    <div className="text-2xl font-bold text-cyan-400">{v2Data?.summary.returnRate || 0}%</div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Hand Funnel Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-hand-funnel">
                <CardHeader>
                  <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                    <Hand className="w-5 h-5" />
                    손아이콘 퍼널
                  </CardTitle>
                  <CardDescription className="text-slate-400">표시 → 클릭 → 제출 전환율</CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-[200px] w-full bg-slate-700" />
                  ) : (
                    <div className="space-y-4">
                      {handFunnelData.map((item, index) => (
                        <div key={item.name} className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-slate-300">{item.name}</span>
                            <span className="text-sm font-bold" style={{ color: item.fill }}>{formatNumber(item.value)}</span>
                          </div>
                          <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${handFunnelData[0]?.value > 0 ? (item.value / handFunnelData[0].value) * 100 : 0}%`,
                                backgroundColor: item.fill,
                              }}
                            />
                          </div>
                          {index > 0 && handFunnelData[index - 1]?.value > 0 && (
                            <div className="text-xs text-slate-500 text-right">
                              전환율: {((item.value / handFunnelData[index - 1].value) * 100).toFixed(1)}%
                            </div>
                          )}
                        </div>
                      ))}
                      {handFunnelData.every(d => d.value === 0) && (
                        <div className="text-center text-slate-500 py-8">아직 손아이콘 데이터가 없습니다</div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* v2 Conversion Rates */}
              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-conversion-rates">
                <CardHeader>
                  <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    전환율 지표
                  </CardTitle>
                  <CardDescription className="text-slate-400">주요 퍼널 전환율</CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-[200px] w-full bg-slate-700" />
                  ) : (
                    <div className="space-y-4">
                      <div className="p-4 rounded-lg bg-slate-700/30 border border-slate-600">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-slate-300">손아이콘 클릭률</span>
                          <span className="text-xl font-bold text-blue-400">{v2Data?.summary.handClickRate || 0}%</span>
                        </div>
                        <p className="text-xs text-slate-500">손아이콘 표시 → 클릭</p>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-700/30 border border-slate-600">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-slate-300">제안 질문 제출률</span>
                          <span className="text-xl font-bold text-green-400">{v2Data?.summary.suggestedSubmitRate || 0}%</span>
                        </div>
                        <p className="text-xs text-slate-500">클릭 → 질문 제출</p>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-700/30 border border-slate-600">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-slate-300">전체 전환율</span>
                          <span className="text-xl font-bold text-purple-400">
                            {v2Data?.summary.handShown && v2Data.summary.handShown > 0
                              ? ((v2Data.summary.suggestedSubmit / v2Data.summary.handShown) * 100).toFixed(1)
                              : 0}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">표시 → 제출 (전체)</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* v2 Interaction Breakdown */}
            <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-interactions-breakdown">
              <CardHeader>
                <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  상호작용 분석
                </CardTitle>
                <CardDescription className="text-slate-400">사용자 행동 유형별 분석</CardDescription>
              </CardHeader>
              <CardContent>
                {v2Loading ? (
                  <Skeleton className="h-[150px] w-full bg-slate-700" />
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="p-4 rounded-lg bg-slate-700/30 text-center border border-slate-600">
                      <div className="text-2xl font-bold text-blue-400">{formatNumber(v2Data?.summary.pageViews || 0)}</div>
                      <div className="text-xs text-slate-400 mt-1">페이지뷰</div>
                    </div>
                    <div className="p-4 rounded-lg bg-slate-700/30 text-center border border-slate-600">
                      <div className="text-2xl font-bold text-purple-400">{formatNumber(v2Data?.summary.cardClicks || 0)}</div>
                      <div className="text-xs text-slate-400 mt-1">카드 클릭</div>
                    </div>
                    <div className="p-4 rounded-lg bg-slate-700/30 text-center border border-slate-600">
                      <div className="text-2xl font-bold text-cyan-400">{formatNumber(v2Data?.summary.searchSubmits || 0)}</div>
                      <div className="text-xs text-slate-400 mt-1">검색 제출</div>
                    </div>
                    <div className="p-4 rounded-lg bg-slate-700/30 text-center border border-slate-600">
                      <div className="text-2xl font-bold text-yellow-400">{formatNumber(v2Data?.summary.betClicks || 0)}</div>
                      <div className="text-xs text-slate-400 mt-1">베팅 클릭</div>
                    </div>
                    <div className="p-4 rounded-lg bg-slate-700/30 text-center border border-slate-600">
                      <div className="text-2xl font-bold text-red-400">{formatNumber(v2Data?.summary.bounceSessions || 0)}</div>
                      <div className="text-xs text-slate-400 mt-1">이탈 세션</div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* v2 Timeseries Chart */}
            <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-timeseries">
              <CardHeader>
                <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  일별 추이
                </CardTitle>
                <CardDescription className="text-slate-400">방문자 및 세션 트렌드</CardDescription>
              </CardHeader>
              <CardContent>
                {v2Loading ? (
                  <Skeleton className="h-[250px] w-full bg-slate-700" />
                ) : v2Data?.timeseries && v2Data.timeseries.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <AreaChart data={v2Data.timeseries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis
                        dataKey="date"
                        stroke="#9CA3AF"
                        fontSize={12}
                        tickFormatter={(d) => new Date(d).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}
                      />
                      <YAxis stroke="#9CA3AF" fontSize={12} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                        labelStyle={{ color: "#F9FAFB" }}
                        formatter={(value: number, name: string) => [formatNumber(value), name === "metrics.visitors" ? "방문자" : name === "metrics.sessions" ? "세션" : name]}
                      />
                      <Area type="monotone" dataKey="metrics.visitors" name="방문자" stroke="#10B981" fill="#10B981" fillOpacity={0.3} />
                      <Area type="monotone" dataKey="metrics.sessions" name="세션" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-slate-500">아직 타임시리즈 데이터가 없습니다</div>
                )}
              </CardContent>
            </Card>

            {/* v2 Country/City Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-countries">
                <CardHeader>
                  <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                    <Globe className="w-5 h-5" />
                    국가별 방문자
                  </CardTitle>
                  <CardDescription className="text-slate-400">상위 국가 분포</CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-[200px] w-full bg-slate-700" />
                  ) : v2Data?.breakdown?.countries && v2Data.breakdown.countries.length > 0 ? (
                    <div className="space-y-3 max-h-[250px] overflow-y-auto">
                      {v2Data.breakdown.countries.slice(0, 10).map((item, index) => (
                        <div key={item.country} className="flex items-center gap-3">
                          <div className="w-6 text-center text-slate-500 text-sm">{index + 1}</div>
                          <div className="flex-1">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-sm text-slate-300">{item.country || "Unknown"}</span>
                              <span className="text-sm font-medium text-green-400">{formatNumber(item.metrics?.visitors || 0)}</span>
                            </div>
                            <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-green-500 rounded-full"
                                style={{
                                  width: `${v2Data?.breakdown?.countries?.[0]?.metrics?.visitors
                                    ? ((item.metrics?.visitors || 0) / (v2Data.breakdown.countries[0]?.metrics?.visitors || 1)) * 100
                                    : 0}%`
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-slate-500">아직 국가별 데이터가 없습니다</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-green-500/30" data-testid="v2-cities">
                <CardHeader>
                  <CardTitle className="text-lg text-green-300 flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    도시별 방문자
                  </CardTitle>
                  <CardDescription className="text-slate-400">상위 도시 분포</CardDescription>
                </CardHeader>
                <CardContent>
                  {v2Loading ? (
                    <Skeleton className="h-[200px] w-full bg-slate-700" />
                  ) : v2Data?.breakdown?.cities && v2Data.breakdown.cities.length > 0 ? (
                    <div className="space-y-3 max-h-[250px] overflow-y-auto">
                      {v2Data.breakdown.cities.slice(0, 10).map((item, index) => (
                        <div key={item.city} className="flex items-center gap-3">
                          <div className="w-6 text-center text-slate-500 text-sm">{index + 1}</div>
                          <div className="flex-1">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-sm text-slate-300">{item.city || "Unknown"}</span>
                              <span className="text-sm font-medium text-cyan-400">{formatNumber(item.metrics?.visitors || 0)}</span>
                            </div>
                            <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-cyan-500 rounded-full"
                                style={{
                                  width: `${v2Data?.breakdown?.cities?.[0]?.metrics?.visitors
                                    ? ((item.metrics?.visitors || 0) / (v2Data.breakdown.cities[0]?.metrics?.visitors || 1)) * 100
                                    : 0}%`
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-slate-500">아직 도시별 데이터가 없습니다</div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
