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

export default function SummonAnalyticsDashboard() {
  const [, setLocation] = useLocation();
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("90d");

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

          {/* Country Distribution */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-country-distribution">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Globe className="w-5 h-5" />
                국가별 방문자
              </CardTitle>
              <CardDescription className="text-slate-400">접속 국가 분포</CardDescription>
            </CardHeader>
            <CardContent>
              {countryLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <div className="flex">
                  <ResponsiveContainer width="50%" height={300}>
                    <PieChart>
                      <Pie
                        data={countryDistribution || []}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="visitors"
                        nameKey="country"
                        label={({ country, percentage }) => `${country} ${percentage.toFixed(1)}%`}
                        labelLine={false}
                      >
                        {(countryDistribution || []).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: "8px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="w-1/2 flex flex-col justify-center space-y-2">
                    {(countryDistribution || []).slice(0, 6).map((country, index) => (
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
          {/* City Distribution */}
          <Card className="bg-slate-800/50 border-slate-700" data-testid="chart-cities">
            <CardHeader>
              <CardTitle className="text-lg">도시별 방문자 TOP 10</CardTitle>
              <CardDescription className="text-slate-400">세부 지역 분포</CardDescription>
            </CardHeader>
            <CardContent>
              {cityLoading ? (
                <Skeleton className="h-[300px] w-full bg-slate-700" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={(cityDistribution || []).slice(0, 10)}>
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
      </div>
    </div>
  );
}
