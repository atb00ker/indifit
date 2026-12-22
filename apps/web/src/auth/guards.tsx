import { errorMessage } from "@web/api/client";
import {
  isAdministrator,
  isModerator,
  type Session,
  useSession,
  useSignOut,
  useUser,
} from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { CenteredPage } from "@web/components/Layout/CenteredPage";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import NotFoundPage from "@web/routes/not-found/page";
import path from "@web/routes/path";
import { type Location, Navigate, Outlet, useLocation } from "react-router-dom";

/** The state of a link to sign-in, which brings the person back afterwards. */
export type FromState = { from?: string };

export function fromHere({ pathname, search }: Location): FromState {
  return { from: `${pathname}${search}` };
}

function PendingView() {
  const signOut = useSignOut();
  return (
    <CenteredPage>
      <PageTitle page="Waiting For Approval" />
      <h1 className="page-title">Waiting For Approval</h1>
      <p className="mt-3 text-muted">
        An administrator has to approve your account before you can contribute. You can search the
        catalog meanwhile.
      </p>
      <Button className="mt-6" onClick={() => void signOut()}>
        Sign Out
      </Button>
    </CenteredPage>
  );
}

function UnknownView({ error, retry }: Extract<Session, { status: "unknown" }>) {
  return (
    <CenteredPage>
      <h1 className="page-title">Cannot Check Your Account</h1>
      <p className="mt-3 text-muted">{errorMessage(error)}</p>
      <Button className="mt-6" variant="primary" onClick={retry}>
        Try Again
      </Button>
    </CenteredPage>
  );
}

/** Screens for signed-in people. Everyone else signs in first. */
export function RequireSession() {
  const session = useSession();
  const location = useLocation();
  switch (session.status) {
    case "signed-in":
      return session.user.pending ? <PendingView /> : <Outlet />;
    case "signed-out":
      return <Navigate to={path.signIn} replace state={fromHere(location)} />;
    case "unknown":
      return <UnknownView {...session} />;
    default:
      return <DefaultLoading />;
  }
}

export function RequireModerator() {
  return isModerator(useUser()) ? <Outlet /> : <NotFoundPage />;
}

export function RequireAdministrator() {
  return isAdministrator(useUser()) ? <Outlet /> : <NotFoundPage />;
}
