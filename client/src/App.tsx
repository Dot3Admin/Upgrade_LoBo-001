import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useIsTablet } from "@/hooks/use-tablet";
import { useSSE } from "@/hooks/useSSE";
import { useGeoInit } from "@/hooks/useGeoInit";
import { useEffect, lazy, Suspense, useMemo } from "react";
import AuthPage from "@/pages/auth-page";
import Home from "@/pages/Home";
import Chat from "@/pages/Chat";
import Management from "@/pages/Management";
import CreateGroupChat from "@/pages/CreateGroupChat";
import GroupChat from "@/pages/GroupChat";
import ChatSettings from "@/pages/ChatSettings";
import TabletLayout from "@/components/TabletLayout";
import NotFound from "@/pages/not-found";
import EmbedChat from "@/pages/EmbedChat";
import CallNAskEmbed from "@/pages/CallNAskEmbed";
import CallNAskFork from "@/pages/CallNAskFork";
import ProfilePage from "@/pages/ProfilePage";
import CardHome from "@/pages/CardHome";
import { TokenGaugeBar } from "@/components/TokenGaugeBar";

const MasterAdmin = lazy(() => import("@/pages/MasterAdmin"));
const CardLayoutEditor = lazy(() => import("@/pages/CardLayoutEditor"));
const VerdictConflicts = lazy(() => import("@/pages/VerdictConflicts"));
const BoardList = lazy(() => import("@/pages/BoardList"));
const BoardDetail = lazy(() => import("@/pages/BoardDetail"));
const BoardPostDetail = lazy(() => import("@/pages/BoardPostDetail"));
const BoardPostForm = lazy(() => import("@/pages/BoardPostForm"));
const BoardForm = lazy(() => import("@/pages/BoardForm"));
const AgentManagement = lazy(() => import("@/pages/AgentManagement"));
const UserManagement = lazy(() => import("@/pages/UserManagement"));
const PersonalizationSettings = lazy(
  () => import("@/pages/PersonalizationSettings"),
);
const ConversationAnalytics = lazy(
  () => import("@/pages/ConversationAnalytics"),
);
const StyleDemo = lazy(() => import("@/components/StyleDemo"));
const SummonAnalyticsDashboard = lazy(
  () => import("@/pages/SummonAnalyticsDashboard"),
);
const StockDebate = lazy(() => import("@/pages/StockDebate"));
const BettingDashboard = lazy(() => import("@/pages/BettingDashboard"));
const PixelAdmin = lazy(() => import("@/pages/PixelAdmin"));
const NewsAdminPage = lazy(() => import("@/pages/NewsAdminPage"));
const SecretAdminDashboard = lazy(() => import("@/pages/SecretAdminDashboard"));
const ReportManagement = lazy(() => import("@/pages/ReportManagement"));
const LazyCallNAskPage = lazy(() => import("@/pages/CallNAskPage"));
const LazyDeluFeed = lazy(() => import("@/pages/DeluFeed"));
const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const AdminFeatured = lazy(() => import("@/pages/AdminFeatured"));
const SharePage = lazy(() => import("@/pages/SharePage"));

const PUBLIC_NO_SSE_ROUTES = ["/auth", "/callnask", "/callnask/feed", "/admin/login", "/admin/featured"];
const PUBLIC_NO_SSE_PREFIXES = ["/share"];
function isPublicNoSSERoute(pathname: string): boolean {
  const p =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;
  if (PUBLIC_NO_SSE_ROUTES.includes(p)) return true;
  return PUBLIC_NO_SSE_PREFIXES.some(prefix => p.startsWith(prefix));
}

function ChatSSEProvider() {
  const [location] = useLocation();
  const { isAuthenticated, user } = useAuth();

  const pathToCheck = window.location.pathname;
  const isCallNAskOrEmbedPath =
    pathToCheck.startsWith("/callnask/") ||
    pathToCheck.startsWith("/embed/") ||
    pathToCheck.startsWith("/api/embed/") ||
    location.startsWith("/callnask/") ||
    location.startsWith("/embed/");

  useSSE(isAuthenticated, user?.id, location, null, isCallNAskOrEmbedPath);

  const {
    data: preloadedChats,
    isLoading: preloadingLoading,
    isSuccess: preloadingSuccess,
  } = useQuery<any>({
    queryKey: ["/api/preload-recent-chats"],
    enabled: isAuthenticated,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (isAuthenticated) {
      console.log("🚀 [APP PRELOAD] 프리로딩 상태:", {
        isAuthenticated,
        preloadingLoading,
        preloadingSuccess,
        preloadedData: !!preloadedChats,
      });
    }
  }, [isAuthenticated, preloadingLoading, preloadingSuccess, preloadedChats]);

  useEffect(() => {
    if (preloadingSuccess && preloadedChats?.preloadedChats) {
      console.log(
        `🚀 [APP PRELOAD] 캐시에 저장 중: ${preloadedChats.preloadedChats.length}개 채팅방`,
      );

      preloadedChats.preloadedChats.forEach((chat: any) => {
        const queryKey =
          chat.type === "group"
            ? `/api/group-chats/${chat.id}/messages`
            : `/api/conversations/${chat.id}/messages`;

        const existingData = queryClient.getQueryData([queryKey]) as
          | any[]
          | undefined;
        const existingCount = existingData?.length || 0;
        const preloadedCount = chat.messages?.length || 0;

        if (!existingData || preloadedCount > existingCount) {
          queryClient.setQueryData([queryKey], chat.messages);
          console.log(
            `🚀 [APP PRELOAD] ${chat.type}:${chat.id}(${chat.title}) 캐시 저장 완료 - ${preloadedCount}개 메시지 (기존: ${existingCount}개)`,
          );
        } else {
          console.log(
            `🚀 [APP PRELOAD] ${chat.type}:${chat.id}(${chat.title}) 캐시 스킵 - 기존 데이터가 더 좋음 (기존: ${existingCount}개, 프리로딩: ${preloadedCount}개)`,
          );
        }
      });
    }
  }, [preloadingSuccess, preloadedChats]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log(`[LAYOUT_SSE] ChatLayout mounted - SSE created = 1+`, {
        path: location,
      });
    }
  }, []);

  return null;
}


function MobileHomeRouter() {
  const { data: user } = useQuery<any>({ queryKey: ["/api/user"] });
  const isAdmin =
    user?.role === "agent_admin" ||
    user?.role === "master_admin" ||
    user?.role === "operation_admin" ||
    user?.userType === "agent_admin" ||
    user?.userType === "master_admin";

  return isAdmin ? <Home /> : <CardHome />;
}

function Router() {
  const [location, setLocation] = useLocation();
  const isSharePath = location.startsWith("/share");
  const { isAuthenticated, isLoading, user } = useAuth({ enabled: !isSharePath });
  const isTablet = useIsTablet();

  useEffect(() => {
    if (isSharePath) {
      console.log(`[SHARE][AUTH_SKIP] path=${location} enabled=false`);
    }
  }, [isSharePath, location]);

  // summonchat.com / mydelu.ai 도메인 체크 - 이 도메인에서는 로그인 없이 바로 SUMMON으로 이동
  const isSummonDomain =
    typeof window !== "undefined" &&
    (window.location.hostname === "summonchat.com" ||
      window.location.hostname === "www.summonchat.com" ||
      window.location.hostname === "mydelu.ai" ||
      window.location.hostname === "www.mydelu.ai");

  // summonchat.com / mydelu.ai 도메인에서 루트 또는 /callnask 접속 시 고정 시나리오로 이동
  useEffect(() => {
    if (isSummonDomain && (location === "/" || location === "/callnask" || location === "/callnask/")) {
      setLocation("/callnask");
    }
  }, [isSummonDomain, location, setLocation]);

  // 🚀 GA4: Viral tracking - 공유 링크로 접속한 사용자 추적
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const referrerId = urlParams.get("ref");
    const utmSource = urlParams.get("utm_source");

    // ref 파라미터가 있으면 공유 링크로 접속한 것
    if (referrerId && (window as any).gtag) {
      // 콘텐츠 ID 추출 (예: /share/abc123 → abc123)
      const pathParts = window.location.pathname.split("/");
      const contentId = pathParts[pathParts.length - 1] || "unknown";

      (window as any).gtag("event", "shared_link_open", {
        summon_visitor_id: localStorage.getItem("summon_visitor_id"),
        referrer_id: referrerId,
        content_id: contentId,
        utm_source: utmSource || "direct",
      });
      console.log(
        `✅ [GA4] shared_link_open 추적: referrer=${referrerId}, content=${contentId}`,
      );
    }
  }, []); // 최초 로드시 1회만 실행

  useEffect(() => {
    console.log("[NAV][ROUTE] to", location, { t: performance.now() });
  }, [location]);

  const isAdmin =
    user?.role === "master_admin" ||
    user?.role === "operation_admin" ||
    user?.role === "agent_admin";

  const _isPublicNoSSE =
    isPublicNoSSERoute(location) ||
    isPublicNoSSERoute(window.location.pathname);

  useEffect(() => {
    console.log(`[SHARE][LAYOUT_DECISION] path=${location} noSSE=${_isPublicNoSSE}`);
    if (_isPublicNoSSE) {
      console.log(`[LAYOUT_SSE] PublicLayout - SSE created = 0`, { path: location });
    }
  }, [_isPublicNoSSE, location]);

  // 인증 상태 로딩 중일 때 빈 화면 표시 (공개 페이지 제외)
  const isPublicPath =
    location === "/" ||
    location === "/auth" ||
    location.startsWith("/callnask") ||
    location.startsWith("/embed") ||
    location.startsWith("/verdict") ||
    location.startsWith("/share") ||
    location.startsWith("/admin");

  if (isLoading && !isPublicPath && !isSummonDomain) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      {!_isPublicNoSSE && <ChatSSEProvider />}
      {isAuthenticated && isAdmin && (
        <TokenGaugeBar limit={1000000} period={24} />
      )}
      <Switch>
        <Route path="/verdict">{() => <VerdictConflicts />}</Route>
        <Route path="/my-page">{() => <BettingDashboard />}</Route>
        <Route path="/stock-debate">
          {() => (
            <Suspense fallback={null}>
              <StockDebate />
            </Suspense>
          )}
        </Route>
        <Route path="/admin/login">{() => <Suspense fallback={null}><AdminLogin /></Suspense>}</Route>
        <Route path="/admin/featured">{() => <Suspense fallback={null}><AdminFeatured /></Suspense>}</Route>
        <Route path="/share/:shareId">{() => <Suspense fallback={null}><SharePage /></Suspense>}</Route>
        <Route path="/profile/:uuid">{() => <ProfilePage />}</Route>
        <Route path="/callnask">
          {() => (
            <Suspense fallback={null}>
              <LazyCallNAskPage />
            </Suspense>
          )}
        </Route>
        <Route path="/callnask/feed">
          {() => (
            <Suspense fallback={null}>
              <LazyDeluFeed />
            </Suspense>
          )}
        </Route>
        <Route path="/callnask/fork/:embedCode">{() => <CallNAskFork />}</Route>
        <Route path="/callnask/:embedCode">{() => <CallNAskEmbed />}</Route>
        <Route path="/callnask/:embedCode/*">{() => <CallNAskEmbed />}</Route>
        <Route path="/embed/:embedCode/callnask">
          {() => <CallNAskEmbed />}
        </Route>
        <Route path="/embed/:embedCode">{() => <EmbedChat />}</Route>

        {/* 비밀 분석 페이지 경로 - 항상 접근 가능 */}
        <Route path="/z3v6b8c1w5y9r2">
          {() => (
            <Suspense fallback={null}>
              <SummonAnalyticsDashboard />
            </Suspense>
          )}
        </Route>

        {/* 기존 분석 페이지 경로 - summonchat.com에서는 404, 다른 도메인에서는 접근 가능 */}
        <Route path="/summon-analytics">
          {() =>
            isSummonDomain ? (
              <NotFound />
            ) : (
              <Suspense fallback={null}>
                <SummonAnalyticsDashboard />
              </Suspense>
            )
          }
        </Route>

        {/* 비밀 로그인 페이지 경로 - 항상 접근 가능 */}
        <Route path="/x7k9m2q4f8n3p1" component={AuthPage} />

        {/* Pixel Avatar Admin - 인증 후 관리자만 접근 가능 */}
        <Route path="/admin/pixel">
          {() => (
            <Suspense fallback={null}>
              <PixelAdmin />
            </Suspense>
          )}
        </Route>

        {/* News Admin - 뉴스 DB 관리 */}
        <Route path="/admin/news">
          {() => (
            <Suspense fallback={null}>
              <NewsAdminPage />
            </Suspense>
          )}
        </Route>

        {/* Report Management - 신고 관리 */}
        <Route path="/x92-delta-echo-sigma-00">
          {() => (
            <Suspense fallback={null}>
              <ReportManagement />
            </Suspense>
          )}
        </Route>

        {/* 🔐 Step 2: 비밀 관리자 대시보드 - ADMIN_PATH 경로로만 접근 가능 */}
        <Route path="/secret-admin/:secretPath">
          {() => (
            <Suspense fallback={null}>
              <SecretAdminDashboard />
            </Suspense>
          )}
        </Route>

        {!isAuthenticated ? (
          <>
            {/* 기존 로그인 경로 - summonchat.com에서는 404 */}
            <Route path="/auth">
              {() => (isSummonDomain ? <NotFound /> : <AuthPage />)}
            </Route>
            <Route path="/">
              {() => {
                if (isSummonDomain) {
                  window.location.replace("/callnask");
                } else {
                  window.location.replace("/auth");
                }
                return null;
              }}
            </Route>
          </>
        ) : (
          <>
            <Route path="/master-admin">{() => <MasterAdmin />}</Route>
            <Route path="/style-demo">{() => <StyleDemo />}</Route>

            {isTablet ? (
              <>
                <Route path="/" component={TabletLayout} />
                <Route path="/chat/:agentId" component={TabletLayout} />
                <Route path="/management" component={TabletLayout} />
                <Route path="/management/:agentId" component={TabletLayout} />
                <Route path="/create-group-chat" component={TabletLayout} />
                <Route
                  path="/group-chat/:groupChatId"
                  component={TabletLayout}
                />
                <Route
                  path="/group-chat/:groupChatId/agents"
                  component={TabletLayout}
                />
                <Route
                  path="/group-chat/:groupChatId/settings"
                  component={TabletLayout}
                />
                <Route
                  path="/group-chat/:groupChatId/members"
                  component={TabletLayout}
                />
                <Route path="/personalization" component={TabletLayout} />
                <Route path="/agent-management" component={TabletLayout} />
                <Route
                  path="/conversation-analytics"
                  component={TabletLayout}
                />
                <Route path="/card-layout-editor">
                  {() => <CardLayoutEditor />}
                </Route>
                <Route path="/boards">{() => <BoardList />}</Route>
                <Route path="/boards/new">{() => <BoardForm />}</Route>
                <Route path="/boards/:id/edit">{() => <BoardForm />}</Route>
                <Route path="/boards/:boardId/new-post">
                  {() => <BoardPostForm />}
                </Route>
                <Route path="/boards/posts/:id/edit" component={TabletLayout} />
                <Route path="/boards/posts/:id" component={TabletLayout} />
                <Route path="/boards/:id" component={TabletLayout} />
              </>
            ) : (
              <>
                <Route path="/" component={MobileHomeRouter} />
                <Route path="/chat-home" component={Home} />
                <Route path="/card-layout-editor">
                  {() => <CardLayoutEditor />}
                </Route>
                <Route path="/boards">{() => <BoardList />}</Route>
                <Route path="/boards/new">{() => <BoardForm />}</Route>
                <Route path="/boards/:id/edit">{() => <BoardForm />}</Route>
                <Route path="/boards/:id">{() => <BoardDetail />}</Route>
                <Route path="/boards/:boardId/new-post">
                  {() => <BoardPostForm />}
                </Route>
                <Route path="/boards/posts/:id">
                  {() => <BoardPostDetail />}
                </Route>
                <Route path="/boards/posts/:id/edit">
                  {() => <BoardPostForm />}
                </Route>
                <Route path="/management" component={Home} />
                <Route path="/management/:agentId" component={Management} />
                <Route path="/chat/:agentId" component={Chat} />
                <Route path="/create-group-chat">
                  {() => <CreateGroupChat />}
                </Route>
                <Route path="/group-chat/:groupChatId">
                  {() => <GroupChat />}
                </Route>
                <Route path="/group-chat/:groupChatId/agents">
                  {() => <AgentManagement />}
                </Route>
                <Route
                  path="/group-chat/:groupChatId/settings"
                  component={ChatSettings}
                />
                <Route path="/group-chat/:groupChatId/members">
                  {() => <UserManagement />}
                </Route>
                <Route path="/personalization">
                  {() => <PersonalizationSettings />}
                </Route>
                <Route path="/agent-management">
                  {() => <AgentManagement isOperationsMode={true} />}
                </Route>
                <Route path="/conversation-analytics">
                  {() => <ConversationAnalytics />}
                </Route>
              </>
            )}
          </>
        )}
        {/* 기존 로그인 경로 (인증된 사용자용) - summonchat.com에서는 404 */}
        <Route path="/auth">
          {() => (isSummonDomain ? <NotFound /> : <AuthPage />)}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function GeoInitializer({ children }: { children: React.ReactNode }) {
  useGeoInit();
  return <>{children}</>;
}

function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Toaster />
            <GeoInitializer>
              <Router />
            </GeoInitializer>
          </TooltipProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

export default App;
