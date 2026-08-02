"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    setUsername(window.localStorage.getItem("simplify_username"));
  }, [pathname]);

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
          Simplify bookkeeping
        </Link>

        <div className="app-header-user">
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