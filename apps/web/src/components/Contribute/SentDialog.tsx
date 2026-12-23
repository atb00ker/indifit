import type { Submission } from "@indifit/contracts";
import { Button } from "@indifit/ui";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { Modal } from "@web/components/Dialog/Modal";
import path from "@web/routes/path";

/** Says what happened to a change that was sent. */
export function SentDialog({
  submission,
  onClose,
}: {
  submission: Submission;
  onClose: () => void;
}) {
  const published = submission.status === "approved";
  return (
    <Modal
      title={published ? "Published" : "Sent For Review"}
      onClose={onClose}
      footer={
        <>
          {published ? null : <ButtonLink to={path.contribute}>My Submissions</ButtonLink>}
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <p>
        {published
          ? "Thank you. Your change is public now."
          : "Thank you. Nobody else sees it until a moderator approves it. You can follow it and take it back under My Submissions."}
      </p>
    </Modal>
  );
}
