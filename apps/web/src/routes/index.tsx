import "@web/assets/styles/main.css";
import { RequireAdministrator, RequireModerator, RequireSession } from "@web/auth/guards";
import { Shell } from "@web/components/Layout/Shell";
import HomePage from "@web/routes/home/page";
import NotFoundPage from "@web/routes/not-found/page";
import path from "@web/routes/path";
import { lazy } from "react";
import { Route, Routes } from "react-router-dom";

const ScanPage = lazy(() => import("@web/routes/scan/page"));
const ProductPage = lazy(() => import("@web/routes/product/page"));
const HistoryPage = lazy(() => import("@web/routes/product/history"));
const ReportPage = lazy(() => import("@web/routes/product/report"));
const ReportsPage = lazy(() => import("@web/routes/reports/page"));
const SourcesPage = lazy(() => import("@web/routes/sources/page"));
const ContributePage = lazy(() => import("@web/routes/contribute/page"));
const ReviewPage = lazy(() => import("@web/routes/review/page"));
const PeoplePage = lazy(() => import("@web/routes/people/page"));
const SettingsPage = lazy(() => import("@web/routes/settings/page"));
const SignInPage = lazy(() => import("@web/routes/auth/sign-in"));
const RegisterPage = lazy(() => import("@web/routes/auth/register"));
const EnrollPage = lazy(() => import("@web/routes/auth/enroll"));
const CallbackPage = lazy(() => import("@web/routes/auth/callback"));

export function AppRouter() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path={path.home} element={<HomePage />} />
        <Route path={path.scan} element={<ScanPage />} />
        <Route path={path.product} element={<ProductPage />} />
        <Route path={path.history} element={<HistoryPage />} />
        <Route path={path.report} element={<ReportPage />} />
        <Route path={path.reports} element={<ReportsPage />} />
        <Route path={path.sources} element={<SourcesPage />} />
        <Route path={path.signIn} element={<SignInPage />} />
        <Route path={path.register} element={<RegisterPage />} />
        <Route path={path.enroll} element={<EnrollPage />} />
        <Route path={path.callback} element={<CallbackPage />} />
        <Route element={<RequireSession />}>
          <Route path={path.contribute} element={<ContributePage />} />
          <Route path={path.settings} element={<SettingsPage />} />
          <Route element={<RequireModerator />}>
            <Route path={path.review} element={<ReviewPage />} />
          </Route>
          <Route element={<RequireAdministrator />}>
            <Route path={path.people} element={<PeoplePage />} />
          </Route>
        </Route>
        <Route path={path.notFound} element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
