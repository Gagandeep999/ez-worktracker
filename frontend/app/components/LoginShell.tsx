"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export default function LoginShell() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warmingMessage, setWarmingMessage] = useState<string | null>("Warming up the backend... this can take a minute on first load.");

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (token) {
      router.replace("/dashboard");
      return;
    }

    void fetch(`${apiBaseUrl}/health`, { cache: "no-store" })
      .then((response) => {
        if (response.ok) {
          setWarmingMessage(null);
        }
      })
      .catch(() => undefined);
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ username, password }),
      });

      const payload: { access_token?: string; detail?: string } = await response.json();

      if (!response.ok || !payload.access_token) {
        throw new Error(payload.detail ?? "Unable to sign in");
      }

      window.localStorage.setItem("simplify_access_token", payload.access_token);
      window.localStorage.setItem("simplify_username", username);
      router.push("/dashboard");
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Unable to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="panel login-card">
        <div className="eyebrow">Sign in</div>
        <h1 style={{ fontSize: "2.4rem", marginBottom: 12 }}>Access the bookkeeping workspace</h1>
        {warmingMessage ? (
          <p className="hint" style={{ marginBottom: 12, color: "#a66b00" }}>{warmingMessage}</p>
        ) : null}
        <form onSubmit={handleSubmit}>
          <label className="field">
            <span>Username</span>
            <input name="username" value={username} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button className="button" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
        {error ? <p className="hint" style={{ color: "#a33" }}>{error}</p> : null}
      </section>
    </main>
  );
}