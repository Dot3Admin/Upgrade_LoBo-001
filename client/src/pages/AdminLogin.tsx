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

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (data.ok) {
        setLocation("/admin/featured");
      } else {
        setError(data.error === "ADMIN_PASSWORD_HASH_INVALID"
          ? "Server configuration error. Contact admin."
          : "Invalid username or password.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F1020] p-4">
      <div className="w-full max-w-sm rounded-2xl p-8" style={{ background: "#1A1C3A", boxShadow: "0 8px 32px rgba(0,0,0,0.4)" }}>
        <h1 className="text-2xl font-bold text-[#F5F1FF] text-center mb-2" data-testid="text-admin-title">Admin Login</h1>
        <p className="text-sm text-white/40 text-center mb-6">Featured Content Management</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/50 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm text-white bg-[#12142A] border border-white/10 focus:border-[#B56BFF] focus:outline-none transition-colors"
              placeholder="Enter username"
              autoComplete="username"
              data-testid="input-admin-username"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm text-white bg-[#12142A] border border-white/10 focus:border-[#B56BFF] focus:outline-none transition-colors"
              placeholder="Enter password"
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
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
