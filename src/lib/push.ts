/**
 * Web Push utilities — VAPID key management and subscription storage.
 * Uses the browser's built-in Web Push API (no external library needed
 * for the client side). Server-side sending uses the web-push package
 * if available, otherwise falls back to the Notifications API.
 *
 * VAPID keys are stored in crm_settings table.
 */

export const VAPID_PUBLIC_KEY_SETTING = "vapid_public_key";
export const VAPID_PRIVATE_KEY_SETTING = "vapid_private_key";

/**
 * Convert a base64url string to a Uint8Array (needed for
 * PushManager.subscribe's applicationServerKey).
 */
export function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    view[i] = rawData.charCodeAt(i);
  }
  return buffer;
}

/**
 * Register the service worker and subscribe to push notifications.
 * Returns the PushSubscription or null if not supported / denied.
 */
export async function subscribeToPush(
  vapidPublicKey: string
): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    // Check existing subscription
    const existing = await registration.pushManager.getSubscription();
    if (existing) return existing;

    // Request permission
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;

    // Subscribe
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });

    return subscription;
  } catch (err) {
    console.error("Push subscription failed:", err);
    return null;
  }
}

/**
 * Unsubscribe from push notifications.
 */
export async function unsubscribeFromPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) await subscription.unsubscribe();
}

/**
 * Get current push subscription without creating a new one.
 */
export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}
