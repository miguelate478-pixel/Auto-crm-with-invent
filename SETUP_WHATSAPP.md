# SETUP — Integración WhatsApp (Fase 1)

Guía paso a paso para conectar Auto-CRM con WhatsApp Cloud API de Meta.

---

## Lo que vas a tener al final

- Una pestaña **Chat** en el sidebar del CRM.
- Bandeja de conversaciones tipo WhatsApp Web (lista izquierda, mensajes centro, ficha de contacto derecha).
- Recibes mensajes de clientes automáticamente, ligados a tus contactos por número.
- Respondes desde el CRM y el mensaje llega a WhatsApp del cliente.
- Soporta múltiples líneas (ej. Clima Power Ventas + Personal).

---

## Requisitos previos

1. **Cuenta de Meta Business Manager** (https://business.facebook.com)
2. **App de Meta for Developers** con el producto WhatsApp añadido (https://developers.facebook.com)
3. **Un número de teléfono** registrado en WhatsApp Business Platform que **no** esté siendo usado en la app normal de WhatsApp o WhatsApp Business app.
4. **El CRM corriendo en una URL pública con HTTPS** — Meta no acepta `localhost` para los webhooks.

> Para pruebas: usa **Cloudflare Tunnel** gratis o **ngrok**. Para producción, súbelo a un VPS.

---

## Paso 1 — Crear app en Meta for Developers

1. Ve a https://developers.facebook.com/apps → **Create App**.
2. Tipo de app: **Business**.
3. Una vez creada, en la sección de productos agrega **WhatsApp**.
4. En **WhatsApp → API Setup** verás:
   - Un **número de teléfono de prueba** (puedes usarlo de entrada).
   - Tu **`phone_number_id`** (un número largo, ej. `123456789012345`). Cópialo.
   - Un **token de acceso temporal** (24h). Cópialo. Después generarás uno permanente.

---

## Paso 2 — Configurar tu `.env.local`

En la raíz del proyecto, copia `.env.example` a `.env.local` y completa:

```env
WHATSAPP_WEBHOOK_VERIFY_TOKEN=inventa-una-cadena-larga-aqui-2026
WHATSAPP_ACCESS_TOKEN=EAAxxxxxxxxxxxxxxxxx
```

Guárdalo. **No** subas `.env.local` a git (ya está en `.gitignore`).

---

## Paso 3 — Exponer el CRM con HTTPS (para que Meta lo alcance)

### Opción A: Cloudflare Tunnel (gratis, recomendado)

```bash
# Instalar cloudflared (Windows con winget, Mac con brew, Linux con apt)
winget install --id Cloudflare.cloudflared
# o
brew install cloudflared

# En una terminal aparte, mientras tu CRM corre con `npm run dev`:
cloudflared tunnel --url http://localhost:3000
```

Te dará una URL pública tipo `https://random-words-1234.trycloudflare.com`. Esa es tu URL del CRM expuesta.

### Opción B: ngrok (más simple, gratis con límites)

```bash
ngrok http 3000
```

Te da algo como `https://abcd-12-34-56-78.ngrok-free.app`.

---

## Paso 4 — Registrar el webhook en Meta

1. En tu app de Meta → **WhatsApp → Configuration** → sección **Webhook**.
2. Click **Edit**:
   - **Callback URL:** `https://tu-url-publica.com/api/whatsapp/webhook`
   - **Verify token:** la misma cadena que pusiste en `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
3. Click **Verify and Save**. Si todo está bien, Meta marca como verificado.
4. En **Webhook fields**, suscríbete al menos a: `messages`, `message_status`.

---

## Paso 5 — Conectar el número en el CRM

1. Abre el CRM → menú **Chat** → click en el ícono de **engranaje** (Settings).
2. Click **Conectar número** y llena:
   - **Etiqueta interna:** ej. `Clima Power Ventas`
   - **phone_number_id:** el que copiaste de Meta
   - **Número mostrado:** ej. `+51 999 999 999`
   - **Access token:** déjalo vacío si pusiste uno en `.env`, o ponlo aquí si quieres uno por línea
   - **Por defecto:** márcalo si es tu número principal
3. Guarda.

---

## Paso 6 — Prueba

1. Desde otro celular, envía un mensaje al número de WhatsApp que conectaste.
2. En unos segundos, el mensaje aparece en el CRM en la pestaña **Chat**.
3. Click en la conversación, escribe una respuesta, Enter para enviar.
4. El cliente recibe tu respuesta en su WhatsApp.

> Si el contacto del cliente ya estaba en tu CRM (con el mismo teléfono), la conversación queda enlazada automáticamente. Si no, te aparece un botón **Crear contacto** en el panel derecho.

---

## Limitaciones y notas importantes

### Ventana de 24 horas

WhatsApp solo permite **mensajes libres dentro de 24h** desde el último mensaje del cliente. Si pasaron más de 24h, necesitas usar un **template aprobado por Meta** para iniciar la conversación. Eso lo agregamos en la Fase 4 del roadmap.

### Mensajes multimedia entrantes

La Fase 1 detecta imágenes, documentos y audios pero no los descarga aún (muestra solo `[image]` etc.). La descarga de media va en la siguiente iteración.

### Tu número en la app de WhatsApp

Una vez que conectas un número a Cloud API, **no podrás usarlo en la app de WhatsApp Business** del celular. Es una restricción de Meta. Por eso recomendamos usar un número específico de Clima Power para ventas, no tu personal.

### Costos de Meta

- Conversaciones iniciadas por cliente (alguien te escribe primero): **1,000 gratis al mes**, luego ~US$0.005/conversación.
- Conversaciones iniciadas por ti (templates): ~US$0.06-0.08 c/u en Perú.

Para un agente individual con 50-200 conversaciones/mes, esto sale entre **$0 y $15 al mes**.

---

## Diagnóstico de problemas

**El webhook no se verifica.**
Verifica que `WHATSAPP_WEBHOOK_VERIFY_TOKEN` en tu `.env` sea exactamente igual al que pusiste en Meta. Reinicia el server después de cambiar `.env`.

**Recibo mensajes pero no los veo en el CRM.**
Mira los logs del servidor: probablemente el `phone_number_id` que llega no coincide con ninguno registrado en `/chat/settings`. Agrégalo ahí.

**Envío un mensaje pero el cliente no lo recibe.**
- Verifica que estés dentro de la ventana de 24h del último mensaje del cliente.
- Revisa el token: si es el temporal de 24h, ya expiró — genera uno permanente en Meta Business Settings.

**Error "Recipient phone number not in allowed list" (en sandbox).**
En modo prueba de Meta, solo puedes enviar mensajes a teléfonos registrados como "test recipients". Agrégalos en API Setup → Recipient Phone Numbers, o pasa a producción.

---

## Siguiente fase

Fase 2: **Agente de IA con Claude**. El CRM responde automáticamente a los mensajes entrantes usando Claude como cerebro, califica leads y crea deals solos. Avísame cuando estés listo.
