import type { ProductResponse, Submission } from "@indifit/contracts";
import { Button } from "@web/components/Button/Button";
import { ChangeError, refusedField } from "@web/components/Contribute/ChangeError";
import { Modal } from "@web/components/Dialog/Modal";
import { Choice } from "@web/components/Form/Choice";
import { TextArea, TextField } from "@web/components/Form/Field";
import { WaitNotice } from "@web/components/Status/Notice";
import { useSubmitChange } from "@web/hooks/useSubmitChange";
import { type FormEvent, useId, useState } from "react";

const RESULTS = [
  ["positive", "Pass"],
  ["negative", "Fail"],
  ["mixed", "Mixed"],
  ["neutral", "No Verdict"],
  ["news", "News Only"],
] as const;
type Result = (typeof RESULTS)[number][0];

const NEWS_TONES = [
  ["negative", "Bad News"],
  ["positive", "Good News"],
  ["neutral", "Neither"],
] as const;

const FIELDS = ["url", "title", "summary", "publisher", "testedBy", "sample", "publishedOn"];

/** Adds a test or a news item with the address of its source. */
export function ReportDialog({
  product,
  onSent,
  onClose,
}: {
  product: ProductResponse;
  onSent: (submission: Submission) => void;
  onClose: () => void;
}) {
  const form = useId();
  const [result, setResult] = useState<Result>();
  const [tone, setTone] = useState<(typeof NEWS_TONES)[number][0]>("neutral");
  const [missing, setMissing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const send = useSubmitChange(onSent);
  const errors = refusedField(send.error);
  const news = result === "news";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMissing(!result);
    if (!result) return;
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name) ?? "").trim();
    send.mutate({
      type: "report",
      report: {
        productId: product.id,
        kind: news ? "news" : "test",
        verdict: news ? tone : result,
        title: text("title"),
        summary: text("summary"),
        publisher: text("publisher"),
        // Most laboratories publish their own tests.
        testedBy: news ? null : text("testedBy") || text("publisher"),
        sample: text("sample") || null,
        url: text("url"),
        publishedOn: text("publishedOn"),
      },
    });
  };

  return (
    <Modal
      title="Add A Report"
      subtitle={[product.details.name, product.details.quantity].filter(Boolean).join(", ")}
      onClose={onClose}
      busy={send.isPending}
      dirty={dirty}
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
      <form id={form} className="space-y-4" onSubmit={submit} onChange={() => setDirty(true)}>
        <ChangeError error={send.error} fields={FIELDS} />
        <TextField
          label="Link To The Original Report"
          name="url"
          type="url"
          required
          placeholder="https://"
          pattern="https://.*"
          title="An address that starts with https://"
          error={errors.url}
        />
        <Choice
          label="Result, As The Source Gives It"
          options={RESULTS}
          value={result as Result}
          onChange={(value) => {
            setResult(value);
            setMissing(false);
          }}
        />
        {missing ? (
          <p role="alert" className="text-sm text-fail">
            Choose the result.
          </p>
        ) : null}
        {news ? (
          <Choice label="For This Product" options={NEWS_TONES} value={tone} onChange={setTone} />
        ) : null}
        <TextField
          label="Finding, In One Line"
          name="title"
          required
          maxLength={200}
          placeholder="Sodium above the label claim"
          error={errors.title}
        />
        <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
          <TextField
            label="Who Published It"
            name="publisher"
            required
            maxLength={200}
            error={errors.publisher}
          />
          <TextField
            label="Published On"
            name="publishedOn"
            type="date"
            required
            max={new Date().toISOString().slice(0, 10)}
            error={errors.publishedOn}
          />
          {news ? null : (
            <TextField
              label="Who Tested It, If Somebody Else"
              name="testedBy"
              maxLength={200}
              error={errors.testedBy}
            />
          )}
          <TextField
            label="Tested Batch Or Pack, If Stated"
            name="sample"
            maxLength={200}
            error={errors.sample}
          />
        </div>
        <TextArea
          label="What The Source Says"
          name="summary"
          required
          maxLength={2000}
          error={errors.summary}
        />
        <WaitNotice label="Review">A moderator checks the link before others see this.</WaitNotice>
      </form>
    </Modal>
  );
}
