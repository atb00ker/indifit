import {
  type EnrollmentResponse,
  USER_ROLES,
  type UserResponse,
  type UserRole,
} from "@indifit/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import {
  decideUser,
  inviteUser,
  resetUser,
  setupQuery,
  updateUser,
  usersQuery,
} from "@web/api/routes/accounts";
import { useUser } from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { Modal } from "@web/components/Dialog/Modal";
import { ReasonDialog } from "@web/components/Dialog/ReasonDialog";
import { SelectField, TextField } from "@web/components/Form/Field";
import { Menu } from "@web/components/Menu/Menu";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import type { useFilters } from "@web/hooks/useFilters";
import { formatDay, label } from "@web/products/format";
import path from "@web/routes/path";
import { useId, useState } from "react";

const ROLES = USER_ROLES.toReversed();

function InviteDialog({
  onInvited,
  onClose,
}: {
  onInvited: (enrollment: EnrollmentResponse) => void;
  onClose: () => void;
}) {
  const form = useId();
  const [dirty, setDirty] = useState(false);
  const invite = useMutation({ mutationFn: inviteUser, onSuccess: onInvited });
  return (
    <Modal
      title="Invite A Person"
      onClose={onClose}
      busy={invite.isPending}
      dirty={dirty}
      footer={
        <Button type="submit" form={form} variant="primary" busy={invite.isPending}>
          Create Invitation
        </Button>
      }
    >
      <form
        id={form}
        className="space-y-4"
        onChange={() => setDirty(true)}
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          invite.mutate({
            username: String(values.get("username")).trim(),
            displayName: String(values.get("displayName")).trim(),
            role: values.get("role") as UserRole,
          });
        }}
      >
        <TextField label="Name" name="displayName" required maxLength={80} />
        <TextField
          label="Username"
          name="username"
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9_]+"
          title="Letters, digits and underscores"
          autoComplete="off"
        />
        <SelectField label="Role" name="role" defaultValue="user">
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {label(role)}
            </option>
          ))}
        </SelectField>
        <Alert>{invite.isError ? errorMessage(invite.error) : null}</Alert>
      </form>
    </Modal>
  );
}

/** The link that sets a password. The server shows its token only once. */
function LinkDialog({
  enrollment,
  onClose,
}: {
  enrollment: EnrollmentResponse;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${path.enroll}#${enrollment.enrollment}`;
  return (
    <Modal
      title="Password Link"
      onClose={onClose}
      footer={
        <>
          <Button
            onClick={() => {
              // Without a clipboard the person copies from the field.
              void navigator.clipboard?.writeText(link).then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy Link"}
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p>
          Give this link to {enrollment.user.displayName} only. It sets the password once and works
          until {formatDay(enrollment.expiresAt)}. It is not shown again.
        </p>
        <TextField label="Link" readOnly value={link} onFocus={(event) => event.target.select()} />
      </div>
    </Modal>
  );
}

type Row = { user: UserResponse; self: boolean; passwords: boolean };

function Account({ user, self, passwords, onReset }: Row & { onReset: () => void }) {
  const client = useQueryClient();
  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => client.invalidateQueries({ queryKey: ["users"] }),
  });
  const { id, displayName, disabled, pending } = user;
  return (
    <li className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-52">
          <h2 className="flex flex-wrap items-center gap-2 text-base">
            {displayName}
            {self ? <Badge text="You" tone="plain" /> : null}
            {pending ? <Badge text="Waiting" tone="wait" /> : null}
            {disabled ? <Badge text="Disabled" tone="fail" /> : null}
          </h2>
          <p className="text-sm text-muted">
            {user.username} · Since {formatDay(user.createdAt)}
          </p>
        </div>
        {pending ? (
          <div className="flex gap-2">
            <Button
              variant="primary"
              disabled={change.isPending}
              onClick={() => change.mutate(() => decideUser(id, true))}
            >
              Approve
            </Button>
            <Button
              variant="danger"
              disabled={change.isPending}
              onClick={() => change.mutate(() => decideUser(id, false))}
            >
              Reject
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <select
              aria-label={`Role Of ${displayName}`}
              className="field w-44"
              value={user.role}
              disabled={self || change.isPending}
              onChange={(event) => {
                const role = event.target.value as UserRole;
                change.mutate(() => updateUser(id, { role }));
              }}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {label(role)}
                </option>
              ))}
            </select>
            {self ? (
              <span className="size-11" />
            ) : (
              <Menu label={`Actions For ${displayName}`}>
                {passwords ? (
                  <button type="button" className="menu-item" onClick={onReset}>
                    New Password Link
                  </button>
                ) : null}
                <button
                  type="button"
                  className="menu-item text-fail"
                  onClick={() => change.mutate(() => updateUser(id, { disabled: !disabled }))}
                >
                  {disabled ? "Enable Account" : "Disable Account"}
                </button>
              </Menu>
            )}
          </div>
        )}
      </div>
      <Alert>{change.isError ? errorMessage(change.error) : null}</Alert>
    </li>
  );
}

export function Accounts({ filters }: { filters: ReturnType<typeof useFilters> }) {
  const me = useUser();
  const client = useQueryClient();
  const users = useQuery(usersQuery(filters.page));
  const { data: setup } = useQuery(setupQuery);
  const passwords = setup?.methods.includes("password") ?? false;
  const [inviting, setInviting] = useState(false);
  const [resetting, setResetting] = useState<UserResponse>();
  const [enrollment, setEnrollment] = useState<EnrollmentResponse>();
  const show = (answer: EnrollmentResponse) => {
    setInviting(false);
    setEnrollment(answer);
    void client.invalidateQueries({ queryKey: ["users"] });
  };
  return (
    <section aria-label="Accounts" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          Contributors send changes, moderators review them, and administrators manage people. A
          change here signs the person out.
        </p>
        {passwords ? <Button onClick={() => setInviting(true)}>Invite A Person</Button> : null}
      </div>
      <div className="panel">
        <Loaded query={users}>
          {({ items, total }) => (
            <>
              <ul className="divide-y divide-line">
                {items.map((user) => (
                  <Account
                    key={user.id}
                    user={user}
                    self={user.id === me?.id}
                    passwords={passwords}
                    onReset={() => setResetting(user)}
                  />
                ))}
              </ul>
              <Pages page={filters.page} total={total} onChange={filters.goTo} />
            </>
          )}
        </Loaded>
      </div>
      {inviting ? <InviteDialog onInvited={show} onClose={() => setInviting(false)} /> : null}
      {resetting ? (
        <ReasonDialog
          title="New Password Link"
          confirm="Create Link"
          run={async () => show(await resetUser(resetting.id))}
          onDone={() => setResetting(undefined)}
          onClose={() => setResetting(undefined)}
        >
          The password of {resetting.displayName} stops working now, and every device is signed out.
        </ReasonDialog>
      ) : null}
      {enrollment ? (
        <LinkDialog enrollment={enrollment} onClose={() => setEnrollment(undefined)} />
      ) : null}
    </section>
  );
}
