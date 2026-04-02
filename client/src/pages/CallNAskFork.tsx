import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Loader2 } from "lucide-react";

export default function CallNAskFork() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [isForking, setIsForking] = useState(true);

  useEffect(() => {
    const forkSession = async () => {
      if (!embedCode) {
        setError("잘못된 링크입니다.");
        setIsForking(false);
        return;
      }

      try {
        const response = await fetch(`/api/callnask/fork/${embedCode}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "세션 생성에 실패했습니다.");
        }

        const data = await response.json();
        console.log("[🔀 FORK] 새 세션 생성 완료:", data);

        setLocation(`/callnask/${data.embedCode}`, { replace: true });
      } catch (err: any) {
        console.error("[❌ FORK] 세션 Fork 실패:", err);
        setError(err.message || "세션 생성 중 오류가 발생했습니다.");
        setIsForking(false);
      }
    };

    forkSession();
  }, [embedCode, setLocation]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-center space-y-4">
          <div className="text-red-400 text-lg">{error}</div>
          <button
            onClick={() => setLocation("/callnask")}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            data-testid="button-go-home"
          >
            홈으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900">
      <div className="text-center space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500 mx-auto" />
        <div className="text-slate-300">
          {isForking ? "독립 세션을 생성하고 있습니다..." : "리다이렉트 중..."}
        </div>
        <div className="text-slate-500 text-sm">
          잠시만 기다려주세요
        </div>
      </div>
    </div>
  );
}
