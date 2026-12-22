import { newPasswordSchema } from "@indifit/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { setupQuery } from "@web/api/routes/accounts";
import { type NewAccount, register } from "@web/api/routes/password";
import { claimSetup } from "@web/auth/oidc";
import { useSession } from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { refusedField } from "@web/components/Contribute/ChangeError";
import { TextField } from "@web/components/Form/Field";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert } from "@web/components/Status/Notice";
import { AuthPage, useFinish, useFrom } from "@web/routes/auth/frame";
import path from "@web/routes/path";
import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

const FIELDS = ["username", "displayName", "setupToken"];

function RegisterForm({ first, from }: { first: boolean; from: string }) {
  const finish = useFinish();
  const [problem, setProblem] = useState<string>();
  const send = useMutation({
    mutationFn: (account: NewAccount) => register(account),
    onSuccess: (response) => finish(response, from),
  });
  const errors = refusedField(send.error);
  const shown = Object.keys(errors).some((field) => FIELDS.includes(field));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name) ?? "").trim();
    const password = String(values.get("password"));
    const checked = newPasswordSchema.safeParse(password);
    setProblem(checked.success ? undefined : checked.error.issues[0]?.message);
    if (!checked.success) return;
    send.mutate({
      username: text("username"),
      displayName: text("displayName"),
      password,
      setupToken: first ? text("setupToken") : undefined,
    });
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      {first ? (
        <>
          <p className="text-muted">
            The first account manages this server. The setup token is in the server's settings or
            its log.
          </p>
          <TextField
            label="Setup Token"
            name="setupToken"
            required
            autoComplete="off"
            error={errors.setupToken}
          />
        </>
      ) : null}
      <TextField
        label="Name"
        name="displayName"
        required
        maxLength={80}
        autoComplete="name"
        error={errors.displayName}
      />
      <TextField
        label="Username"
        name="username"
        required
        minLength={3}
        maxLength={32}
        pattern="[A-Za-z0-9_]+"
        title="Letters, digits and underscores"
        autoComplete="username"
        hint="3 to 32 letters, digits or underscores"
        error={errors.username}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        required
        autoComplete="new-password"
        hint="At least 12 characters. It never leaves this device."
        error={problem}
      />
      <Alert>{send.isError && !shown ? errorMessage(send.error) : null}</Alert>
      <Button type="submit" variant="primary" className="w-full" busy={send.isPending}>
        Create Account
      </Button>
    </form>
  );
}

/** Makes a person who signed in at a provider the first administrator. */
function ClaimForm({ from }: { from: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const claim = useMutation({
    mutationFn: claimSetup,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["auth"] });
      navigate(from, { replace: true });
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        claim.mutate(String(new FormData(event.currentTarget).get("setupToken")).trim());
      }}
    >
      <p className="text-muted">
        The first account manages this server. The setup token is in the server's settings or its
        log.
      </p>
      <TextField label="Setup Token" name="setupToken" required autoComplete="off" />
      <Alert>{claim.isError ? errorMessage(claim.error) : null}</Alert>
      <Button type="submit" variant="primary" className="w-full" busy={claim.isPending}>
        Become Administrator
      </Button>
    </form>
  );
}

export default function RegisterPage() {
  const from = useFrom();
  const session = useSession();
  const setup = useQuery(setupQuery);
  const first = setup.data?.needsSetup ?? false;
  if (session.status === "signed-in" && setup.data && !first) return <Navigate to={from} replace />;
  return (
    <AuthPage title={first ? "Set Up Indifit" : "Create An Account"}>
      <Loaded query={setup}>
        {({ methods, registration }) => {
          if (first && session.status === "signed-in") return <ClaimForm from={from} />;
          if (!methods.includes("password") || (registration === "off" && !first)) {
            return <p>This server does not take new accounts here. Ask its administrator.</p>;
          }
          return <RegisterForm first={first} from={from} />;
        }}
      </Loaded>
      {first ? null : (
        <p className="text-sm">
          <Link to={path.signIn} state={{ from }} className="link">
            Sign In Instead
          </Link>
        </p>
      )}
    </AuthPage>
  );
}
