import { queueOrderWebhook } from "../services/orderWebhooks.server.js";

// Processing runs in the BullMQ worker: see processOrderWebhook.
export const action = ({ request }) =>
  queueOrderWebhook(request, "ORDERS_CANCELLED");
