import {
  categoryCountSchema,
  dataSourceSchema,
  detailsResponseSchema,
  listResponseSchema,
  nutrientSchema,
  productResponseSchema,
  productRevisionSchema,
  productSummarySchema,
  reportEntrySchema,
} from "@indifit/contracts";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@web/api/client";
import API from "@web/api/endpoints";

/** Entries on one page of a list. */
export const PAGE_SIZE = 20;

const productsSchema = listResponseSchema(productSummarySchema);
const productSchema = detailsResponseSchema(productResponseSchema);
const reportsSchema = listResponseSchema(reportEntrySchema);

/** Lists that change only with an import or a release. */
const RARELY = 60 * 60_000;

export type ProductSearch = {
  query?: string;
  kind?: string;
  category?: string;
  tests?: string;
};

export function productsQuery(search: ProductSearch, page = 0, limit = PAGE_SIZE) {
  return queryOptions({
    queryKey: ["products", "search", search, page, limit],
    queryFn: ({ signal }) =>
      apiFetch(API.products, productsSchema, {
        query: { ...search, limit, offset: page * limit },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function productQuery(id: string) {
  return queryOptions({
    queryKey: ["products", "one", id],
    queryFn: async ({ signal }) =>
      (await apiFetch(API.product(id), productSchema, { signal })).data,
  });
}

/** The product with a barcode, or `null`. */
export async function findBarcode(barcode: string) {
  try {
    return (await apiFetch(API.barcode(barcode), productSchema)).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function revisionsQuery(id: string) {
  return queryOptions({
    queryKey: ["products", "revisions", id],
    queryFn: async ({ signal }) => {
      const schema = listResponseSchema(productRevisionSchema);
      return (await apiFetch(API.revisions(id), schema, { signal })).items;
    },
  });
}

export type ReportSearch = { kind?: string; verdict?: string };

export function reportsQuery(search: ReportSearch, page = 0, limit = PAGE_SIZE) {
  return queryOptions({
    queryKey: ["reports", search, page, limit],
    queryFn: ({ signal }) =>
      apiFetch(API.reports, reportsSchema, {
        query: { ...search, limit, offset: page * limit },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async ({ signal }) =>
    (await apiFetch(API.categories, listResponseSchema(categoryCountSchema), { signal })).items,
  staleTime: RARELY,
});

/** Fails unless a current Indifit server answers at the address. */
export const checkServer = (server: string) =>
  apiFetch(API.nutrients, listResponseSchema(nutrientSchema), { server });

export const nutrientsQuery = queryOptions({
  queryKey: ["nutrients"],
  queryFn: async ({ signal }) =>
    (await apiFetch(API.nutrients, listResponseSchema(nutrientSchema), { signal })).items,
  staleTime: RARELY,
});

export const sourcesQuery = queryOptions({
  queryKey: ["sources"],
  queryFn: async ({ signal }) =>
    (await apiFetch(API.sources, listResponseSchema(dataSourceSchema), { signal })).items,
  staleTime: RARELY,
});
