"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Send,
  Search,
  Phone,
  User as UserIcon,
  ExternalLink,
  Plus,
  Loader2,
  AlertCircle,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

// ---------- Types ----------
interface ConversationRow {
  id: string;
  customerPhone: string;
  customerName: string | null;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  unreadCount: number;
  isArchived: boolean;
  contactId: string | null;
  contactName: string | null;
  contactTemperature: string | null;
  whatsappNumberId: string;
  whatsappLabel: string | null;
  whatsappDisplay: string | null;
}

interface MessageRow {
  id: string;
  conversationId: string;
  direction: "inbound" | "outbound";
  type: string;
  content: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

interface BusinessNumber {
  id: string;
  label: string;
  phoneNumberId: string;
  displayPhone: string;
  isActive: boolean;
  isDefault: boolean;
}

interface ConversationDetail extends ConversationRow {
  contact: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    company: string | null;
    temperature: string;
    score: number;
  } | null;
  whatsappNumber: BusinessNumber | null;
}

// ---------- Helpers ----------
function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday)
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString([], { day: "2-digit", month: "2-digit" });
}

function tempColor(t: string | null): string {
  switch (t) {
    case "hot":
      return "bg-red-500";
    case "warm":
      return "bg-amber-500";
    case "cold":
      return "bg-blue-500";
    default:
      return "bg-slate-400";
  }
}

function tempLabel(t: string | null): string {
  if (t === "hot") return "Caliente";
  if (t === "warm") return "Tibio";
  if (t === "cold") return "Frio";
  return "—";
}

// ---------- Page ----------
export default function ChatPage() {
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [numbers, setNumbers] = useState<BusinessNumber[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    const url = new URL("/api/conversations", window.location.origin);
    if (search) url.searchParams.set("search", search);
    const res = await fetch(url.toString());
    if (res.ok) setConversations(await res.json());
  }, [search]);

  const fetchNumbers = useCallback(async () => {
    const res = await fetch("/api/whatsapp/numbers");
    if (res.ok) setNumbers(await res.json());
  }, []);

  useEffect(() => {
    fetchNumbers().finally(() => setLoading(false));
  }, [fetchNumbers]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Poll for new conversations and messages every 5s
  useEffect(() => {
    const t = setInterval(() => {
      fetchConversations();
      if (selectedId) {
        fetch(`/api/conversations/${selectedId}/messages`)
          .then((r) => r.json())
          .then((data) => setMessages(data));
      }
    }, 5000);
    return () => clearInterval(t);
  }, [fetchConversations, selectedId]);

  const selectConversation = useCallback(async (id: string) => {
    setSelectedId(id);
    setSendError(null);
    const [detailRes, msgsRes] = await Promise.all([
      fetch(`/api/conversations/${id}`),
      fetch(`/api/conversations/${id}/messages`),
    ]);
    if (detailRes.ok) setDetail(await detailRes.json());
    if (msgsRes.ok) setMessages(await msgsRes.json());
    // Mark as read
    fetch(`/api/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markRead: true }),
    }).then(() => fetchConversations());
  }, [fetchConversations]);

  const sendMessage = useCallback(async () => {
    if (!selectedId || !draft.trim() || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch(`/api/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSendError(err.error || "Error al enviar");
      } else {
        setDraft("");
        // Refresh messages
        const msgsRes = await fetch(`/api/conversations/${selectedId}/messages`);
        if (msgsRes.ok) setMessages(await msgsRes.json());
        fetchConversations();
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSending(false);
    }
  }, [selectedId, draft, sending, fetchConversations]);

  const hasNumbers = numbers.length > 0;

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* LEFT — conversations list */}
      <div className="w-80 border-r border-border flex flex-col bg-card shrink-0">
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" /> Conversaciones
            </h2>
            <Link href="/chat/settings">
              <Button variant="ghost" size="icon-sm">
                <Settings className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Buscar..." className="pl-8 h-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <ScrollArea className="flex-1">
          {loading ? (
            <div className="p-6 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : !hasNumbers ? (
            <NoNumbersPlaceholder />
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Cuando un cliente te escriba aparecerá aquí.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {conversations.map((c) => (
                <button key={c.id} onClick={() => selectConversation(c.id)}
                  className={cn("w-full text-left p-3.5 hover:bg-indigo-50/50 transition-colors",
                    selectedId === c.id && "bg-indigo-50 border-l-2 border-indigo-500")}>
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shrink-0 shadow-sm">
                      <span className="text-xs font-bold text-white">
                        {(c.contactName || c.customerName || c.customerPhone).slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {c.contactName || c.customerName || c.customerPhone}
                        </span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{formatTime(c.lastMessageAt)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-muted-foreground truncate">{c.lastMessagePreview || "Sin mensajes"}</p>
                        {c.unreadCount > 0 && (
                          <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white shrink-0">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      {(c.contactTemperature || c.whatsappLabel) && (
                        <div className="flex items-center gap-2 mt-1">
                          {c.contactTemperature && (
                            <div className="flex items-center gap-1">
                              <span className={cn("h-1.5 w-1.5 rounded-full", tempColor(c.contactTemperature))} />
                              <span className="text-[10px] text-muted-foreground">{tempLabel(c.contactTemperature)}</span>
                            </div>
                          )}
                          {c.whatsappLabel && (
                            <span className="text-[10px] text-muted-foreground/60 truncate">via {c.whatsappLabel}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* CENTER — thread */}
      <div className="flex-1 flex flex-col bg-background">
        {!selectedId || !detail ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Selecciona una conversación</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-card shadow-sm">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-white">
                    {(detail.contact?.name || detail.customerName || detail.customerPhone).slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="font-semibold text-sm flex items-center gap-2">
                    {detail.contact?.name || detail.customerName || detail.customerPhone}
                    {detail.contact?.temperature && (
                      <span className={cn("h-2 w-2 rounded-full", tempColor(detail.contact.temperature))} />
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3" />{detail.customerPhone}
                  </div>
                </div>
              </div>
              {detail.contact && (
                <Link href={`/contacts/${detail.contact.id}`}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    Ver contacto <ExternalLink className="h-3 w-3" />
                  </Button>
                </Link>
              )}
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 px-4 py-4 bg-muted/20">
              <MessageList messages={messages} />
            </ScrollArea>

            {/* Composer */}
            <div className="p-3 border-t border-border bg-card">
              {sendError && (
                <div className="mb-2 flex items-center gap-1.5 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />{sendError}
                </div>
              )}
              <div className="flex gap-2 items-end">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                  placeholder="Escribe un mensaje... (Enter para enviar)"
                  className="min-h-[40px] max-h-32 resize-none text-sm"
                  rows={1}
                />
                <Button
                  onClick={sendMessage}
                  disabled={!draft.trim() || sending}
                  size="icon"
                  className="gradient-primary border-0 shadow-md shadow-indigo-500/20 shrink-0 h-10 w-10"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* RIGHT — contact panel */}
      {detail && (
        <div className="w-80 border-l border-border bg-card hidden lg:flex flex-col">
          <ContactPanel detail={detail} />
        </div>
      )}
    </div>
  );
}

// ---------- Sub-components ----------
function MessageList({ messages }: { messages: MessageRow[] }) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="text-center text-muted-foreground text-sm py-8">
        Sin mensajes todavía.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((m) => (
        <div key={m.id} className={cn("flex", m.direction === "outbound" ? "justify-end" : "justify-start")}>
          <div className={cn(
            "max-w-[72%] rounded-2xl px-4 py-2.5 text-sm shadow-sm",
            m.direction === "outbound"
              ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white rounded-br-sm"
              : "bg-card border border-border text-foreground rounded-bl-sm"
          )}>
            <div className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</div>
            <div className={cn(
              "text-[10px] mt-1.5 flex items-center gap-1",
              m.direction === "outbound" ? "text-white/60 justify-end" : "text-muted-foreground"
            )}>
              {formatTime(m.createdAt)}
              {m.direction === "outbound" && (
                <span className="font-bold">
                  {m.status === "failed" ? "✗" : m.status === "read" ? "✓✓" : m.status === "delivered" ? "✓✓" : "✓"}
                </span>
              )}
            </div>
            {m.errorMessage && (
              <div className="text-[10px] text-red-200 mt-1">Error: {m.errorMessage}</div>
            )}
          </div>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}

function ContactPanel({ detail }: { detail: ConversationDetail }) {
  const [linking, setLinking] = useState(false);
  const linkContact = useMemo(
    () => async () => {
      // Naive flow: create a contact from this conversation
      setLinking(true);
      try {
        const res = await fetch("/api/contacts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: detail.customerName || detail.customerPhone,
            phone: detail.customerPhone,
            source: "whatsapp",
          }),
        });
        if (res.ok) {
          const created = await res.json();
          // Link it
          await fetch(`/api/conversations/${detail.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contactId: created.id }),
          });
          window.location.reload();
        }
      } finally {
        setLinking(false);
      }
    },
    [detail]
  );

  return (
    <ScrollArea className="flex-1">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <UserIcon className="h-6 w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold truncate">
              {detail.contact?.name ||
                detail.customerName ||
                detail.customerPhone}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {detail.customerPhone}
            </div>
          </div>
        </div>

        <Separator className="my-4" />

        {detail.contact ? (
          <div className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground">Email</div>
              <div className="text-sm">{detail.contact.email || "—"}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Empresa</div>
              <div className="text-sm">{detail.contact.company || "—"}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Score</div>
              <div className="text-sm">{detail.contact.score}/100</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Temperatura</div>
              <Badge variant="secondary">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full mr-1",
                    tempColor(detail.contact.temperature)
                  )}
                />
                {tempLabel(detail.contact.temperature)}
              </Badge>
            </div>
            <Separator />
            <Link href={`/contacts/${detail.contact.id}`}>
              <Button className="w-full" variant="outline">
                Ver ficha completa
                <ExternalLink className="h-3 w-3 ml-2" />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-3">
              Este número no está en tus contactos.
            </p>
            <Button
              onClick={linkContact}
              disabled={linking}
              className="w-full"
              variant="outline"
            >
              {linking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Crear contacto
                </>
              )}
            </Button>
          </div>
        )}

        <Separator className="my-4" />

        <div className="text-xs text-muted-foreground">
          <div>Línea: {detail.whatsappNumber?.label || "—"}</div>
          <div>{detail.whatsappNumber?.displayPhone || ""}</div>
        </div>
      </div>
    </ScrollArea>
  );
}

function NoNumbersPlaceholder() {
  return (
    <div className="p-6 text-center text-sm text-muted-foreground space-y-2">
      <AlertCircle className="h-8 w-8 mx-auto opacity-50" />
      <p>No tienes números de WhatsApp conectados.</p>
      <Link href="/chat/settings">
        <Button size="sm" variant="outline">
          <Plus className="h-4 w-4 mr-1" />
          Conectar número
        </Button>
      </Link>
    </div>
  );
}
