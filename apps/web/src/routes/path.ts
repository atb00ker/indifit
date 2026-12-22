const path = {
  home: "/",
  scan: "/scan",
  product: "/products/:productId",
  history: "/products/:productId/history",
  reports: "/reports",
  contribute: "/contribute",
  review: "/review",
  people: "/people",
  settings: "/settings",
  sources: "/sources",
  signIn: "/sign-in",
  register: "/register",
  /** Links of invitations end here, with their token after the `#`. */
  enroll: "/enroll",
  /** Register this address at the OpenID Connect provider. */
  callback: "/auth/callback",
  notFound: "*",
};

export default path;

export const productPath = (productId: string) => `/products/${productId}`;
export const historyPath = (productId: string) => `/products/${productId}/history`;
/** Opens the form for a new product. */
export const addProductPath = (barcode?: string) =>
  `${path.contribute}?add=${encodeURIComponent(barcode ?? "")}`;
