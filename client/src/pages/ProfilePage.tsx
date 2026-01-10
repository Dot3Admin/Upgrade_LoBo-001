import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Home, Heart, Eye, BookOpen, Users, UserPlus, UserMinus, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { ensureAuthorUuid } from "@/hooks/useSummonAuthor";

interface AuthorProfile {
  uuid: string;
  nickname: string | null;
  totalWorks: number;
  totalViews: number;
  totalLikes: number;
  followerCount: number;
  followingCount: number;
  createdAt: string;
  works: {
    shareId: string;
    title: string | null;
    viewCount: number;
    likeCount: number;
    createdAt: string;
  }[];
}

const NOVEL_STYLE = {
  wrapper: 'bg-[#0a1929] min-h-screen',
  container: 'max-w-3xl mx-auto px-6 sm:px-10 py-5',
} as const;

export default function ProfilePage() {
  const { uuid } = useParams<{ uuid: string }>();
  const [, setLocation] = useLocation();
  const [isFollowing, setIsFollowing] = useState(false);
  const myUuid = ensureAuthorUuid();
  const isMyProfile = myUuid === uuid;

  const { data: profile, isLoading, error } = useQuery<AuthorProfile>({
    queryKey: ['/api/summon/profile', uuid],
    queryFn: async () => {
      const response = await fetch(`/api/summon/profile/${uuid}`);
      if (!response.ok) {
        throw new Error('프로필을 불러올 수 없습니다.');
      }
      return response.json();
    },
    enabled: !!uuid,
  });

  const { data: followStatus } = useQuery({
    queryKey: ['/api/summon/follow/check', myUuid, uuid],
    queryFn: async () => {
      const response = await fetch(`/api/summon/follow/check?followerId=${myUuid}&followingId=${uuid}`);
      return response.json();
    },
    enabled: !!myUuid && !!uuid && !isMyProfile,
  });

  useEffect(() => {
    if (followStatus) {
      setIsFollowing(followStatus.isFollowing);
    }
  }, [followStatus]);

  const followMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/summon/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followerId: myUuid,
          followingId: uuid,
        }),
      });
      return response.json();
    },
    onSuccess: (data) => {
      setIsFollowing(data.isFollowing);
    },
  });

  const handleFollow = () => {
    if (!isMyProfile) {
      followMutation.mutate();
    }
  };

  const handleGoHome = () => {
    setLocation('/callnask');
  };

  const handleViewWork = (shareId: string) => {
    setLocation(`/share/${shareId}`);
  };

  if (isLoading) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-slate-400 font-mono">프로필 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-6xl mb-4">👤</div>
          <h1 className="text-2xl font-bold text-white mb-2">작가를 찾을 수 없습니다</h1>
          <p className="text-slate-400 mb-6">이 프로필이 존재하지 않거나 삭제되었습니다.</p>
          <Button 
            onClick={handleGoHome}
            className="bg-cyan-600 hover:bg-cyan-500 text-white"
            data-testid="button-go-home"
          >
            SUMMON으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  const displayName = profile.nickname || '익명 작가';

  return (
    <div className={NOVEL_STYLE.wrapper}>
      <div className="sticky top-0 z-10 border-b border-slate-800 bg-[#0a1929]/95 backdrop-blur-sm">
        <div className="px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                onClick={() => window.history.back()}
                variant="ghost"
                size="sm"
                className="text-slate-400 hover:text-white"
                data-testid="button-back"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <h1 
                className="text-xl font-bold text-white cursor-pointer hover:text-cyan-400 transition-colors"
                onClick={handleGoHome}
                data-testid="link-summon-home"
              >
                SUMMON
              </h1>
              <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2 py-1 rounded">
                작가 프로필
              </span>
            </div>
            <Button
              onClick={handleGoHome}
              className="bg-cyan-600 hover:bg-cyan-500 text-white text-sm"
              data-testid="button-home"
            >
              <Home className="w-4 h-4 mr-1" />
              홈으로
            </Button>
          </div>
        </div>
      </div>

      <div className={NOVEL_STYLE.container}>
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1" data-testid="text-author-name">
                {displayName}님
              </h2>
              {isMyProfile && (
                <span className="text-xs bg-cyan-600/30 text-cyan-400 px-2 py-1 rounded">
                  내 프로필
                </span>
              )}
            </div>
            {!isMyProfile && (
              <Button
                onClick={handleFollow}
                variant={isFollowing ? "outline" : "default"}
                size="sm"
                className={isFollowing 
                  ? "border-rose-500/50 text-rose-400 hover:bg-rose-500/10" 
                  : "bg-cyan-600 hover:bg-cyan-500 text-white"
                }
                disabled={followMutation.isPending}
                data-testid="button-follow"
              >
                {isFollowing ? (
                  <>
                    <UserMinus className="w-4 h-4 mr-1" />
                    팔로잉
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-1" />
                    팔로우
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div className="text-center p-3 bg-slate-900/50 rounded-lg">
              <div className="flex items-center justify-center gap-1 text-cyan-400 mb-1">
                <BookOpen className="w-4 h-4" />
                <span className="text-lg font-bold" data-testid="text-total-works">{profile.totalWorks}</span>
              </div>
              <p className="text-xs text-slate-500">작품</p>
            </div>
            <div className="text-center p-3 bg-slate-900/50 rounded-lg">
              <div className="flex items-center justify-center gap-1 text-slate-300 mb-1">
                <Eye className="w-4 h-4" />
                <span className="text-lg font-bold" data-testid="text-total-views">{profile.totalViews.toLocaleString()}</span>
              </div>
              <p className="text-xs text-slate-500">조회</p>
            </div>
            <div className="text-center p-3 bg-slate-900/50 rounded-lg">
              <div className="flex items-center justify-center gap-1 text-rose-400 mb-1">
                <Heart className="w-4 h-4 fill-current" />
                <span className="text-lg font-bold" data-testid="text-total-likes">{profile.totalLikes.toLocaleString()}</span>
              </div>
              <p className="text-xs text-slate-500">좋아요</p>
            </div>
            <div className="text-center p-3 bg-slate-900/50 rounded-lg">
              <div className="flex items-center justify-center gap-1 text-purple-400 mb-1">
                <Users className="w-4 h-4" />
                <span className="text-lg font-bold" data-testid="text-followers">{profile.followerCount.toLocaleString()}</span>
              </div>
              <p className="text-xs text-slate-500">팔로워</p>
            </div>
          </div>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            작품 목록
          </h3>
          
          {profile.works.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>아직 공유된 작품이 없습니다</p>
            </div>
          ) : (
            <div className="space-y-3">
              {profile.works.map((work, idx) => (
                <div 
                  key={work.shareId}
                  onClick={() => handleViewWork(work.shareId)}
                  className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 cursor-pointer hover:bg-slate-800/50 transition-colors"
                  data-testid={`work-item-${idx}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-white font-medium truncate mb-1">
                        {work.title || '제목 없음'}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {new Date(work.createdAt).toLocaleDateString('ko-KR')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 ml-4">
                      {work.viewCount > 0 && (
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {work.viewCount.toLocaleString()}
                        </span>
                      )}
                      {work.likeCount > 0 && (
                        <span className="flex items-center gap-1 text-rose-400">
                          <Heart className="w-3 h-3 fill-current" />
                          {work.likeCount.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
