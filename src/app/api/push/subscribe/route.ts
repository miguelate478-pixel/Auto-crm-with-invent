import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { crmSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

const SUBSCRIPTIONS_KEY = "push_subscriptions";

/**
 * POST /api/push/subscribe
 * Saves a push subscription from the browser.
 */
export async function POST(request: NextRequest) {
  let body: { subscription: PushSubscriptionJSON };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.subscription?.endpoint) {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  }

  // Load existing subscriptions
  const existing = db
    .select()
    .from(crmSettings)
    .where(eq(crmSettings.key, SUBSCRIPTIONS_KEY))
    .get();

  let subscriptions: PushSubscriptionJSON[] = [];
  if (existing) {
    try {
      subscriptions = JSON.parse(existing.value);
    } catch {
      subscriptions = [];
    }
  }

  // Deduplicate by endpoint
  const filtered = subscriptions.filter(
    (s) => s.endpoint !== body.subscription.endpoint
  );
  filtered.push(body.subscription);

  const value = JSON.stringify(filtered);

  db.insert(crmSettings)
    .values({ key: SUBSCRIPTIONS_KEY, value })
    .onConflictDoUpdate({ target: crmSettings.key, set: { value } })
    .run();

  return NextResponse.json({ ok: true });
}

/**
 * DELETE /api/push/subscribe
 * Removes a push subscription.
 */
export async function DELETE(request: NextRequest) {
  let body: { endpoint: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const existing = db
    .select()
    .from(crmSettings)
    .where(eq(crmSettings.key, SUBSCRIPTIONS_KEY))
    .get();

  if (!existing) return NextResponse.json({ ok: true });

  let subscriptions: PushSubscriptionJSON[] = [];
  try {
    subscriptions = JSON.parse(existing.value);
  } catch {
    subscriptions = [];
  }

  const filtered = subscriptions.filter((s) => s.endpoint !== body.endpoint);
  const value = JSON.stringify(filtered);

  db.insert(crmSettings)
    .values({ key: SUBSCRIPTIONS_KEY, value })
    .onConflictDoUpdate({ target: crmSettings.key, set: { value } })
    .run();

  return NextResponse.json({ ok: true });
}
