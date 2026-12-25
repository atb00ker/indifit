// Zod schemas for the API contracts. The Rust structs in `packages/contracts/src/` are the source
// of truth: `make contracts` regenerates the types in `ts/generated/`, and each schema below must
// satisfy its generated type, so drift fails `pnpm type-check`.

import type { CategoryCount } from "@contracts/generated/CategoryCount";
import type { Change } from "@contracts/generated/Change";
import type { Contributor } from "@contracts/generated/Contributor";
import type { DailyShare } from "@contracts/generated/DailyShare";
import type { DataSource } from "@contracts/generated/DataSource";
import type { ErrorResponse } from "@contracts/generated/ErrorResponse";
import type { Evidence } from "@contracts/generated/Evidence";
import type { Guidance } from "@contracts/generated/Guidance";
import type { HealthResponse } from "@contracts/generated/HealthResponse";
import type { Listing } from "@contracts/generated/Listing";
import type { MatchRequest } from "@contracts/generated/MatchRequest";
import type { MatchResponse } from "@contracts/generated/MatchResponse";
import type { Nutrient } from "@contracts/generated/Nutrient";
import type { NutrientLevel } from "@contracts/generated/NutrientLevel";
import type { Nutrition } from "@contracts/generated/Nutrition";
import type { Person } from "@contracts/generated/Person";
import type { PhotoResponse } from "@contracts/generated/PhotoResponse";
import type { ProductDetails } from "@contracts/generated/ProductDetails";
import type { ProductResponse } from "@contracts/generated/ProductResponse";
import type { ProductRevision } from "@contracts/generated/ProductRevision";
import type { ProductSummary } from "@contracts/generated/ProductSummary";
import type { ReadyResponse } from "@contracts/generated/ReadyResponse";
import type { RecordOrigin } from "@contracts/generated/RecordOrigin";
import type { Report } from "@contracts/generated/Report";
import type { ReportDraft } from "@contracts/generated/ReportDraft";
import type { ReportEntry } from "@contracts/generated/ReportEntry";
import type { RootResponse } from "@contracts/generated/RootResponse";
import type { Submission } from "@contracts/generated/Submission";
import type { Tally } from "@contracts/generated/Tally";
import { z } from "zod";

export type { ApproveRequest } from "@contracts/generated/ApproveRequest";
export type { CategoryCount } from "@contracts/generated/CategoryCount";
export type { Change } from "@contracts/generated/Change";
export type { Contributor } from "@contracts/generated/Contributor";
export type { DailyShare } from "@contracts/generated/DailyShare";
export type { DataSource } from "@contracts/generated/DataSource";
export type { DetailsResponse } from "@contracts/generated/DetailsResponse";
export type { ErrorResponse } from "@contracts/generated/ErrorResponse";
export type { Evidence } from "@contracts/generated/Evidence";
export type { Guidance } from "@contracts/generated/Guidance";
export type { HealthResponse } from "@contracts/generated/HealthResponse";
export type { Listing } from "@contracts/generated/Listing";
export type { ListResponse } from "@contracts/generated/ListResponse";
export type { MatchRequest } from "@contracts/generated/MatchRequest";
export type { MatchResponse } from "@contracts/generated/MatchResponse";
export type { Nutrient } from "@contracts/generated/Nutrient";
export type { NutrientLevel } from "@contracts/generated/NutrientLevel";
export type { Nutrition } from "@contracts/generated/Nutrition";
export type { OutdateRequest } from "@contracts/generated/OutdateRequest";
export type { Person } from "@contracts/generated/Person";
export type { PhotoResponse } from "@contracts/generated/PhotoResponse";
export type { ProductDetails } from "@contracts/generated/ProductDetails";
export type { ProductResponse } from "@contracts/generated/ProductResponse";
export type { ProductRevision } from "@contracts/generated/ProductRevision";
export type { ProductSummary } from "@contracts/generated/ProductSummary";
export type { ReadyResponse } from "@contracts/generated/ReadyResponse";
export type { ReasonRequest } from "@contracts/generated/ReasonRequest";
export type { RecordOrigin } from "@contracts/generated/RecordOrigin";
export type { RejectRequest } from "@contracts/generated/RejectRequest";
export type { Report } from "@contracts/generated/Report";
export type { ReportDraft } from "@contracts/generated/ReportDraft";
export type { ReportEntry } from "@contracts/generated/ReportEntry";
export type { RootResponse } from "@contracts/generated/RootResponse";
export type { Submission } from "@contracts/generated/Submission";
export type { Tally } from "@contracts/generated/Tally";
export type { TrustRequest } from "@contracts/generated/TrustRequest";

export {
  authRoutes,
  bindToServer,
  type EnrollmentResponse,
  enrollmentBodySchema,
  hasRole,
  type InviteUserRequest,
  newPasswordSchema,
  type OidcProviderResponse,
  oidcSessionRequestSchema,
  opaqueEnrollStartBodySchema,
  opaqueLoginStartBodySchema,
  opaquePasswordStartBodySchema,
  opaqueRegisterStartBodySchema,
  retryAfterSecs,
  type SessionResponse,
  type SetupStatusResponse,
  type SignInResponse,
  sessionListBodySchema,
  setupStatusBodySchema,
  signInBodySchema,
  type UpdateUserRequest,
  USER_ROLES,
  type UserResponse,
  type UserRole,
  userBodySchema,
  userListBodySchema,
} from "@rsauth/contracts";

export const REQUEST_ID_HEADER = "X-Request-Id";

export const rootResponseSchema = z.object({
  status: z.string(),
}) satisfies z.ZodType<RootResponse>;

export const healthResponseSchema = z.object({
  status: z.string(),
}) satisfies z.ZodType<HealthResponse>;

export const readyResponseSchema = z.object({
  status: z.string(),
  database: z.string(),
}) satisfies z.ZodType<ReadyResponse>;

export const errorResponseSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  field: z.string().optional(),
  details: z.record(z.string(), z.json()).optional(),
  requestId: z.string().optional(),
}) satisfies z.ZodType<ErrorResponse>;

const id = z.uuid();
const timestamp = z.iso.datetime();
const day = z.iso.date();
const count = z.number().int().nonnegative();

export const nutritionSchema = z.object({
  basis: z.string(),
  amounts: z.record(z.string(), z.number()),
}) satisfies z.ZodType<Nutrition>;

export const productDetailsSchema = z.object({
  kind: z.string(),
  category: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  quantity: z.string().nullable(),
  barcode: z.string().nullable(),
  description: z.string().nullable(),
  aliases: z.array(z.string()),
  ingredients: z.string().nullable(),
  allergens: z.array(z.string()),
  nutrition: nutritionSchema.nullable(),
  serving: z.number().nullable(),
  photoId: id.nullable(),
}) satisfies z.ZodType<ProductDetails>;

export const recordOriginSchema = z.object({
  source: z.string(),
  reference: z.string().nullable(),
  url: z.string().nullable(),
  updatedAt: timestamp.nullable(),
}) satisfies z.ZodType<RecordOrigin>;

export const tallySchema = z.object({
  positive: count,
  negative: count,
  mixed: count,
  neutral: count,
}) satisfies z.ZodType<Tally>;

export const evidenceSchema = z.object({
  standing: z.string(),
  tests: tallySchema,
  news: tallySchema,
  outdated: count,
}) satisfies z.ZodType<Evidence>;

export const productSummarySchema = z.object({
  id,
  kind: z.string(),
  category: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  quantity: z.string().nullable(),
  barcode: z.string().nullable(),
  photoId: id.nullable(),
  imageUrl: z.string().nullable(),
  nutrition: nutritionSchema.nullable(),
  source: z.string(),
  evidence: evidenceSchema,
}) satisfies z.ZodType<ProductSummary>;

export const nutrientLevelSchema = z.object({
  nutrient: z.string(),
  level: z.string(),
}) satisfies z.ZodType<NutrientLevel>;

export const dailyShareSchema = z.object({
  nutrient: z.string(),
  reference: z.number(),
  percent: z.number(),
  servingPercent: z.number().nullable(),
}) satisfies z.ZodType<DailyShare>;

export const guidanceSchema = z.object({
  levels: z.array(nutrientLevelSchema),
  dailyShares: z.array(dailyShareSchema),
}) satisfies z.ZodType<Guidance>;

export const reportSchema = z.object({
  id,
  kind: z.string(),
  verdict: z.string(),
  title: z.string(),
  summary: z.string(),
  publisher: z.string(),
  testedBy: z.string().nullable(),
  sample: z.string().nullable(),
  url: z.string(),
  publishedOn: day,
  outdated: z.string().nullable(),
}) satisfies z.ZodType<Report>;

export const listingSchema = z.object({
  id,
  retailer: z.string(),
  url: z.string(),
}) satisfies z.ZodType<Listing>;

export const productResponseSchema = z.object({
  id,
  revision: z.number().int(),
  details: productDetailsSchema,
  origin: recordOriginSchema,
  imageUrl: z.string().nullable(),
  guidance: guidanceSchema,
  evidence: evidenceSchema,
  reports: z.array(reportSchema),
  listings: z.array(listingSchema),
  updatedAt: timestamp,
  correctedAt: timestamp.nullable(),
}) satisfies z.ZodType<ProductResponse>;

export const productRevisionSchema = z.object({
  revision: z.number().int(),
  details: productDetailsSchema,
  replacedAt: timestamp,
  reason: z.string(),
}) satisfies z.ZodType<ProductRevision>;

export const reportEntrySchema = z.object({
  report: reportSchema,
  productId: id,
  productName: z.string(),
  productBrand: z.string().nullable(),
}) satisfies z.ZodType<ReportEntry>;

export const categoryCountSchema = z.object({
  category: z.string(),
  products: count,
}) satisfies z.ZodType<CategoryCount>;

export const nutrientSchema = z.object({
  nutrient: z.string(),
  unit: z.string(),
  isMacro: z.boolean(),
}) satisfies z.ZodType<Nutrient>;

export const dataSourceSchema = z.object({
  source: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  license: z.string(),
  licenseUrl: z.string(),
  credit: z.string(),
}) satisfies z.ZodType<DataSource>;

export const matchRequestSchema = z.object({
  url: z.string(),
  title: z.string().nullable(),
  barcode: z.string().nullable(),
}) satisfies z.ZodType<MatchRequest>;

export const matchResponseSchema = z.object({
  confidence: z.string(),
  retailer: z.string(),
  url: z.string(),
  products: z.array(productSummarySchema),
}) satisfies z.ZodType<MatchResponse>;

export const reportDraftSchema = z.object({
  productId: id,
  kind: z.string(),
  verdict: z.string(),
  title: z.string(),
  summary: z.string(),
  publisher: z.string(),
  testedBy: z.string().nullable(),
  sample: z.string().nullable(),
  url: z.string(),
  publishedOn: day,
}) satisfies z.ZodType<ReportDraft>;

export const changeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("product"), details: productDetailsSchema }),
  z.object({
    type: z.literal("correction"),
    productId: id,
    revision: z.number().int(),
    details: productDetailsSchema,
    reason: z.string(),
  }),
  z.object({ type: z.literal("report"), report: reportDraftSchema }),
  z.object({ type: z.literal("listing"), productId: id, url: z.string() }),
  z.object({ type: z.literal("problem"), productId: id, message: z.string() }),
]) satisfies z.ZodType<Change>;

export const personSchema = z.object({
  id,
  name: z.string(),
}) satisfies z.ZodType<Person>;

export const submissionSchema = z.object({
  id,
  author: personSchema.nullable(),
  change: changeSchema,
  status: z.string(),
  productId: id.nullable(),
  productName: z.string().nullable(),
  note: z.string().nullable(),
  automatic: z.boolean(),
  createdAt: timestamp,
  decidedAt: timestamp.nullable(),
}) satisfies z.ZodType<Submission>;

export const contributorSchema = z.object({
  person: personSchema,
  trusted: z.boolean(),
  approved: count,
  rejected: count,
  pending: count,
}) satisfies z.ZodType<Contributor>;

export const photoResponseSchema = z.object({
  id,
}) satisfies z.ZodType<PhotoResponse>;

/** `{ items, total }` list envelope around `item`. */
export function listResponseSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    total: count,
  });
}

/** `{ data }` details envelope around `data`. Pass `schema.nullable()` when absence is valid. */
export function detailsResponseSchema<T extends z.ZodType>(data: T) {
  return z.object({ data });
}
