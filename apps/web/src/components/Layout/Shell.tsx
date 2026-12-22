import { Header } from "@web/components/Layout/Header";
import { TabBar } from "@web/components/Layout/TabBar";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import path from "@web/routes/path";
import { Suspense, useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";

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
      </footer>
      <TabBar />
    </div>
  );
}
