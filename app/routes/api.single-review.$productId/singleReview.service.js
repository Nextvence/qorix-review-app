import { getStoreData } from "../../utils/getStoreData";
import prisma from "../../db.server";
import { AppError } from "../../utils/appError.server";
import { sendResponse } from "../../utils/sendResponse";
import { getPublishedProductReviewWhere } from "../../services/productReviews.server.js";
import { getProductIdVariants } from "../../utils/shopifyGid.js";

async function getSingleReview(request, admin, params) {
  try {
    const url = new URL(request.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const productId =
      params?.productId ||
      url.searchParams.get("productId") ||
      pathParts[pathParts.length - 1];

    if (!getProductIdVariants(productId).length) {
      return sendResponse(null, {
        ok: false,
        status: 400,
        message: "A valid product ID is required",
      });
    }

    const storeData = await getStoreData(admin);
    const storeId = storeData?.id;

    if (!storeId) {
      throw new Error("Unable to resolve store data for this request");
    }

    const stats = await prisma.review.aggregate({
      where: await getPublishedProductReviewWhere(admin, storeId, productId),
      _count: { _all: true },
      _avg: { rating: true },
    });

    return sendResponse(null, {
      ok: true,
      status: 200,
      message: "Single product reviews fetched successfully",
      data: {
        productId,
        totalReviews: stats._count._all || 0,
        averageRating: Number((stats._avg.rating || 0).toFixed(1)),
      },
    });
  } catch (error) {
    console.error("[ERROR::api.single-review.getSingleReview]", error);
    return sendResponse(null, AppError.handle(error));
  }
}

export const singleReviewService = {
  getSingleReview,
};
