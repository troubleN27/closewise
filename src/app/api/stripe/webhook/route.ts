import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { processStripeEvent } from "@/server/stripe-webhook";

/**
 * Stripe webhook (SPEC §7.5): verifies the signature over the raw body, then processes the event
 * idempotently. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return new Response("Webhook is not configured", { status: 500 });
  }
  if (!signature) return new Response("Missing signature", { status: 400 });

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    const outcome = await processStripeEvent(event);
    return Response.json({ received: true, duplicate: outcome === "duplicate" });
  } catch (error) {
    console.error(`Stripe event ${event.type} (${event.id}) failed`, error);
    return new Response("Processing failed", { status: 500 });
  }
}
