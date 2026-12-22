import type { SignInResponse } from "@indifit/contracts";
import type { FromState } from "@web/auth/guards";
import { useSignIn } from "@web/auth/session";
import { CenteredPage } from "@web/components/Layout/CenteredPage";
import { PageTitle } from "@web/components/Layout/PageTitle";
import path from "@web/routes/path";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/** The frame of the sign-in screens. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <CenteredPage className="">
      <PageTitle page={title} />
      <h1 className="page-title mb-5">{title}</h1>
      <div className="panel space-y-5 p-5">{children}</div>
    </CenteredPage>
  );
}

/** Where a sign-in started, to go on there afterwards. */
export function useFrom(): string {
  return (useLocation().state as FromState | null)?.from ?? path.home;
}

/** Keeps the session and leaves the sign-in screens. */
export function useFinish(): (response: SignInResponse, from: string) => void {
  const signIn = useSignIn();
  const navigate = useNavigate();
  return (response, from) => {
    signIn(response);
    navigate(from, { replace: true });
  };
}
