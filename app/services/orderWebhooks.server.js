import prisma from "../db.server";
import { authenticate, unauthenticated } from "../shopify.server";
import {
  addJobInQueue,
  removeJobInQueue,
  reviewQueue,
} from "../lib/bullmq/bullmq.queue";
import { formatOrder } from "../utils/formatOrder.js";
import { getStoreData } from "../utils/getStoreData";
import { normalizeShopifyId } from "../utils/shopifyGid.js";
import {
  buildReminderEmailData,
  buildRequestEmailData,
} from "./emailPayload.server.js";
import { enrichOrderProducts } from "./productEnrichment.server.js";
import {
  getReviewedProductIdsForOrder,
  upsertOrderWithLineItems,
} from "./orders.server.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const STORE_SETTINGS_INCLUDE = {
  requestScheduling: true,
  emailSettings: true,
  publishingModeration: true,
  widgetsSettings: true,
  brandingSettings: true,
  adminNotification: true,
};

/**
 * Only fulfilled orders that are not refunded can trigger a review request.
 *
 * @param {Record<string, any>} formattedOrder
 */
function isReviewableOrderUpdate(formattedOrder) {
  return (
    formattedOrder.status !== "refunded" &&
    formattedOrder.fulfillmentStatus === "fulfilled"
  );
}

/**
 * Verifies an order webhook and queues it for the BullMQ worker.
 *
 * Shopify gives up on a delivery that is not answered within 5 seconds, and a
 * burst of order webhooks processed inline takes far longer than that. The
 * work therefore happens in `processOrderWebhook`, run by the worker.
 */
export async function queueOrderWebhook(request, expectedTopic) {
  const { topic, shop, payload, eventId, webhookId } =
    await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  if (topic !== expectedTopic) {
    return new Response(null, { status: 200 });
  }

  // Most order updates are not fulfilments: skip them without queuing a job.
  if (
    topic === "ORDERS_UPDATED" &&
    !isReviewableOrderUpdate(formatOrder(payload))
  ) {
    return new Response(null, { status: 200 });
  }

  // Shopify's event ID is the job ID, so retries and duplicate deliveries of
  // one event queue a single job.
  await addJobInQueue(
    reviewQueue,
    "PROCESS_ORDER_WEBHOOK",
    { topic, shop, payload },
    0,
    `order_${topic}_${eventId ?? webhookId}`,
    {
      backoff: { type: "exponential", delay: 10_000 },
      // Failed jobs hold customer data: keep them a week for debugging only.
      removeOnFail: { age: 7 * 24 * 60 * 60 },
    },
  );

  return new Response(null, { status: 200 });
}

/** @param {string} shop */
async function resolveStore(shop) {
  const { admin } = await unauthenticated.admin(shop);
  const storeData = await getStoreData(admin);
  if (!storeData?.id) {
    // Usually a transient Admin API failure: throw so BullMQ retries the job.
    throw new Error(`Could not resolve the store ID for ${shop}`);
  }
  return { admin, storeId: storeData.id };
}

/** @param {string} storeId */
function getStoreSettings(storeId) {
  return prisma.storeSettings.findUnique({
    where: { storeId },
    include: STORE_SETTINGS_INCLUDE,
  });
}

/**
 * @param {Record<string, any>} requestScheduling
 */
function getEmailDelays(requestScheduling) {
  const requestEmailDelayMs =
    Number(requestScheduling.sendRequestAfterDelivery) * DAY_MS;
  const reminderEmailDelayMs =
    requestEmailDelayMs +
    Number(requestScheduling.reminderRequestDelay) * DAY_MS;
  return { requestEmailDelayMs, reminderEmailDelayMs };
}

/**
 * @param {{ shop: string, payload: Record<string, any> }} job
 */
async function processOrderCreated({ shop, payload }) {
  const formattedOrder = formatOrder(payload);
  const { storeId } = await resolveStore(shop);

  const reviewedProductIds = await getReviewedProductIdsForOrder({
    storeId,
    orderId: formattedOrder.orderId,
  });

  formattedOrder.products = formattedOrder.products.map((item) => ({
    ...item,
    isReviewed: reviewedProductIds.has(normalizeShopifyId(item.productId)),
  }));

  await upsertOrderWithLineItems({ formattedOrder, storeId });
}

/**
 * Schedules the review request (and reminder) once an order is fulfilled.
 */
async function processOrderUpdated({ shop, payload }) {
  const formattedOrder = formatOrder(payload);
  if (!isReviewableOrderUpdate(formattedOrder)) return;

  const { admin, storeId } = await resolveStore(shop);
  const storeSettings = await getStoreSettings(storeId);
  const scheduling = storeSettings?.requestScheduling;
  if (!storeSettings || !scheduling) {
    console.error(
      `[orders/updated] no request scheduling settings for ${shop}`,
    );
    return;
  }
  if (!scheduling.isAutomaticRequest) return;

  const isRefunded =
    scheduling.isSkipRefundedOrder &&
    (formattedOrder.status === "partially_refunded" ||
      formattedOrder.status === "refunded");
  const isCorrectOrderValue =
    Number(scheduling.minimumOrderValue) <= Number(formattedOrder.totalPrice);
  const isOrderCancel =
    scheduling.isSkipCancelledOrder && formattedOrder.status === "refunded";

  const reviewedProductIds = await getReviewedProductIdsForOrder({
    storeId,
    orderId: formattedOrder.orderId,
  });
  const isReviewExists = reviewedProductIds.size > 0;

  console.log(`[orders/updated] ${shop} ${formattedOrder.orderId}`, {
    isRefunded,
    isCorrectOrderValue,
    isReviewExists,
    isOrderCancel,
  });

  if (isRefunded || !isCorrectOrderValue || isReviewExists || isOrderCancel) {
    return;
  }

  const { requestEmailDelayMs, reminderEmailDelayMs } =
    getEmailDelays(scheduling);

  const enrichedOrder = await enrichOrderProducts(formattedOrder, admin, shop);
  formattedOrder.products = enrichedOrder.products;

  const requestEmailData = buildRequestEmailData(
    formattedOrder,
    storeSettings,
    { firstName: "" },
  );
  const reminderEmailData = buildReminderEmailData(
    formattedOrder,
    storeSettings,
    { firstName: "" },
  );

  // Fixed job IDs: if this job is retried, BullMQ returns the existing email
  // jobs instead of scheduling them twice.
  const scheduledJob = await addJobInQueue(
    reviewQueue,
    "JOB_SCHEDULE_EMAIL",
    {
      emailData: requestEmailData,
      payload: { storeId, orderId: formattedOrder.orderId },
    },
    requestEmailDelayMs,
    `request_${storeId}_${formattedOrder.orderId}`,
  );
  const reminderJob = scheduling.isReminderRequest
    ? await addJobInQueue(
        reviewQueue,
        "JOB_REMINDER_EMAIL",
        {
          emailData: reminderEmailData,
          payload: { storeId, orderId: formattedOrder.orderId },
        },
        reminderEmailDelayMs,
        `reminder_${storeId}_${formattedOrder.orderId}`,
      )
    : undefined;

  formattedOrder.products = formattedOrder.products.map((item) => ({
    ...item,
    isReviewed: reviewedProductIds.has(normalizeShopifyId(item.productId)),
  }));

  await upsertOrderWithLineItems({
    formattedOrder,
    storeId,
    reviewCheckStatus: "PENDING",
    requestType: "AUTOMATIC",
    redisBullmqJobId: {
      reviewRequestId: scheduledJob?.id ?? null,
      reminderJobId: reminderJob?.id ?? null,
    },
  });
}

async function processOrderCancelled({ shop, payload }) {
  const formattedOrder = formatOrder(payload);
  const { admin, storeId } = await resolveStore(shop);
  const storeSettings = await getStoreSettings(storeId);
  const scheduling = storeSettings?.requestScheduling;
  if (!storeSettings || !scheduling) {
    console.error(
      `[orders/cancelled] no request scheduling settings for ${shop}`,
    );
    return;
  }

  const isRefunded =
    !scheduling.isSkipRefundedOrder &&
    (formattedOrder.status === "partially_refunded" ||
      formattedOrder.status === "refunded");
  const isOrderCancelled =
    !scheduling.isSkipCancelledOrder && formattedOrder.status === "cancelled";
  const isCorrectOrderValue =
    Number(scheduling.minimumOrderValue) <= Number(formattedOrder.totalPrice);

  const orderWhere = { storeId, orderId: formattedOrder.orderId };

  if (isRefunded && isOrderCancelled && isCorrectOrderValue) {
    const { requestEmailDelayMs, reminderEmailDelayMs } =
      getEmailDelays(scheduling);

    const enrichedOrder = await enrichOrderProducts(
      formattedOrder,
      admin,
      shop,
    );
    formattedOrder.products = enrichedOrder.products;

    const requestEmailData = buildRequestEmailData(
      formattedOrder,
      storeSettings,
      { firstName: "" },
    );
    const reminderEmailData = buildReminderEmailData(
      formattedOrder,
      storeSettings,
      { firstName: "" },
    );

    const scheduledJob = scheduling.isAutomaticRequest
      ? await addJobInQueue(
          reviewQueue,
          "JOB_SCHEDULE_EMAIL",
          { emailData: requestEmailData, payload: orderWhere },
          requestEmailDelayMs,
          `request_${storeId}_${formattedOrder.orderId}`,
        )
      : undefined;
    const reminderJob = scheduling.isReminderRequest
      ? await addJobInQueue(
          reviewQueue,
          "JOB_REMINDER_EMAIL",
          { emailData: reminderEmailData, payload: orderWhere },
          reminderEmailDelayMs,
          `reminder_${storeId}_${formattedOrder.orderId}`,
        )
      : undefined;

    // updateMany: an order placed before the app was installed has no row.
    await prisma.order.updateMany({
      where: orderWhere,
      data: {
        fulfillmentStatus: formattedOrder.fulfillmentStatus ?? "unfulfilled",
        paymentStatus: formattedOrder.status ?? "",
        reviewCheckStatus: "PENDING",
        redisBullmqJobId: {
          reviewRequestId: scheduledJob?.id ?? null,
          reminderJobId: reminderJob?.id ?? null,
        },
      },
    });
  }

  if (!isRefunded || !isOrderCancelled) {
    const orderData = await prisma.order.findFirst({ where: orderWhere });
    if (!orderData) return;

    const jobIds = /** @type {Record<string, any> | null} */ (
      orderData.redisBullmqJobId
    );
    if (jobIds?.reviewRequestId) {
      await removeJobInQueue(reviewQueue, jobIds.reviewRequestId);
    }
    if (jobIds?.reminderJobId) {
      await removeJobInQueue(reviewQueue, jobIds.reminderJobId);
    }

    await prisma.order.update({
      where: { id: orderData.id },
      data: {
        fulfillmentStatus: formattedOrder.fulfillmentStatus ?? "unfulfilled",
        paymentStatus: formattedOrder.status ?? "",
        reviewCheckStatus: "PENDING",
        redisBullmqJobId: { reviewRequestId: null, reminderJobId: null },
      },
    });
  }
}

const ORDER_WEBHOOK_PROCESSORS = {
  ORDERS_CREATE: processOrderCreated,
  ORDERS_UPDATED: processOrderUpdated,
  ORDERS_CANCELLED: processOrderCancelled,
};

/**
 * Runs in the BullMQ worker for each job queued by `queueOrderWebhook`.
 * Throwing makes BullMQ retry the job.
 */
export async function processOrderWebhook({ topic, shop, payload }) {
  const processor = ORDER_WEBHOOK_PROCESSORS[topic];
  if (!processor) {
    throw new Error(`Unsupported order webhook topic: ${topic}`);
  }
  await processor({ shop, payload });
}
