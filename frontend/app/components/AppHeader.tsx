"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [username, setUsername] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setUsername(window.localStorage.getItem("simplify_username"));

    const storedTheme = window.localStorage.getItem("simplify_theme");
    const preferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const nextTheme = storedTheme === "dark" || storedTheme === "light" ? storedTheme : preferredTheme;

    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("simplify_theme", theme);
  }, [theme]);

  function handleSignOut() {
    window.localStorage.removeItem("simplify_access_token");
    window.localStorage.removeItem("simplify_username");
    setUsername(null);
    router.push("/");
  }

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link className="app-header-home" href="/">
          EzPath Client Portal
        </Link>

        <div className="app-header-user">
          <button
            className="button-secondary app-header-theme-toggle"
            type="button"
            onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
          </button>
          <span className="app-header-user-label">Signed in as</span>
          <span className="app-header-user-name">{username ?? "Guest"}</span>
          {username ? (
            <button className="button-secondary app-header-signout" type="button" onClick={handleSignOut}>
              Sign out
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}