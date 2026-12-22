import { ApiError, errorMessage } from "@web/api/client";
import { Alert } from "@web/components/Status/Notice";
import { productPath } from "@web/routes/path";
import { Link } from "react-router-dom";

/** Why a change was refused, unless the form shows it beside one of its `fields`. */
export function ChangeError({ error, fields }: { error: unknown; fields: readonly string[] }) {
  if (!error) return null;
  if (!(error instanceof ApiError)) return <Alert>{errorMessage(error)}</Alert>;
  if (error.field && fields.includes(error.field)) return null;
  const { productId } = error.details;
  return (
    <Alert>
      {error.message}{" "}
      {error.code === "BARCODE_TAKEN" && typeof productId === "string" ? (
        <Link to={productPath(productId)} className="font-semibold underline">
          Open That Product
        </Link>
      ) : null}
    </Alert>
  );
}

/** The server's message for each field it refused. */
export function refusedField(error: unknown): Record<string, string> {
  return error instanceof ApiError && error.field ? { [error.field]: error.message } : {};
}
