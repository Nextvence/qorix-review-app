import prisma from "../db.server.js";
import { getProduct } from "../utils/getProduct.js";
import { getProductIdVariants } from "../utils/shopifyGid.js";

export async function getPublishedProductReviewWhere(
  admin,
  storeId,
  productId,
) {
  const where = { storeId, status: "PUBLISHED" };
  if (!productId) return where;

  const productIds = getProductIdVariants(productId);
  const byId = { productId: { in: productIds } };
  const byIdOnly = { ...where, ...byId };
  if (!admin || productIds.length === 0) return byIdOnly;

  // Older imports could have a handle without a product ID. Resolve the handle
  // from Shopify so a caller cannot attach another product's reviews to this ID.
  const withoutId = { OR: [{ productId: null }, { productId: "" }] };
  const hasHandleOnlyReview = await prisma.review.findFirst({
    where: { ...where, ...withoutId, productHandle: { not: null } },
    select: { id: true },
  });
  if (!hasHandleOnlyReview) return byIdOnly;

  try {
    const product = await getProduct(admin, productIds[1]);
    if (product?.handle) {
      return {
        ...where,
        OR: [byId, { ...withoutId, productHandle: product.handle }],
      };
    }
  } catch (error) {
    console.error("Failed to resolve a review product handle", error);
  }

  return byIdOnly;
}
