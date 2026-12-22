import type { ProductResponse, Submission } from "@indifit/contracts";
import { Button } from "@web/components/Button/Button";
import { ChangeError, refusedField } from "@web/components/Contribute/ChangeError";
import { PRODUCT_FIELDS, ProductForm } from "@web/components/Contribute/ProductForm";
import { Modal } from "@web/components/Dialog/Modal";
import { TextField } from "@web/components/Form/Field";
import { useSubmitChange } from "@web/hooks/useSubmitChange";
import { type Draft, EMPTY_DRAFT, type FormErrors, readDraft, toDraft } from "@web/products/draft";
import { useId, useState } from "react";

type ProductDialogProps = {
  /** The product to correct. Without it, the dialog adds one. */
  product?: ProductResponse;
  barcode?: string;
  onSent: (submission: Submission) => void;
  onClose: () => void;
};

/** Adds a product, or corrects one from the revision on the page. */
export function ProductDialog({ product, barcode = "", onSent, onClose }: ProductDialogProps) {
  const form = useId();
  const [initial] = useState<Draft>(() =>
    product ? toDraft(product.details) : { ...EMPTY_DRAFT, barcode }
  );
  const [draft, setDraft] = useState(initial);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [uploading, setUploading] = useState(false);
  const send = useSubmitChange(onSent);

  const submit = () => {
    const read = readDraft(draft);
    const problems: FormErrors = "errors" in read ? read.errors : {};
    if (product && !reason.trim()) problems.reason = "Say where the new facts come from.";
    setErrors(problems);
    if ("errors" in read || Object.keys(problems).length > 0) return;
    const { details } = read;
    send.mutate(
      product
        ? { type: "correction", productId: product.id, revision: product.revision, details, reason }
        : { type: "product", details }
    );
  };
  const shown = { ...refusedField(send.error), ...errors };

  return (
    <Modal
      wide
      title={product ? "Suggest A Fix" : "Add A Product"}
      subtitle={product?.details.name}
      onClose={onClose}
      busy={send.isPending}
      dirty={draft !== initial || reason !== ""}
      footer={
        <>
          <p role="status" className="mr-auto pl-2 text-sm text-fail">
            {Object.keys(shown).length > 0 ? "Check the marked fields." : ""}
          </p>
          <Button onClick={onClose} disabled={send.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={form}
            variant="primary"
            busy={send.isPending}
            disabled={uploading}
          >
            Submit For Review
          </Button>
        </>
      }
    >
      <form
        id={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <ProductForm
          draft={draft}
          errors={shown}
          onChange={(values) => setDraft((current) => ({ ...current, ...values }))}
          onBusy={setUploading}
        >
          <ChangeError error={send.error} fields={[...PRODUCT_FIELDS, "reason"]} />
          {product ? (
            <TextField
              label="Where The New Facts Come From"
              placeholder="The pack I bought in December 2026"
              maxLength={1000}
              value={reason}
              error={shown.reason}
              onChange={(event) => setReason(event.target.value)}
            />
          ) : null}
        </ProductForm>
      </form>
    </Modal>
  );
}
