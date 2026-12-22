import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { Button } from "@web/components/Button/Button";
import { Modal } from "@web/components/Dialog/Modal";
import { TextArea } from "@web/components/Form/Field";
import { Alert } from "@web/components/Status/Notice";
import { type ReactNode, useId, useState } from "react";

type ReasonDialogProps = {
  title: string;
  /** What happens, in a sentence. */
  children: ReactNode;
  confirm: string;
  /** The label of the text to enter. Without it, the dialog only asks for a confirmation. */
  reason?: string;
  run: (reason: string) => Promise<unknown>;
  onDone: () => void;
  onClose: () => void;
};

/** Asks before an action that others notice, with a reason where one is published. */
export function ReasonDialog({
  title,
  children,
  confirm,
  reason,
  run,
  onDone,
  onClose,
}: ReasonDialogProps) {
  const form = useId();
  const [text, setText] = useState("");
  const action = useMutation({ mutationFn: run, onSuccess: onDone });
  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={action.isPending}
      footer={
        <>
          <Button onClick={onClose} disabled={action.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={form} variant="danger" busy={action.isPending}>
            {confirm}
          </Button>
        </>
      }
    >
      <form
        id={form}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          action.mutate(text.trim());
        }}
      >
        <p>{children}</p>
        {reason ? (
          <TextArea
            label={reason}
            required
            maxLength={1000}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        ) : null}
        <Alert>{action.isError ? errorMessage(action.error) : null}</Alert>
      </form>
    </Modal>
  );
}
