type Shop = {
  domain: string;
  /** The part of the path that ends with the shop's number of the product. */
  product: RegExp;
  /** The part of the query that names the product. */
  key?: string;
};

/** The shops whose product pages the server recognizes. */
const SHOPS: Shop[] = [
  { domain: "amazon.in", product: /^.*\/(dp|gp\/product)\/[a-z\d]{10}(?=\/|$)/i },
  { domain: "bigbasket.com", product: /^.*\/pd\/\d+(?=\/|$)/ },
  { domain: "blinkit.com", product: /^.*\/prid\/\d+(?=\/|$)/ },
  { domain: "flipkart.com", product: /^.*\/p\/[^/]+(?=\/|$)/, key: "pid" },
  { domain: "jiomart.com", product: /^.*\/p\/.+\/\d+(?=\/?$)/ },
  { domain: "zepto.com", product: /^.*\/pvid\/[\da-f-]{36}(?=\/|$)/i },
  { domain: "zeptonow.com", product: /^.*\/pvid\/[\da-f-]{36}(?=\/|$)/i },
];

/** Where the extension runs. The manifest takes its patterns from here. */
export const SHOP_PATTERNS = SHOPS.flatMap(({ domain }) =>
  ["", "www.", "m."].map((prefix) => `https://${prefix}${domain}/*`)
);

/**
 * The address of a product page without the parts that tell how the shopper got there. `undefined`
 * for every other page, which the extension never reads or sends.
 */
export function productPage(address: string): string | undefined {
  const url = new URL(address);
  const domain = url.host.replace(/^(www|m)\./, "");
  const shop = SHOPS.find((known) => known.domain === domain);
  const path = shop?.product.exec(url.pathname)?.[0];
  if (!shop || !path) return undefined;
  const page = `${url.origin}${path}`;
  if (!shop.key) return page;
  const value = url.searchParams.get(shop.key);
  return value ? `${page}?${shop.key}=${encodeURIComponent(value)}` : undefined;
}
