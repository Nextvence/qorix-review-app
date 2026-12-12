const PRODUCT_GID_PREFIX = "gid://shopify/Product/";

/**
 * @param {string | number | null | undefined} productId
 * @returns {string | null}
 */
export function toProductGid(productId) {
  if (productId === null || productId === undefined || productId === "") {
    return null;
  }

  const value = String(productId);
  return value.startsWith(PRODUCT_GID_PREFIX)
    ? value
    : `${PRODUCT_GID_PREFIX}${value}`;
}

/**
 * @param {string | number | null | undefined} value
 * @returns {string}
 */
export function normalizeShopifyId(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value).split("/").pop();
}

/** @param {string | number | null | undefined} productId */
export function getProductIdVariants(productId) {
  const value = String(productId ?? "").trim();
  const numericId = normalizeShopifyId(value);
  if (!/^[1-9]\d*$/.test(numericId)) return [];

  const gid = toProductGid(numericId);
  return value === numericId || value === gid ? [numericId, gid] : [];
}
