import genericErrorIllustration from "@web/assets/images/generic-error.svg";
import { Button } from "@web/components/Button/Button";
import { CenteredPage } from "@web/components/Layout/CenteredPage";
import path from "@web/routes/path";

export function ErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <CenteredPage>
      <img src={genericErrorIllustration} alt="" className="mx-auto mb-6 h-48 w-auto" />
      <h1 className="page-title">Something Went Wrong</h1>
      <p className="mt-3 text-muted">An unexpected error stopped this page.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button onClick={onRetry} variant="primary">
          Try Again
        </Button>
        {/* A full load: moving to another page alone would keep this view open. */}
        <Button onClick={() => window.location.assign(path.home)}>Go Home</Button>
      </div>
    </CenteredPage>
  );
}
