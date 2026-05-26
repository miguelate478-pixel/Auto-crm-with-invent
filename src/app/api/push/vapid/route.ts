import { NextResponse } from "next/server";
import { db } from "@/db";
import { crmSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { VAPID_PUBLIC_KEY_SETTING, VAPID_PRIVATE_KEY_SETTING } from "@/lib/push";

/**
 * GET /api/push/vapid
 * Returns the public VAPID key (safe to expose to client).
 * Generates a new key pair if none exists.
 */
export async function GET() {
  // Try to get existing public key
  const existing = db
    .select()
    .from(crmSettings)
    .where(eq(crmSettings.key, VAPID_PUBLIC_KEY_SETTING))
    .get();

  if (existing) {
    return NextResponse.json({ publicKey: existing.value });
  }

  // Generate new VAPID key pair using Web Crypto API
  try {
    const keyPair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey", "deriveBits"]
    );

    const publicKeyBuffer = await crypto.subtle.exportKey("raw", keyPair.publicKey);
    const privateKeyBuffer = await crypto.subtle.exportKey("pkcs8", keyPair.privateKey);

    const publicKey = Buffer.from(publicKeyBuffer).toString("base64url");
    const privateKey = Buffer.from(privateKeyBuffer).toString("base64url");

    // Store both keys
    db.insert(crmSettings)
      .values({ key: VAPID_PUBLIC_KEY_SETTING, value: publicKey })
      .onConflictDoUpdate({ target: crmSettings.key, set: { value: publicKey } })
      .run();

    db.insert(crmSettings)
      .values({ key: VAPID_PRIVATE_KEY_SETTING, value: privateKey })
      .onConflictDoUpdate({ target: crmSettings.key, set: { value: privateKey } })
      .run();

    return NextResponse.json({ publicKey });
  } catch (err) {
    console.error("VAPID key generation failed:", err);
    return NextResponse.json({ error: "Key generation failed" }, { status: 500 });
  }
}
