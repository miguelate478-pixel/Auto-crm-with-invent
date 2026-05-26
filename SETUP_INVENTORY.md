# Módulo de Inventario (Fase 3)

Catálogo de productos, control de stock, integración con deals.

## Qué incluye

### Páginas

- **`/products`** — Catálogo completo: tabla con búsqueda, filtros (categoría, tipo, stock bajo), KPIs (productos activos, servicios, stock bajo, valor de inventario).
- **`/products/categories`** — Gestión de categorías (crear, editar, eliminar).
- **Sección "Productos del deal"** en la página de cada deal — agregar productos a un deal, ver subtotal, IGV (18%), total.

### Funcionalidades

- ✅ Productos con marca, categoría, BTU, voltaje, tecnología (atributos HVAC)
- ✅ Productos vs servicios (los servicios no descuentan stock)
- ✅ Control de stock con alertas de stock bajo (configurable por producto)
- ✅ Movimientos de stock: entrada, salida, ajuste manual, devolución, pérdida
- ✅ Historial completo de movimientos (audit trail)
- ✅ Snapshot de stock después de cada movimiento (reconstrucción de historia)
- ✅ Precios en céntimos (sin errores de float)
- ✅ Cálculo automático de IGV (18%) en cotizaciones
- ✅ **Descuento automático de stock cuando un deal pasa a etapa "ganado"**
- ✅ Devolución automática de stock si se quita un producto de un deal ganado

### Tablas en la base de datos

- `product_categories` — Categorías (Split Inverter, Servicios, etc.)
- `products` — Catálogo
- `stock_movements` — Audit trail de cambios de stock
- `deal_products` — Many-to-many: productos vendidos por deal

## Inicializar

```bash
# Esto crea las tablas nuevas y carga el catálogo HVAC demo
# (18 productos + 7 categorías reales para Clima Power)
npm run init:seed
```

Si ya tienes datos:

```bash
# Solo agrega las tablas nuevas (no toca contactos/deals existentes)
npm run init
```

## Catálogo demo incluido

Cuando ejecutas `npm run init:seed`, se cargan:

### Categorías (7)

1. Split Inverter
2. Split Convencional
3. Multi-Split
4. Cassette / Ducto
5. Portátil
6. Servicios
7. Repuestos & Accesorios

### Productos (18 items)

Splits Inverter de LG (9k/12k/18k/24k BTU), Samsung WindFree 12k, Daikin Eco
12k, Midea Xtreme 12k. Splits convencionales LG y York. Multi-split LG 2x1.
Cassette Daikin 36k. Portátil Midea 12k. **Servicios** de instalación
residencial/comercial, mantenimiento, recarga de gas. **Accesorios** tubería
de cobre y soportes.

Los precios son **referenciales** del mercado peruano. Edítalos a los tuyos.

## Flujo típico de venta

```
Lead llega → Crear contacto → Crear deal
       ↓
Agregar productos al deal (botón "Agregar" en sección Productos del deal)
       ↓
Calcular cotización automática (subtotal + IGV + total)
       ↓
[En la Fase 4: generar PDF y enviar por WhatsApp]
       ↓
Mover deal a "Ganado" → STOCK SE DESCUENTA AUTOMÁTICAMENTE
       ↓
[En la Fase 5: emitir boleta/factura en SUNAT]
```

## Comportamiento del stock automático

**Cuando un deal pasa a etapa marcada como `is_won`:**

- Por cada producto del deal que **no haya sido descontado todavía** (`stock_deducted = false`)
- Si el producto **rastrea stock** y **no es servicio**, se crea un movimiento tipo `out` y se actualiza `products.stock`
- Se marca la línea como `stock_deducted = true` para evitar doble descuento
- **Si no hay stock suficiente** se loguea un warning pero **el deal sí avanza** (no bloqueamos la venta — pero queda registrado)
- **Servicios y productos sin tracking** se ignoran (no afectan stock)

**Cuando quitas un producto de un deal ya ganado:**

- Si la línea tenía `stock_deducted = true`, se crea un movimiento `return` que **devuelve el stock**

## Movimientos manuales de stock

Desde `/products`, click en el ícono ⇅ junto a cualquier producto:

| Tipo | Efecto | Cuándo usar |
|---|---|---|
| **in** — Entrada | Suma al stock | Compra a proveedor, restock |
| **out** — Salida | Resta del stock | Venta directa fuera del CRM, uso interno |
| **adjust** — Ajuste | Delta firmado (+/-) | Corrección manual ("conté y son 10, no 12" → ajuste -2) |
| **return** — Devolución | Suma al stock | Cliente devuelve un equipo |
| **loss** — Pérdida | Resta del stock | Merma, robo, daño, vencido |

**Todos los movimientos quedan en el historial** del producto con motivo y fecha.

## Atributos técnicos HVAC

Cada producto puede tener atributos en JSON (`products.attributes`). El form de
producto te da inputs para 3 clave:

- **BTU** — capacidad frigorífica (9000, 12000, 18000, 24000, 36000)
- **Voltaje** — 220V, 380V
- **Tecnología** — Inverter, Convencional

Si necesitas más (refrigerante, área cubierta, eficiencia energética), edita
el JSON directamente desde la API o agrega más campos al form.

## Limitaciones intencionales (Fase 3)

- 🔲 **Sin imágenes de productos** (campo `imageUrl` existe pero no hay UI de subida)
- 🔲 **Sin variantes** (color, tamaño) — para HVAC normalmente no se necesita
- 🔲 **Un solo almacén** (no hay tabla `warehouses` aún)
- 🔲 **Sin series individuales** (cada equipo es contable, no se trackea por serie)
- 🔲 **Sin reserva de stock** (el descuento es al ganar, no antes)

Cualquiera de estos se puede agregar en una fase futura si tu operación lo
requiere.

## Próximas fases

- **Fase 4:** Generar cotización PDF a partir de los productos del deal + enviar por WhatsApp
- **Fase 2:** Agente IA en WhatsApp que **consulta este inventario** y arma cotizaciones
- **Fase 5:** Facturación electrónica SUNAT (vía Nubefact u otro PSE) usando los datos de productos
