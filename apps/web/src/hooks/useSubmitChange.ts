import type { Change, Submission } from "@indifit/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { submitChange } from "@web/api/routes/contributions";

/** Sends a change. It is public at once for trusted people, and waits for review for others. */
export function useSubmitChange(onSent: (submission: Submission) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) => submitChange(change),
    onSuccess: (submission) => {
      for (const key of ["submissions", "products", "reports"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      onSent(submission);
    },
  });
}
