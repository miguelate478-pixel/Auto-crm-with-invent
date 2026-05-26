"use client";

import { useState, useEffect } from "react";
import { Bell, BellOff, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { subscribeToPush, unsubscribeFromPush, getCurrentSubscription } from "@/lib/push";
import { cn } from "@/lib/utils";

type Status = "idle" | "loading" | "granted" | "denied" | "unsupported";

export function NotificationToggle() {
  const [status, setStatus] = useState<Status>("idle");
  const [hasSubscription, setHasSubscription] = useState(false);

  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    // Check if already subscribed
    getCurrentSubscription().then((sub) => {
      if (sub) {
        setHasSubscription(true);
        setStatus("granted");
      } else {
        setStatus("idle");
      }
    });
  }, []);

  const enable = async () => {
    setStatus("loading");
    try {
      // Get VAPID public key from server
      const vapidRes = await fetch("/api/push/vapid");
      if (!vapidRes.ok) throw new Error("No se pudo obtener la clave VAPID");
      const { publicKey } = await vapidRes.json();

      const subscription = await subscribeToPush(publicKey);
      if (!subscription) {
        setStatus(Notification.permission === "denied" ? "denied" : "idle");
        toast.error("Permiso de notificaciones denegado");
        return;
      }

      // Save subscription to server
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });

      setHasSubscription(true);
      setStatus("granted");
      localStorage.setItem("crm-notifications", "true");

      // Send test notification via service worker
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification("Clima Power CRM", {
        body: "✅ Notificaciones activadas. Te avisaremos de seguimientos pendientes.",
        icon: "/favicon.ico",
        tag: "crm-test",
        data: { url: "/activities" },
      });

      toast.success("Notificaciones activadas");
    } catch (err) {
      console.error(err);
      setStatus("idle");
      toast.error("Error al activar notificaciones");
    }
  };

  const disable = async () => {
    setStatus("loading");
    try {
      const sub = await getCurrentSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await unsubscribeFromPush();
      }
      setHasSubscription(false);
      setStatus("idle");
      localStorage.setItem("crm-notifications", "false");
      toast.success("Notificaciones desactivadas");
    } catch {
      setStatus("granted");
      toast.error("Error al desactivar");
    }
  };

  if (status === "unsupported") {
    return (
      <div className="flex items-center gap-3 p-3 rounded-xl border bg-muted/30">
        <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0" />
        <p className="text-sm text-muted-foreground">
          Tu navegador no soporta notificaciones push.
        </p>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="flex items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50">
        <BellOff className="h-4 w-4 text-red-500 shrink-0" />
        <div>
          <p className="text-sm font-medium text-red-700">Notificaciones bloqueadas</p>
          <p className="text-xs text-red-500 mt-0.5">
            Habilítalas en la configuración de tu navegador y recarga la página.
          </p>
        </div>
      </div>
    );
  }

  const isEnabled = status === "granted" && hasSubscription;

  return (
    <div className={cn(
      "flex items-center justify-between p-4 rounded-xl border transition-all",
      isEnabled
        ? "border-indigo-200 bg-indigo-50/50"
        : "border-border bg-background"
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          "rounded-lg p-2 transition-colors",
          isEnabled ? "bg-indigo-100" : "bg-muted"
        )}>
          {isEnabled
            ? <Bell className="h-4 w-4 text-indigo-600" />
            : <BellOff className="h-4 w-4 text-muted-foreground" />}
        </div>
        <div>
          <p className="text-sm font-semibold">
            Notificaciones push
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isEnabled
              ? "Recibirás alertas aunque el navegador esté cerrado"
              : "Activa para recibir alertas de seguimientos vencidos"}
          </p>
        </div>
      </div>

      <Button
        size="sm"
        variant={isEnabled ? "outline" : "default"}
        onClick={isEnabled ? disable : enable}
        disabled={status === "loading"}
        className={cn(
          "gap-1.5 shrink-0",
          !isEnabled && "gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90"
        )}
      >
        {status === "loading" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : isEnabled ? (
          <><BellOff className="h-3.5 w-3.5" /> Desactivar</>
        ) : (
          <><Bell className="h-3.5 w-3.5" /> Activar</>
        )}
      </Button>
    </div>
  );
}
