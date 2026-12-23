import { useQuery } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { setupQuery } from "@web/api/routes/accounts";
import { finishOidc } from "@web/auth/oidc";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { Alert } from "@web/components/Status/Notice";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import { AuthPage, useFinish } from "@web/routes/auth/frame";
import path from "@web/routes/path";
import { useEffect, useRef, useState } from "react";

/** The provider sends people back here. */
export default function CallbackPage() {
  const { data: setup, error: unread } = useQuery(setupQuery);
  const finish = useFinish();
  const started = useRef(false);
  const [error, setError] = useState<unknown>();
  const provider = setup?.oidc;

  useEffect(() => {
    // The answer of the provider works once, also when React runs effects twice.
    if (!provider || started.current) return;
    started.current = true;
    finishOidc(provider, new URLSearchParams(window.location.search)).then(
      ({ session, from }) => finish(session, from),
      setError
    );
  }, [provider, finish]);

  const problem = error ?? unread;
  if (!problem && (provider || !setup)) return <DefaultLoading />;
  return (
    <AuthPage title="Sign In">
      <Alert>{problem ? errorMessage(problem) : "This server has no such sign-in."}</Alert>
      <ButtonLink to={path.signIn} className="w-full">
        Back To Sign In
      </ButtonLink>
    </AuthPage>
  );
}
