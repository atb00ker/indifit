import notFoundIllustration from "@web/assets/images/page-not-found.svg";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { CenteredPage } from "@web/components/Layout/CenteredPage";
import { PageTitle } from "@web/components/Layout/PageTitle";
import path from "@web/routes/path";

/** `subject` is what is missing. A product, for example, can be hidden by a moderator. */
export default function NotFoundPage({ subject = "Page" }: { subject?: string }) {
  return (
    <CenteredPage>
      <PageTitle page={`${subject} Not Found`} />
      <img src={notFoundIllustration} alt="" className="mx-auto mb-6 h-56 w-auto" />
      <h1 className="page-title">{subject} Not Found</h1>
      <p className="mt-3 text-muted">It does not exist or is not public any more.</p>
      <ButtonLink to={path.home} variant="primary" className="mt-6">
        Search For A Food
      </ButtonLink>
    </CenteredPage>
  );
}
