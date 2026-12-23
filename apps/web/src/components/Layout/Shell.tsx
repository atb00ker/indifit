import { useSignOut } from "@web/auth/session";
import { getToken } from "@web/auth/token";
import { Header } from "@web/components/Layout/Header";
import { TabBar } from "@web/components/Layout/TabBar";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import { isApp, readServer, saveServer } from "@web/config";
import path from "@web/routes/path";
import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";

/** Which server the app shows, and the way to another one. */
function Server() {
  const signOut = useSignOut();
  const [isLeaving, setLeaving] = useState(false);
  const change = async () => {
    setLeaving(true);
    // The session belongs to the old server.
    if (getToken()) await signOut();
    saveServer(null);
    globalThis.location.replace(path.home);
  };
  return (
    <span className="mt-2 block">
      Connected to {readServer()}.{" "}
      <button type="button" className="link min-h-11" disabled={isLeaving} onClick={change}>
        Change Server
      </button>
    </span>
  );
}

/** The frame of every page: the header, the page, and the tabs at the bottom of phones. */
export function Shell() {
  const { pathname } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page starts at its top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip To Content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Suspense fallback={<DefaultLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="page mt-8 border-t border-line py-5 text-sm text-muted max-md:mb-20">
        Not medical advice. A product without a report has not been tested.{" "}
        <Link to={path.sources} className="link">
          Data Sources And Guidance
        </Link>
        {isApp ? <Server /> : null}
      </footer>
      <TabBar />
    </div>
  );
}
