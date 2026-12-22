import type { Change, Submission } from "@indifit/contracts";
import { Button } from "@web/components/Button/Button";
import { ChangeError, refusedField } from "@web/components/Contribute/ChangeError";
import { Modal } from "@web/components/Dialog/Modal";
import { TextArea, TextField } from "@web/components/Form/Field";
import { useSubmitChange } from "@web/hooks/useSubmitChange";
import { useId, useState } from "react";

const TEXT = {
  listing: {
    title: "Add A Shop Link",
    field: "url",
    label: "Address Of The Product Page",
    hint: "Amazon.in, BigBasket, Blinkit, Flipkart, JioMart or Zepto. It must be the same pack size.",
  },
  problem: {
    title: "Report A Problem",
    field: "message",
    label: "What Is Wrong",
    hint: "For example a wrong shop link, a report about an old recipe, or the same product twice.",
  },
} as const;

type LineDialogProps = {
  type: keyof typeof TEXT;
  productId: string;
  productName: string;
  onSent: (submission: Submission) => void;
  onClose: () => void;
};

/** Sends a change that is one text, the page of a shop or a problem. */
export function LineDialog({ type, productId, productName, onSent, onClose }: LineDialogProps) {
  const form = useId();
  const [text, setText] = useState("");
  const send = useSubmitChange(onSent);
  const { title, field, label, hint } = TEXT[type];
  const change = (): Change =>
    type === "listing"
      ? { type, productId, url: text.trim() }
      : { type, productId, message: text.trim() };
  const common = {
    label,
    hint,
    required: true,
    value: text,
    error: refusedField(send.error)[field],
    onChange: (event: { target: { value: string } }) => setText(event.target.value),
  };
  return (
    <Modal
      title={title}
      subtitle={productName}
      onClose={onClose}
      busy={send.isPending}
      dirty={text !== ""}
      footer={
        <>
          <Button onClick={onClose} disabled={send.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={form} variant="primary" busy={send.isPending}>
            Submit For Review
          </Button>
        </>
      }
    >
      <form
        id={form}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          send.mutate(change());
        }}
      >
        <ChangeError error={send.error} fields={[field]} />
        {type === "listing" ? (
          <TextField type="url" placeholder="https://" {...common} />
        ) : (
          <TextArea maxLength={1000} {...common} />
        )}
      </form>
    </Modal>
  );
}
