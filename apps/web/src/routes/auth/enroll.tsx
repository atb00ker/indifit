import { newPasswordSchema } from "@indifit/contracts";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { enroll } from "@web/api/routes/password";
import { Button } from "@web/components/Button/Button";
import { TextField } from "@web/components/Form/Field";
import { Alert } from "@web/components/Status/Notice";
import { AuthPage, useFinish } from "@web/routes/auth/frame";
import path from "@web/routes/path";
import { useEffect, useState } from "react";

/** Sets the first password of an invited person, or a new one after a reset. */
export default function EnrollPage() {
  const finish = useFinish();
  const [token] = useState(() => window.location.hash.slice(1));
  const [problem, setProblem] = useState<string>();
  const send = useMutation({
    mutationFn: (password: string) => enroll(token, password),
    onSuccess: (response) => finish(response, path.home),
  });
  // The token leaves the address bar and the history.
  useEffect(() => {
    window.history.replaceState(window.history.state, "", path.enroll);
  }, []);

  if (!token) {
    return (
      <AuthPage title="Set Your Password">
        <p>Open the whole link you got. Ask the administrator for a new one if it is lost.</p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Set Your Password">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const password = String(new FormData(event.currentTarget).get("password"));
          const checked = newPasswordSchema.safeParse(password);
          setProblem(checked.success ? undefined : checked.error.issues[0]?.message);
          if (checked.success) send.mutate(password);
        }}
      >
        <TextField
          label="New Password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="new-password"
          hint="At least 12 characters. It never leaves this device."
          error={problem}
        />
        <Alert>{send.isError ? errorMessage(send.error) : null}</Alert>
        <Button type="submit" variant="primary" className="w-full" busy={send.isPending}>
          Set Password
        </Button>
      </form>
    </AuthPage>
  );
}
