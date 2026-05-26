"use client";

import { useEffect, useCallback } from "react";

/**
 * Background follow-up checker.
 * Runs every 5 minutes and shows a push notification via the
 * registered Service Worker if there are overdue follow-ups.
 */
export function NotificationChecker() {
  const checkFollowUps = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem("crm-notifications") !== "true") return;

    try {
      const res = await fetch("/api/followups");
      const data = await res.json();
      const overdueCount: number = data.overdue?.length || 0;
      const todayCount: number = data.today?.length || 0;

      if (overdueCount === 0 && todayCount === 0) return;

      // Prefer Service Worker notification (works even when tab is in background)
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        if (reg) {
          const body = overdueCount > 0
            ? `${overdueCount} seguimiento${overdueCount > 1 ? "s" : ""} vencido${overdueCount > 1 ? "s" : ""}`
            : `${todayCount} seguimiento${todayCount > 1 ? "s" : ""} para hoy`;

          await reg.showNotification("Clima Power CRM", {
            body,
            icon: "/favicon.ico",
            tag: "crm-followup",
            data: { url: "/activities" },
            requireInteraction: overdueCount > 0,
          } as NotificationOptions);
          return;
        }
      }

      // Fallback: browser Notification API
      if (Notification.permission === "granted" && overdueCount > 0) {
        new Notification("Clima Power CRM", {
          body: `${overdueCount} seguimiento${overdueCount > 1 ? "s" : ""} vencido${overdueCount > 1 ? "s" : ""}`,
          icon: "/favicon.ico",
          tag: "crm-followup",
        });
      }
    } catch {
      // Silently fail — notifications are not critical
    }
  }, []);

  useEffect(() => {
    // Register service worker on mount
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // Check immediately, then every 5 minutes
    checkFollowUps();
    const interval = setInterval(checkFollowUps, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [checkFollowUps]);

  return null;
}
