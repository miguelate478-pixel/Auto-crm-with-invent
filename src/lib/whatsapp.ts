/**
 * WhatsApp Cloud API helper
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
 *
 * This module talks to Meta's Cloud API to send messages and parse incoming
 * webhooks. It assumes you've registered a Phone Number with Meta and have
 * an access token (system user or user token).
 */

const GRAPH_API_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

/**
 * Normalize a phone number to E.164 digits-only (e.g. "51999999999").
 * Accepts inputs like "+51 999 999 999", "(51) 999-999-999", "999999999".
 * Peruvian-default: if 9 digits and starts with 9, prepend country code 51.
 */
export function normalizePhone(input: string): string {
  if (!input) return "";
  const digits = input.replace(/\D/g, "");
  // 9-digit mobile in Peru → prepend 51
  if (digits.length === 9 && digits.startsWith("9")) {
    return `51${digits}`;
  }
  return digits;
}

/** Format a stored phone for display: "+51 999 999 999" */
export function formatPhoneDisplay(phone: string): string {
  if (!phone) return "";
  const d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("51")) {
    return `+51 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  }
  return `+${d}`;
}

export interface SendTextResult {
  success: boolean;
  whatsappMessageId?: string;
  error?: string;
}

/**
 * Send a plain text WhatsApp message via Cloud API.
 * Only works inside the 24h customer-service window unless a template is used.
 */
export async function sendTextMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  toPhone: string; // E.164 digits, e.g. "51999999999"
  text: string;
}): Promise<SendTextResult> {
  const { phoneNumberId, accessToken, toPhone, text } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "Missing WhatsApp phoneNumberId or accessToken",
    };
  }

  const url = `${GRAPH_API_BASE}/${phoneNumberId}/messages`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: toPhone,
        type: "text",
        text: { preview_url: false, body: text },
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data?.error?.message || `HTTP ${res.status}`,
      };
    }

    const wamid = data?.messages?.[0]?.id;
    return { success: true, whatsappMessageId: wamid };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/**
 * Send an approved WhatsApp template (needed outside the 24h window).
 */
export async function sendTemplateMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  toPhone: string;
  templateName: string;
  language?: string;
  components?: unknown[];
}): Promise<SendTextResult> {
  const {
    phoneNumberId,
    accessToken,
    toPhone,
    templateName,
    language = "es",
    components = [],
  } = params;

  const url = `${GRAPH_API_BASE}/${phoneNumberId}/messages`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toPhone,
        type: "template",
        template: {
          name: templateName,
          language: { code: language },
          components,
        },
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data?.error?.message || `HTTP ${res.status}`,
      };
    }

    return { success: true, whatsappMessageId: data?.messages?.[0]?.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ============ Webhook payload parsing ============

export interface IncomingMessage {
  phoneNumberId: string; // your business number ID
  fromPhone: string; // customer phone E.164
  customerName?: string;
  whatsappMessageId: string;
  timestamp: Date;
  type: string; // text, image, document, etc.
  text?: string;
  mediaId?: string;
  mediaMimeType?: string;
}

export interface StatusUpdate {
  whatsappMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  errorMessage?: string;
}

export interface ParsedWebhook {
  incoming: IncomingMessage[];
  statuses: StatusUpdate[];
}

/**
 * Parse a Meta Cloud API webhook payload.
 * Reference shape:
 * {
 *   object: "whatsapp_business_account",
 *   entry: [{ changes: [{ value: { messages: [...], statuses: [...], metadata: {...}, contacts: [...] } }] }]
 * }
 */
export function parseWebhook(body: unknown): ParsedWebhook {
  const result: ParsedWebhook = { incoming: [], statuses: [] };
  if (!body || typeof body !== "object") return result;
  const root = body as Record<string, unknown>;
  const entries = Array.isArray(root.entry) ? root.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray((entry as Record<string, unknown>)?.changes)
      ? ((entry as Record<string, unknown>).changes as unknown[])
      : [];

    for (const change of changes) {
      const value = (change as Record<string, unknown>)?.value as
        | Record<string, unknown>
        | undefined;
      if (!value) continue;

      const metadata = value.metadata as
        | { phone_number_id?: string }
        | undefined;
      const phoneNumberId = metadata?.phone_number_id || "";
      const contactsArr = Array.isArray(value.contacts)
        ? (value.contacts as Record<string, unknown>[])
        : [];
      const customerName = (contactsArr[0]?.profile as { name?: string })?.name;

      // Incoming messages
      const msgs = Array.isArray(value.messages)
        ? (value.messages as Record<string, unknown>[])
        : [];
      for (const m of msgs) {
        const type = (m.type as string) || "text";
        const fromPhone = (m.from as string) || "";
        const wamid = (m.id as string) || "";
        const tsRaw = (m.timestamp as string) || "";
        const timestamp = tsRaw
          ? new Date(parseInt(tsRaw, 10) * 1000)
          : new Date();

        let text: string | undefined;
        let mediaId: string | undefined;
        let mediaMimeType: string | undefined;

        if (type === "text") {
          text = (m.text as { body?: string })?.body;
        } else if (type === "image") {
          const img = m.image as { id?: string; mime_type?: string; caption?: string };
          mediaId = img?.id;
          mediaMimeType = img?.mime_type;
          text = img?.caption;
        } else if (type === "document") {
          const doc = m.document as { id?: string; mime_type?: string; filename?: string };
          mediaId = doc?.id;
          mediaMimeType = doc?.mime_type;
          text = doc?.filename;
        } else if (type === "audio") {
          const a = m.audio as { id?: string; mime_type?: string };
          mediaId = a?.id;
          mediaMimeType = a?.mime_type;
        } else if (type === "button") {
          text = (m.button as { text?: string })?.text;
        } else if (type === "interactive") {
          const inter = m.interactive as {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
          text = inter?.button_reply?.title || inter?.list_reply?.title;
        }

        result.incoming.push({
          phoneNumberId,
          fromPhone,
          customerName,
          whatsappMessageId: wamid,
          timestamp,
          type,
          text,
          mediaId,
          mediaMimeType,
        });
      }

      // Outgoing message statuses
      const statuses = Array.isArray(value.statuses)
        ? (value.statuses as Record<string, unknown>[])
        : [];
      for (const s of statuses) {
        const status = (s.status as StatusUpdate["status"]) || "sent";
        const errs = s.errors as Array<{ message?: string }> | undefined;
        result.statuses.push({
          whatsappMessageId: (s.id as string) || "",
          status,
          errorMessage: errs?.[0]?.message,
        });
      }
    }
  }

  return result;
}
