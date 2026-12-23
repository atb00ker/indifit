import type { OidcProviderResponse } from "@indifit/contracts";
import { Button, TextField } from "@indifit/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { setupQuery } from "@web/api/routes/accounts";
import { signIn } from "@web/api/routes/password";
import { startOidc } from "@web/auth/oidc";
import { useSession } from "@web/auth/session";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert } from "@web/components/Status/Notice";
import { isApp, serverUrl } from "@web/config";
import { AuthPage, useFinish, useFrom } from "@web/routes/auth/frame";
import path from "@web/routes/path";
import { Link, Navigate } from "react-router-dom";

function PasswordForm({ from }: { from: string }) {
  const finish = useFinish();
  const send = useMutation({
    mutationFn: (values: FormData) =>
      signIn(String(values.get("username")).trim(), String(values.get("password"))),
    onSuccess: (response) => finish(response, from),
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(new FormData(event.currentTarget));
      }}
    >
      <TextField label="Username" name="username" required autoComplete="username" autoFocus />
      <TextField
        label="Password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
      />
      <Alert>{send.isError ? errorMessage(send.error) : null}</Alert>
      <Button type="submit" variant="primary" className="w-full" busy={send.isPending}>
        Sign In
      </Button>
    </form>
  );
}

function ProviderButton({ provider, from }: { provider: OidcProviderResponse; from: string }) {
  const start = useMutation({ mutationFn: () => startOidc(provider, from) });
  // The provider sends people back to the server's address, which opens in the browser.
  if (isApp) {
    return (
      <p className="text-sm text-muted">
        Signing in with {provider.name} works only in the browser, at {serverUrl("/")}.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <Button className="w-full" busy={start.isPending} onClick={() => start.mutate()}>
        Continue With {provider.name}
      </Button>
      <Alert>{start.isError ? errorMessage(start.error) : null}</Alert>
    </div>
  );
}

export default function SignInPage() {
  const from = useFrom();
  const session = useSession();
  const setup = useQuery(setupQuery);
  if (session.status === "signed-in") return <Navigate to={from} replace />;
  return (
    <AuthPage title="Sign In">
      <p className="text-muted">
        Searching needs no account. Sign in to add products, reports and fixes.
      </p>
      <Loaded query={setup}>
        {({ methods, oidc, needsSetup, registration }) => {
          const password = methods.includes("password");
          return (
            <>
              {password && needsSetup ? (
                <Navigate to={path.register} replace state={{ from }} />
              ) : null}
              {password ? <PasswordForm from={from} /> : null}
              {oidc ? (
                <ProviderButton provider={oidc} from={needsSetup ? path.register : from} />
              ) : null}
              {password && registration !== "off" ? (
                <p className="text-sm">
                  New here?{" "}
                  <Link to={path.register} state={{ from }} className="link">
                    Create An Account
                  </Link>
                </p>
              ) : null}
            </>
          );
        }}
      </Loaded>
    </AuthPage>
  );
}
