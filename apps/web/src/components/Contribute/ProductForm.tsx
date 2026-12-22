import type { Nutrient } from "@indifit/contracts";
import { useQuery } from "@tanstack/react-query";
import { categoriesQuery, nutrientsQuery } from "@web/api/routes/catalog";
import { PhotoField } from "@web/components/Contribute/PhotoField";
import { Choice } from "@web/components/Form/Choice";
import { SelectField, TextArea, TextField } from "@web/components/Form/Field";
import { Alert, WaitNotice } from "@web/components/Status/Notice";
import type { Draft, FormErrors } from "@web/products/draft";
import { label } from "@web/products/format";
import path from "@web/routes/path";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** The fields whose errors the form shows itself. */
export const PRODUCT_FIELDS = [
  "kind",
  "category",
  "name",
  "brand",
  "quantity",
  "barcode",
  "description",
  "aliases",
  "ingredients",
  "allergens",
  "serving",
  "nutrition.amounts",
  "photoId",
] as const;

const KINDS = [
  ["packaged", "Packaged"],
  ["fresh", "Fresh"],
] as const;

const BASES = [
  ["g", "Per 100 g"],
  ["ml", "Per 100 ml"],
] as const;

/** On every label. The rest is one click away. */
const COMMON = [
  "energy",
  "protein",
  "carbohydrate",
  "sugars",
  "fat",
  "saturated-fat",
  "sodium",
  "fibre",
];

type ProductFormProps = {
  draft: Draft;
  errors: FormErrors;
  onChange: (values: Partial<Draft>) => void;
  onBusy: (busy: boolean) => void;
  /** Fields above the details. */
  children?: ReactNode;
};

export function ProductForm({ draft, errors, onChange, onBusy, children }: ProductFormProps) {
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { data: nutrients = [] } = useQuery(nutrientsQuery);
  const packaged = draft.kind === "packaged";

  const text = (field: keyof Draft & keyof FormErrors) => ({
    value: String(draft[field] ?? ""),
    error: errors[field],
    onChange: (event: { target: { value: string } }) => onChange({ [field]: event.target.value }),
  });
  const amount = ({ nutrient, unit }: Nutrient) => (
    <TextField
      key={nutrient}
      label={`${label(nutrient)}, ${unit === "ug" ? "µg" : unit}`}
      inputMode="decimal"
      autoComplete="off"
      value={draft.amounts[nutrient] ?? ""}
      error={errors[`amount.${nutrient}`]}
      onChange={(event) =>
        onChange({ amounts: { ...draft.amounts, [nutrient]: event.target.value } })
      }
    />
  );
  const common = nutrients.filter(({ nutrient }) => COMMON.includes(nutrient));
  const more = nutrients.filter(({ nutrient }) => !COMMON.includes(nutrient));

  return (
    <div className="grid gap-6 md:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="space-y-4">
        <h3 className="text-lg">Photo</h3>
        <PhotoField
          photoId={draft.photoId}
          onChange={(photoId) => onChange({ photoId })}
          onBusy={onBusy}
        />
        <Alert>{errors.photoId}</Alert>
        <WaitNotice>
          Others see this after a moderator approves it. By sending it you share the facts under{" "}
          <Link to={path.sources} target="_blank" className="link">
            ODbL 1.0
          </Link>{" "}
          and your photo under CC BY-SA 4.0.
        </WaitNotice>
      </div>

      <div className="space-y-6">
        {children}
        <section className="space-y-4">
          <h3 className="text-lg">Details</h3>
          <Choice
            label="Kind"
            options={KINDS}
            value={draft.kind as "packaged" | "fresh"}
            onChange={(kind) => onChange({ kind })}
          />
          <Alert>{errors.kind}</Alert>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-6">
            <TextField
              label="Product Name"
              required
              maxLength={200}
              className={`col-span-2 ${packaged ? "sm:col-span-4" : "sm:col-span-6"}`}
              {...text("name")}
            />
            {packaged ? (
              <TextField label="Brand" maxLength={100} className="col-span-2" {...text("brand")} />
            ) : null}
            <TextField
              label="Pack Size"
              placeholder="70 g"
              maxLength={60}
              className="sm:col-span-2"
              {...text("quantity")}
            />
            {packaged ? (
              <TextField
                label="Barcode"
                inputMode="numeric"
                autoComplete="off"
                className="sm:col-span-2"
                {...text("barcode")}
              />
            ) : null}
            <SelectField label="Category" className="col-span-2" {...text("category")}>
              <option value="">Choose</option>
              {categories.map(({ category }) => (
                <option key={category} value={category}>
                  {label(category)}
                </option>
              ))}
            </SelectField>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-lg">Ingredients</h3>
          <TextArea
            label="Ingredients, As Printed"
            maxLength={5000}
            rows={4}
            {...text("ingredients")}
          />
          <TextField
            label="Allergens, With Commas Between"
            placeholder="Wheat, Milk"
            {...text("allergens")}
          />
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg">Nutrition</h3>
            <Choice
              label="Amounts"
              hideLabel
              options={BASES}
              value={draft.basis as "g" | "ml"}
              onChange={(basis) => onChange({ basis })}
            />
          </div>
          <p className="text-sm text-muted">
            Leave a field empty when the pack does not say. Empty means unknown, not zero.
          </p>
          <Alert>{errors["nutrition.amounts"]}</Alert>
          <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
            {common.map(amount)}
            <TextField
              label={`One Serving, ${draft.basis}`}
              inputMode="decimal"
              autoComplete="off"
              {...text("serving")}
            />
          </div>
          <details>
            <summary className="link inline-flex min-h-11 items-center">More Nutrients</summary>
            <div className="mt-2 grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
              {more.map(amount)}
            </div>
          </details>
        </section>

        <section className="space-y-4">
          <h3 className="text-lg">Help Others Find It</h3>
          <TextField
            label="Other Names, With Commas Between"
            placeholder={packaged ? "" : "Aam, Mamidi"}
            {...text("aliases")}
          />
          <TextArea label="Description" maxLength={2000} rows={2} {...text("description")} />
        </section>
      </div>
    </div>
  );
}
