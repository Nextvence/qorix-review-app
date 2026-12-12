import { getProduct, getProductByHandle } from "../utils/getProduct.js";
import {
  getProductIdVariants,
  normalizeShopifyId,
} from "../utils/shopifyGid.js";

export async function resolveReviewImportProducts(admin, rows) {
  const productsById = new Map();
  const productsByHandle = new Map();
  const products = [];

  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      return { message: `Import row ${index + 1} is invalid.` };
    }

    const productId = String(row.productId ?? "").trim();
    const handle = String(row.productHandle ?? "")
      .trim()
      .toLowerCase();
    const title = String(row.productTitle ?? "").trim();
    const [, gid] = getProductIdVariants(productId);
    let product = null;

    if (gid) {
      if (!productsById.has(gid)) {
        productsById.set(gid, await getProduct(admin, gid));
      }
      product = productsById.get(gid);
    }
    if (!product && handle) {
      if (!productsByHandle.has(handle)) {
        productsByHandle.set(handle, await getProductByHandle(admin, handle));
      }
      product = productsByHandle.get(handle);
    }

    if (!product && (productId || handle || title)) {
      const rowLabel = Number.isInteger(row.rowNumber)
        ? `CSV row ${row.rowNumber}`
        : `Import row ${index + 1}`;
      return {
        message: `${rowLabel}: No matching Shopify product. Enter a product ID or handle from this store.`,
      };
    }

    products.push({
      productId: normalizeShopifyId(product?.id) || null,
      productHandle: product?.handle ?? null,
      productTitle: product?.title ?? null,
    });
  }

  return { products };
}
