import { authRoutes } from "@indifit/contracts";

const V1 = "/api/v1";
const id = encodeURIComponent;

const API = {
  auth: (route: string) => `/api${route}`,
  routes: authRoutes,

  products: `${V1}/products`,
  product: (productId: string) => `${V1}/products/${id(productId)}`,
  barcode: (barcode: string) => `${V1}/products/barcode/${id(barcode)}`,
  revisions: (productId: string) => `${V1}/products/${id(productId)}/revisions`,
  reports: `${V1}/reports`,
  categories: `${V1}/categories`,
  sources: `${V1}/sources`,
  nutrients: `${V1}/nutrients`,

  photos: `${V1}/photos`,
  photo: (photoId: string) => `${V1}/photos/${id(photoId)}`,
  photoPreview: (photoId: string) => `${V1}/photos/${id(photoId)}/preview`,
  submissions: `${V1}/submissions`,
  submission: (submissionId: string) => `${V1}/submissions/${id(submissionId)}`,

  queue: `${V1}/review/submissions`,
  approve: (submissionId: string) => `${V1}/review/submissions/${id(submissionId)}/approve`,
  reject: (submissionId: string) => `${V1}/review/submissions/${id(submissionId)}/reject`,
  hide: (productId: string) => `${V1}/review/products/${id(productId)}/hide`,
  outdate: (reportId: string) => `${V1}/review/reports/${id(reportId)}/outdate`,
  retract: (reportId: string) => `${V1}/review/reports/${id(reportId)}/retract`,
  listing: (listingId: string) => `${V1}/review/listings/${id(listingId)}`,

  contributors: `${V1}/contributors`,
  trust: (userId: string) => `${V1}/contributors/${id(userId)}/trust`,
};

export default API;
