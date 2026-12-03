/**
 * Stripe webhook events the app handles (SPEC §7.5). One list for the webhook handler, the
 * local `npm run stripe:listen` forwarder and the end-to-end tests.
 */
export const STRIPE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.trial_will_end",
] as const;
