"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface BusinessNumber {
  id: string;
  label: string;
  phoneNumberId: string;
  displayPhone: string;
  accessToken: string | null;
  isActive: boolean;
  isDefault: boolean;
}

export default function ChatSettingsPage() {
  const [numbers, setNumbers] = useState<BusinessNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [label, setLabel] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const load = async () => {
    const res = await fetch("/api/whatsapp/numbers");
    if (res.ok) setNumbers(await res.json());
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/whatsapp/numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          phoneNumberId,
          displayPhone,
          accessToken: accessToken || null,
          isDefault,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Error al guardar");
      } else {
        setLabel("");
        setPhoneNumberId("");
        setDisplayPhone("");
        setAccessToken("");
        setIsDefault(false);
        await load();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar este número? No se borran las conversaciones.")) return;
    await fetch(`/api/whatsapp/numbers?id=${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="container mx-auto py-6 max-w-3xl">
      <div className="flex items-center gap-2 mb-6">
        <Link href="/chat">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Configuración de WhatsApp</h1>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Números conectados</CardTitle>
          <CardDescription>
            Líneas de WhatsApp Business que pueden recibir y enviar mensajes
            desde el CRM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : numbers.length === 0 ? (
            <div className="text-sm text-muted-foreground py-4 text-center">
              No tienes números conectados todavía.
            </div>
          ) : (
            <div className="space-y-2">
              {numbers.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {n.label}
                      {n.isDefault && (
                        <Badge variant="secondary">Por defecto</Badge>
                      )}
                      {!n.isActive && (
                        <Badge variant="outline">Inactivo</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {n.displayPhone} · phone_number_id:{" "}
                      <code className="text-[10px]">{n.phoneNumberId}</code>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(n.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Agregar número</CardTitle>
          <CardDescription>
            Necesitas tener registrada una línea en{" "}
            <a
              href="https://business.facebook.com/wa/manage/phone-numbers"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Meta Business
            </a>{" "}
            y un token de acceso. Mira el archivo SETUP_WHATSAPP.md.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="label">Etiqueta interna</Label>
            <Input
              id="label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="ej. Clima Power Ventas"
            />
          </div>
          <div>
            <Label htmlFor="phoneNumberId">phone_number_id (de Meta)</Label>
            <Input
              id="phoneNumberId"
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
              placeholder="ej. 123456789012345"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Lo encuentras en WhatsApp → API Setup en tu app de Meta for
              Developers.
            </p>
          </div>
          <div>
            <Label htmlFor="displayPhone">Número mostrado</Label>
            <Input
              id="displayPhone"
              value={displayPhone}
              onChange={(e) => setDisplayPhone(e.target.value)}
              placeholder="ej. +51 999 999 999"
            />
          </div>
          <div>
            <Label htmlFor="accessToken">
              Access token (opcional, usa el de .env si lo dejas vacío)
            </Label>
            <Input
              id="accessToken"
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="EAAxxxxxxx..."
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isDefault"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4"
            />
            <Label htmlFor="isDefault" className="cursor-pointer">
              Marcar como número por defecto
            </Label>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button
            onClick={submit}
            disabled={
              submitting || !label || !phoneNumberId || !displayPhone
            }
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Conectar número
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
