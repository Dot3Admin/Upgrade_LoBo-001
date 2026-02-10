import { useState } from "react";
import { useLocation } from "wouter";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [, setLocation] = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    console.log("[ADMIN_UI][LOGIN] submit");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });
      const data = await res.json();

      if (res.ok && data.ok) {
        console.log("[ADMIN_UI][LOGIN] success");
        setLocation("/admin/featured");
      } else {
        const code = data.error || "";
        console.log(`[ADMIN_UI][LOGIN] fail status=${res.status} code=${code}`);

        if (res.status === 401) {
          if (code === "ADMIN_PASSWORD_HASH_INVALID") {
            setError("서버 설정 오류(관리자에게 문의)");
          } else {
            setError("아이디 또는 비밀번호가 올바르지 않습니다.");
          }
        } else {
          setError("서버 설정 오류(관리자에게 문의)");
        }
      }
    } catch (err) {
      console.log("[ADMIN_UI][LOGIN] fail status=network code=exception");
      setError("네트워크 오류. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F1020] p-4">
      <div className="w-full rounded-2xl p-8" style={{ maxWidth: 420, background: "#1A1C3A", boxShadow: "0 8px 32px rgba(0,0,0,0.4)" }}>
        <h1 className="text-2xl font-bold text-[#F5F1FF] text-center mb-2" data-testid="text-admin-title">관리자 로그인</h1>
        <p className="text-sm text-white/40 text-center mb-6">Featured Content Management</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/50 mb-1">아이디</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm text-white bg-[#12142A] border border-white/10 focus:border-[#B56BFF] focus:outline-none transition-colors"
              placeholder="아이디 입력"
              autoComplete="username"
              data-testid="input-admin-username"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">비밀번호</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm text-white bg-[#12142A] border border-white/10 focus:border-[#B56BFF] focus:outline-none transition-colors"
              placeholder="비밀번호 입력"
              autoComplete="current-password"
              data-testid="input-admin-password"
            />
          </div>

          {error && (
            <p className="text-xs text-red-400 text-center" data-testid="text-admin-error">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !username || !password}
            className="w-full py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-40"
            style={{ background: "linear-gradient(135deg, #B56BFF, #8B5CF6)", color: "#fff" }}
            data-testid="button-admin-login"
          >
            {loading ? "로그인 중…" : "로그인"}
          </button>
        </form>
      </div>
    </div>
  );
}
