import { newPasswordSchema } from "@indifit/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@web/api/client";
import {
  rename,
  revokeOtherSessions,
  revokeSession,
  sessionsQuery,
  setupQuery,
} from "@web/api/routes/accounts";
import { changePassword } from "@web/api/routes/password";
import { useSignOut, useUpdateUser, useUser } from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { Choice } from "@web/components/Form/Choice";
import { TextField } from "@web/components/Form/Field";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert } from "@web/components/Status/Notice";
import { formatDay } from "@web/products/format";
import { applyTheme, readTheme } from "@web/theme";
import { type FormEvent, type ReactNode, useState } from "react";

const THEMES = [
  ["system", "As The Device"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel space-y-4 p-4">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Appearance() {
  const [theme, setTheme] = useState(readTheme);
  return (
    <Section title="Appearance">
      <Choice
        label="Theme On This Device"
        options={THEMES}
        value={theme}
        onChange={(next) => {
          applyTheme(next);
          setTheme(next);
        }}
      />
    </Section>
  );
}

function Name() {
  const user = useUser();
  const update = useUpdateUser();
  const save = useMutation({ mutationFn: rename, onSuccess: update });
  return (
    <Section title="Name">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(String(new FormData(event.currentTarget).get("name")).trim());
        }}
      >
        <TextField
          label="Your Name, Which Moderators See"
          name="name"
          required
          maxLength={80}
          autoComplete="name"
          defaultValue={user?.displayName}
        />
        <Alert>{save.isError ? errorMessage(save.error) : null}</Alert>
        <Button type="submit" busy={save.isPending}>
          Save Name
        </Button>
        <span role="status" className="ml-3 text-sm text-pass">
          {save.isSuccess ? "Saved" : ""}
        </span>
      </form>
    </Section>
  );
}

function Password() {
  const user = useUser();
  const client = useQueryClient();
  const [problem, setProblem] = useState<string>();
  const change = useMutation({
    mutationFn: (values: { current: string; next: string }) =>
      changePassword(values.current, values.next),
    onSuccess: () => client.invalidateQueries({ queryKey: sessionsQuery.queryKey }),
  });
  const wrong = change.error instanceof ApiError && change.error.field === "current";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const next = String(values.get("next"));
    const checked = newPasswordSchema.safeParse(next);
    setProblem(checked.success ? undefined : checked.error.issues[0]?.message);
    if (!checked.success) return;
    const current = String(values.get("current"));
    change.mutate({ current, next }, { onSuccess: () => form.reset() });
  };

  return (
    <Section title="Password">
      <form className="space-y-4" onSubmit={submit}>
        <input type="hidden" name="username" autoComplete="username" value={user?.username} />
        <TextField
          label="Current Password"
          name="current"
          type="password"
          required
          autoComplete="current-password"
          error={wrong ? errorMessage(change.error) : undefined}
        />
        <TextField
          label="New Password"
          name="next"
          type="password"
          required
          autoComplete="new-password"
          hint="At least 12 characters. It never leaves this device."
          error={problem}
        />
        <Alert>{change.isError && !wrong ? errorMessage(change.error) : null}</Alert>
        <Button type="submit" busy={change.isPending}>
          Change Password
        </Button>
        <span role="status" className="ml-3 text-sm text-pass">
          {change.isSuccess ? "Changed. Your other devices are signed out." : ""}
        </span>
      </form>
    </Section>
  );
}

/** A browser and system from a user agent, as far as people need to tell their devices apart. */
function device(userAgent: string): string {
  const browser = /Edg|OPR|Firefox|Chrome|Safari/.exec(userAgent)?.[0];
  const system = /Android|iPhone|iPad|Windows|Mac OS|Linux/.exec(userAgent)?.[0];
  const names: Record<string, string> = { Edg: "Edge", OPR: "Opera", "Mac OS": "macOS" };
  const parts = [browser, system].filter((part) => part !== undefined);
  return parts.map((part) => names[part] ?? part).join(" On ") || "Unknown Device";
}

function Devices() {
  const client = useQueryClient();
  const signOut = useSignOut();
  const sessions = useQuery(sessionsQuery);
  const revoke = useMutation({
    mutationFn: (id: string | null) => (id ? revokeSession(id) : revokeOtherSessions()),
    onSuccess: () => client.invalidateQueries({ queryKey: sessionsQuery.queryKey }),
  });
  return (
    <Section title="Signed-In Devices">
      <Loaded query={sessions}>
        {(items) => (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {items.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1 basis-48">
                    <h3 className="flex flex-wrap items-center gap-2 text-base font-bold">
                      {device(session.userAgent)}
                      {session.current ? <Badge text="This Device" tone="plain" /> : null}
                    </h3>
                    <p className="text-sm text-muted">Last used {formatDay(session.lastUsedAt)}</p>
                  </div>
                  <Button
                    disabled={revoke.isPending}
                    onClick={() => (session.current ? void signOut() : revoke.mutate(session.id))}
                  >
                    Sign Out
                  </Button>
                </li>
              ))}
            </ul>
            {items.length > 1 ? (
              <Button variant="danger" busy={revoke.isPending} onClick={() => revoke.mutate(null)}>
                Sign Out Other Devices
              </Button>
            ) : null}
          </>
        )}
      </Loaded>
      <Alert>{revoke.isError ? errorMessage(revoke.error) : null}</Alert>
    </Section>
  );
}

export default function SettingsPage() {
  const { data: setup } = useQuery(setupQuery);
  return (
    <div className="page max-w-2xl space-y-5 pt-6">
      <PageTitle page="Settings" />
      <h1 className="page-title">Settings</h1>
      <Appearance />
      <Name />
      {setup?.methods.includes("password") ? <Password /> : null}
      <Devices />
    </div>
  );
}
