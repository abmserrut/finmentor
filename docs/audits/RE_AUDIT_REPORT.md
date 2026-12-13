# FinMentor — Re-auditoría read-only y plan de producción

**Fecha:** 12 dic 2026  
**Alcance:** auditoría estática de código, tests y `npm audit --omit=dev`. No se inició servidor, no se abrió `.env`, no se modificó ningún archivo.  
**Convención:** explicación en español; rutas, tipos, funciones y campos en inglés.  
**Límite de esta entrega:** el contenido se generó en Plan mode; este archivo es la versión persistida sin cambios de fondo.

---

## 1. Dictamen ejecutivo

FinMentor tiene una base conceptual y visual por encima de la media: local-first real, tipado de dominio claro, 43 tests pasando, `tsc` limpio, tokens de diseño sólidos y un tutor con fallback offline determinista. **No está listo para lanzarse con datos financieros reales**, no por falta de features, sino porque falla en las tres cosas que un usuario financiero no perdona:

1. **Los números mensuales son incorrectos** en cuanto el historial supera un mes.
2. **Los datos se pueden perder** al cambiar de persona, al fallar IndexedDB o al no existir restauración de backup.
3. **Las promesas de privacidad no coinciden con el comportamiento**: `localOnly` no bloquea el envío a IA y “100% anónimo” no es sostenible con pregunta libre.

| Dimensión | Nota | Comentario |
|---|---:|---|
| Visión de producto | 8/10 | Mentor financiero local-first, multi-país, con educación y simuladores. |
| Calidad visual / design system | 8/10 | Tokens, tipografía, modo oscuro, `prefers-reduced-motion`, numerals tabulares. |
| Corrección del motor financiero | 3/10 | Período, fechas, importes y anualización fiscal tienen bugs verificables. |
| Integridad y durabilidad de datos | 3/10 | Sin restore, errores silenciados, borrado sin confirmación, sin `storage.persist()`. |
| Privacidad real | 4/10 | El resumen agregado es razonable; el claim absoluto y el toggle inerte no. |
| Seguridad del endpoint IA | 3/10 | Sin auth, rate limit, timeout ni validación de esquema; arranque con `tsx`. |
| UX de flujos financieros | 6/10 | Buen onboarding y simuladores; faltan edición, undo, períodos y presupuestos reales. |
| Accesibilidad | 4/10 | Solo el tutor maneja Escape; el resto de modales no atrapa foco ni aísla fondo. |
| Preparación de producción | 2/10 | `start` con dependencia de desarrollo, artefactos de 17 MB en `public/`, sin CI. |
| Cobertura de tests | 6/10 | Buena en servicios puros; nula en rutas, IndexedDB real, browser y E2E. |

**Veredicto:** prototipo avanzado y valioso; producto financiero, todavía no. El orden correcto no es añadir features, sino **cerrar las fugas de confianza** y luego profundizar el producto.

---

## 2. Verificación del informe previo (`REVERSE_ENGINEERING.md`)

### 2.1 Lo que acierta y debe conservarse

El informe previo es sólido y honesto en su método. Confirma estos hallazgos, que siguen vigentes:

- **Suma presupuestaria sin ventana temporal** (`financeService.ts:52–141`). Correcto: los totales históricos se etiquetan como mensuales.
- **`localOnly` inerte** (`mentorService.ts:636–645`; `HubAboutPrivacyViews.tsx:332–366`). Correcto: solo se comprueba `aiEnabled`.
- **Claim “100% anónimo” no garantizado** (`TutorDrawer.tsx:272–274`; `TeacherView.tsx:91–95,199`; `server.ts:52–63`). Correcto: la pregunta libre no se redacta.
- **Errores de persistencia silenciados** (`storageService.ts:252–276,278–301`). Correcto: se ignora el fallo y la UI puede aparentar éxito.
- **Backup solo exporta, no restaura** (`App.tsx:438–447`; `storageService.ts:304–312`). Correcto.
- **`start` usa `tsx`** (`package.json:9`), que está en `devDependencies` (`package.json:37`). Correcto.
- **Endpoint IA sin hardening** (`server.ts:42–46,52–150,205–206`). Correcto: sin auth, rate limit, timeout ni cuota.
- **7 vulnerabilidades moderadas** en `npm audit --omit=dev`. Correcto; la salida reciente muestra la cadena `write-excel-file → archiver-node → minimatch/readdir-glob`, y el informe previo documentó además la de `vite-plugin-pwa/workbox`. No aplicar `--force`.

También acierta en lo estructural: contrato `MentorRequest`/`MentorResponse` limpio, matriz Real vs Mock, distinción entre estimador fiscal y cálculo legal, y disciplina de “No verificado”.

### 2.2 Correcciones de severidad y de arquitectura

**1. El informe previo dice “no se asigna P0”. Discrepo.**  
No hay un P0 de exploit demostrado, pero sí **P0 de lanzamiento**:

- pérdida silenciosa de datos,
- métricas centrales incorrectas,
- promesa de privacidad contradicha por el código,
- endpoint de coste IA expuesto sin control.

Un producto financiero no necesita un pentest exitoso para bloquearse: le basta con perder datos o mentir en privacidad. La clasificación correcta es **P0 de producto**, no “P1 técnico”.

**2. La propuesta de FastAPI + PostgreSQL + Rust es prematura.**  
El informe previo la matiza al final (“no iniciar Rust/PostgreSQL hasta que exista requisito”), pero el “Diseño objetivo” la presenta como camino principal. Para el estado actual:

- **No migrar a FastAPI todavía.** El backend solo tiene health y mentor; endurecer Express con `helmet`, `zod`, `express-rate-limit`, timeout y modelo por variable de entorno es suficiente y mucho más barato.
- **No introducir PostgreSQL** hasta que exista multiusuario/sync. IndexedDB con stores por entidad y backup versionado cubre el caso local.
- **No introducir Rust** sin cuello de botella medido. El motor es determinista y pequeño; primero corregir matemática y añadir tests.

**3. El informe previo no cuestiona el “budget” como concepto.**  
`computeBudgetSummary` no compara contra límites: suma y categoriza gasto real. No hay envelopes, goals ni límites por categoría. Llamarlo “presupuesto” eleva la expectativa del usuario y no la cumple.

### 2.3 Omisiones concretas del informe previo

| Omisión | Por qué importa | Evidencia |
|---|---|---|
| Normalización de fechas en 4 puntos | Corrompe orden, filtros, dedupe y reportes | `QuickLogSheet.tsx:75`; `excelService.ts:189–196`; `importerService.ts:199–206,542–548` |
| Parser de importes con coma de miles | Convierte `1,234` en `1.234` y `12,500` en `12.5` | `importerService.ts:166–187` |
| Anualización de tasa plana con 13/14 pagas | Sobrecarga el ISR anual fuera de Panamá | `payrollService.ts` (verificado ejecutando el servicio; ver §4.4) |
| Artefactos de AI Studio en `public/` | 17 MB de PDFs, capturas y video servidos en producción; posible fuga de diseño | `public/assets/aistudio/` |
| Reemplazo de estado al elegir persona | Pérdida de datos sin confirmación ni snapshot | `App.tsx:148–182` |
| Fechas de demo fijas en nov 2026 | Los demos quedarán vacíos al añadir filtro de período | `personasData.ts` |
| Edición/undo/confirmación en ledger | Borrar es irreversible y sin confirmación | `LedgerCsvView.tsx:675–686`; `App.tsx:400–405` |
| Envelopes, goals, `isRecurring` muerto | El “presupuesto” no prescribe; lo recurrente no se usa | `types/finance.ts:136`; grep sin lectores |
| Deuda desconectada del ledger | Pagar una deuda no reduce el saldo ni el payoff | `financeService.ts:184–285`; `SimulatorEmpowermentView.tsx` |
| Accesibilidad de todos los modales | Solo `TutorDrawer` maneja Escape; el resto no atrapa foco | `QuickLogSheet`, `PayrollModal`, `ProfileWizardModal`, `AppTourModal` |
| Quick Log con importes fijos por divisa | `3.5`, `45`, `35` son absurdos en COP/ARS/CLP | `QuickLogSheet.tsx:22–32` |
| Ingreso siempre categoría `savings` | Distorsiona el desglose | `QuickLogSheet.tsx:79` |
| Sin routing ni deep links | El botón atrás sale de la app; no se puede compartir una vista | `App.tsx` (estado local de tab) |
| PWA/SEO incompletos | `lang="en"` fijo, sin `og:image`, sin screenshots/shortcuts, fuentes externas | `index.html:2–31`; `vite.config.ts:22–53` |
| Sin CI, LICENSE ni README propio | El README sigue siendo boilerplate de AI Studio | `README.md`; raíz sin `.github/` ni `LICENSE` |

---

## 3. Hallazgos nuevos por severidad

### P0 — bloquean lanzamiento con datos reales

#### P0-1. Métricas mensuales calculadas sobre totales históricos
**Evidencia:** `financeService.ts:52–141`.  
`computeBudgetSummary` suma todas las transacciones sin filtrar por período. Además, el ingreso mensual toma `max(monthly salary, all-time transaction income)` (`58–65`), no suma ni reconcilia. `buildAnonymizedSummary` hereda el error (`455–473`), así que el tutor IA recibe cifras infladas.

**Ejemplo:** salario 2.000/mes, 6 meses de gastos de 300/mes. El “ingreso mensual” puede salir 12.000 y el “free cashflow” 10.200. El runway, la ratio de supermercado y los consejos del tutor se construyen sobre esa ficción.

**Fix:** introducir un `Period` explícito (`YYYY-MM` o rango), filtrar por `tx.date` antes de agregar, separar métricas “del período” de “históricas”, y mostrar el período junto a cada KPI. Añadir fixtures multi-mes y tests de borde de mes/zona horaria.

**Aceptación:** con 12 meses de datos, los KPIs de enero solo incluyen enero; el salario y los ingresos por transacción se concilian sin doble conteo; el resumen IA declara el período.

#### P0-2. Pérdida de datos al cambiar de persona o “empezar en blanco”
**Evidencia:** `App.tsx:148–182`.  
Seleccionar una persona reemplaza el estado completo sin confirmación, sin snapshot y sin backup automático. Si además el guardado falla en silencio (§P0-5), el usuario no tiene forma de recuperar nada.

**Fix:** antes de cualquier reemplazo, crear snapshot local rotativo (por ejemplo, últimos 5 estados con timestamp); pedir confirmación explícita; ofrecer “descargar backup antes de continuar”; y mantener un modo “demo” separado del estado real.

**Aceptación:** cambiar de persona nunca destruye el estado anterior sin una copia recuperable; el usuario ve un aviso claro y puede cancelar.

#### P0-3. Privacidad contradicha por el código
**Evidencia:** `mentorService.ts:636–645` solo comprueba `aiEnabled`; `HubAboutPrivacyViews.tsx:332–366` presenta el toggle como “solo en este equipo”; `TutorDrawer.tsx:272–274` y `TeacherView.tsx:91–95,199` afirman “100% anónimo”; `server.ts:52–63` solo recorta y limita a 600 caracteres, sin redactar PII.

**Impacto:** un usuario puede activar “solo local”, escribir “debo 5.000 a Banco X, mi nombre es…”, y el texto sale al proveedor. El claim absoluto es legal y reputacionalmente insostenible.

**Fix inmediato (sin IA):**
- Hacer que `localOnly === true` cortocircuite `askFinMentor` antes de cualquier `fetch`.
- Cambiar el copy a algo verificable: “Tu pregunta y un resumen agregado se envían al proveedor de IA cuando el tutor está activo”.
- Añadir preview del payload antes de enviar y consentimiento por sesión.
- Redactar patrones de PII en cliente (nombres propios no son fiables; al menos cuentas, tarjetas, IBAN, emails, teléfonos).
- Nunca registrar la pregunta en logs del servidor.

**Aceptación:** con `localOnly` activo no existe ninguna petición de red al endpoint IA; el texto visible coincide con el comportamiento; un test unitario lo verifica.

#### P0-4. Endpoint IA expuesto y arranque no productivo
**Evidencia:** `server.ts` fija `3000` y `0.0.0.0`, sin auth, rate limit, CORS, Helmet, timeout ni cuota; devuelve el mensaje crudo del proveedor (`172–181`); no valida el esquema de `anonymizedSummary` (`158–170`). `package.json:9` usa `tsx server.ts` y `tsx` está en `devDependencies`.

**Impacto:** cualquiera que alcance el puerto puede consumir tu clave Gemini; un error del proveedor puede filtrar detalles operativos; un despliegue que omita devDependencies no arranca.

**Fix:** compilar `server.ts` a `dist-server/` con `esbuild` o `tsc`; `start` debe ejecutar `node dist-server/server.js`; validar entorno al arrancar; añadir `helmet`, `cors` con allowlist, `express-rate-limit`, `zod`, timeout con `AbortController`, modelo por `GEMINI_MODEL` con allowlist, errores genéricos y logs con redacción. Escuchar en `127.0.0.1` por defecto o detrás de proxy.

**Aceptación:** `npm ci --omit=dev && npm run build && npm start` funciona; una petición sin token/limit recibe 401/429; un error del proveedor no revela el mensaje original.

#### P0-5. Durabilidad: guardado silencioso, wipe falso y sin restore
**Evidencia:** `storageService.ts:252–276` ignora errores de IndexedDB y localStorage; `278–301` resuelve el wipe aunque falle; `App.tsx:438–447` no informa éxito/fallo de exportación; no hay `navigator.storage.persist()`.

**Fix:** propagar errores a la UI con toast persistente y reintento; confirmar escritura antes de cambiar de pantalla; `await navigator.storage.persist()` al primer guardado; wipe que verifique y reporte; restauración JSON con validación de esquema y versión; backup automático antes de operaciones destructivas.

**Aceptación:** simular cuota llena/IndexedDB bloqueada produce un error visible; el wipe solo confirma si borró; restaurar un backup válido reconstruye el estado y uno inválido se rechaza sin romper la app.

---

### P1 — corrompen datos o erosionan confianza

#### P1-1. Cuatro bugs de fecha
- **Quick Log usa UTC:** `new Date().toISOString().slice(0,10)` (`QuickLogSheet.tsx:75`). En Panamá (UTC-5), después de las 19:00 se registra el día siguiente.
- **Excel usa getters UTC:** `excelService.ts:189–196` puede desplazar un día en zonas negativas.
- **Importador no normaliza `dd/mm/yyyy`:** `importerService.ts:199–206` solo reconoce ISO; el resto queda como string y rompe orden/filtros.
- **Dedupe con fecha cruda:** `importerService.ts:542–548` no deduplica la misma transacción si cambia el formato de fecha.

**Fix:** una única utilidad `parseLocalDate`/`toLocalIsoDate` con tests en `America/Panama`, `Europe/Madrid` y `Asia/Tokyo`; normalizar todas las fechas a `YYYY-MM-DD` local antes de persistir; migrar datos existentes.

#### P1-2. Parser de importes con coma de miles
**Evidencia:** `importerService.ts:166–187`.  
`"1,234"` se interpreta como `1.234` y `"12,500"` como `12.5`. En mercados hispanos es un formato común; el error es silencioso y multiplica o divide importes.

**Fix:** heurística por locale + opción explícita en el preview de importación (“formato de número: 1.234,56 / 1,234.56”); tests con ambos formatos y con monedas sin decimales (CLP, COP).

#### P1-3. Anualización de tasa plana con 13/14 pagas
**Evidencia:** verificado ejecutando `computePayrollBreakdown(2000, 'gross', 'monthly_14', cfgES)`:

```text
grossPerCycle: 2000
annualTaxableBase: 27999.96
annualIncomeTax: 4900
monthlyIncomeTax: 350
flatIncomeTaxPct: 15
expected annual at 15%: 4199.99
```

El ISR mensual se calcula sobre la base normalizada `14/12` y luego se multiplica por 14 pagas: resulta un 17,5% efectivo sobre 28.000, no el 15% declarado. Sobrecarga de 700/año en este ejemplo. Afecta a cualquier preset no-PA con 13 o 14 pagas y tasa plana.

**Fix:** anualizar una sola vez: `annualTax = annualTaxableBase * flatRate`; derivar la retención por paga como `annualTax / annualPayments`. Añadir tests para 12/13/14 pagas en ES, MX, CO, BR, AR, UY. Verificar además que el neto por paga y el neto anual cuadran.

#### P1-4. La deuda no está conectada al ledger
Pagar una deuda con una transacción `debt_payment` no reduce el saldo de `debts`; el simulador sigue usando el saldo estático. El usuario ve un payoff que ignora sus pagos reales.

**Fix:** al registrar un pago, ofrecer “aplicar a deuda X”; reducir principal; registrar interés estimado; recalcular timeline. O, mínimo, marcar la deuda como “saldada” y excluirla del simulador.

#### P1-5. Ledger sin edición, undo ni confirmación
**Evidencia:** `LedgerCsvView.tsx:675–686`; `App.tsx:400–405`.  
Borrar es inmediato e irreversible. No se puede editar un movimiento ni deshacer. En una app financiera, un dedo equivocado no puede costar una transacción.

**Fix:** edición inline; borrado con confirmación o snackbar “Deshacer” de 5–10 s; selección múltiple; filtros por período; agrupación por día/mes.

#### P1-6. “Presupuesto” sin envelopes, goals ni recurrentes
No hay tipo `Budget` con límite por categoría; `isRecurring` se escribe pero nunca se lee; no hay goals de ahorro. El usuario no puede responder “¿cuánto me queda para comer este mes?”.

**Fix:** envelopes por categoría con límite mensual, barra de progreso y alerta al 80/100%; goals con aportes; detección de recurrentes a partir de historial y confirmación del usuario; “safe-to-spend” diario.

#### P1-7. 17 MB de artefactos de AI Studio en producción
**Evidencia:** `public/assets/aistudio/` contiene dos PDFs de ~7 MB, capturas y un `.mp4`; Vite copia `public/` a `dist/`. No hay referencias en `src/` (grep sin coincidencias). También existe `.aistudio/` con artefactos y logs.

**Impacto:** bundle inflado, tiempo de instalación PWA peor, y exposición pública de material de diseño/capturas que puede contener información interna.

**Fix:** mover a un directorio fuera de `public/` o eliminar; añadir regla de CI que falle si `dist/` supera un presupuesto de tamaño; revisar `.aistudio/` y excluirlo del repo si no es necesario.

#### P1-8. Datos demo con fechas fijas
`personasData.ts` usa transacciones de nov 2026. Al implementar el filtro de período, los demos aparecerán vacíos si el mes actual no coincide. Además, elegir persona reemplaza datos reales (P0-2).

**Fix:** generar fechas relativas al mes actual (`monthsAgo(n)`), marcar el modo demo como efímero y no persistente, y separar `demoState` del `appState`.

#### P1-9. Sin persistencia durable del almacenamiento
No se llama `navigator.storage.persist()`. El navegador puede desalojar IndexedDB bajo presión. Para una app financiera local-first, esto es crítico.

**Fix:** solicitar persistencia tras el onboarding; mostrar estado (“almacenamiento protegido / no protegido”); incluir backup exportable como red de seguridad.

#### P1-10. Accesibilidad incompleta en todos los modales
Solo `TutorDrawer` maneja Escape y tiene `role="dialog"`/`aria-modal`; `QuickLogSheet`, `PayrollModal`, `ProfileWizardModal`, `AppTourModal`, el menú móvil y el diálogo de wipe no atrapan foco, no bloquean scroll del fondo ni devuelven el foco al trigger. No hay skip link. Los charts SVG no tienen tabla/descripción accesible.

**Fix:** hook reutilizable `useDialog` (focus trap, Escape, scroll lock, `inert` del fondo, retorno de foco); skip link; `aria-live` para errores de guardado; alternativa textual para charts; revisión con axe + teclado + lector de pantalla. Los tap targets de 34–38 px cumplen el mínimo de 24 px de WCAG 2.2 AA, pero quedan por debajo de la recomendación táctil de 44 px.

#### P1-11. Sin routing ni deep links
El estado de pestaña es local; el botón atrás sale de la app; no se puede enlazar “Simulador” o “Tutor” desde fuera. Para PWA instalada, esto rompe la expectativa de navegación.

**Fix:** React Router o hash routing con rutas `/overview`, `/ledger`, `/simulator`, `/teacher`, `/hub`; preservar scroll; deep link a un período (`/ledger/2026-12`).

#### P1-12. PWA/SEO/i18n de producción
- `index.html` fija `lang="en"` (`index.html:2`); el idioma se corrige tras hidratar.
- No hay `og:image`, `canonical`, `robots.txt` ni JSON-LD.
- Manifest sin `screenshots`, `shortcuts`, `categories`, `display_override`.
- `includeAssets` no incluye el icono maskable, aunque sí está en `manifest.icons` (`vite.config.ts:15–21,33–52`).
- `devOptions.enabled: true` en la config de build (`vite.config.ts:88–91`).
- Fuentes de Google externas (`index.html:26–31`) con caché de un año (`vite.config.ts:57–85`): fuga de IP/referrer y dependencia de terceros.
- Brasil tiene preset (`BR`) pero no hay UI `pt-BR`.

**Fix:** `lang` dinámico o prerender; autoalojar fuentes con `@fontsource` y `font-display: swap`; completar manifest; desactivar dev SW en producción; `og:image` real; `robots`/`canonical`; evaluar `pt-BR` antes de promocionar Brasil.

#### P1-13. Cadena de suministro
7 moderadas en `npm audit --omit=dev`. No son exploits demostrados, pero la cadena de exportación Excel merece atención. No aplicar `--force`; actualizar en rama controlada, revisar advisories y añadir `npm audit` a CI con umbral acordado.

#### P1-14. Documentación y empaquetado
`README.md` sigue siendo el boilerplate de “Run and deploy your AI Studio app”; no hay `LICENSE`, `.github/`, Dockerfile ni configuración de despliegue. Para un repo que va a producción, esto es deuda de entrega, no cosmética.

---

### P2 — mejoras relevantes, no bloqueantes

- **Quick Log con importes fijos por divisa** (`QuickLogSheet.tsx:22–32`): usar mediana de transacciones del usuario o presets por país; permitir editar antes de guardar.
- **Ingreso siempre `savings`** (`QuickLogSheet.tsx:79`): añadir categoría de ingreso o `income` explícito.
- **Timeout de cliente ausente** (`mentorService.ts:648`): `AbortController` con 15–20 s y mensaje de reintento.
- **Benchmarks de supermercado sin fuente/fecha**: mostrar “referencia editable, no dato oficial” y versionar.
- **`syncPending` muerto** (`storageService.ts:314–327`; `types/finance.ts:137`): eliminar o implementar sync; no dejar campos que prometen algo inexistente.
- **`motion` sin uso directo** y dependencias de build en `dependencies`: separar runtime/build.
- **Sin code splitting**: `PayrollModal`, `Simulator`, `read-excel-file`/`write-excel-file` pueden cargarse con `React.lazy`/dynamic import.
- **Sin virtualización del ledger**: con miles de filas, `filtered.map` renderiza todo.
- **Sin error boundary global**: un fallo de render deja pantalla blanca.
- **Sin CI/E2E**: añadir Playwright + axe-core en flujos críticos.

---

## 4. Los cuatro bugs que cambian números (detalle)

### 4.1 Período
`computeBudgetSummary` no recibe fecha ni período. Todo lo que depende de él queda contaminado: KPIs de Overview, free cashflow, ratio de supermercado, runway, deuda disponible y resumen IA.

**Diseño mínimo:**

```ts
type Period = { year: number; month: number };
const inPeriod = (date: string, p: Period) => date.startsWith(`${p.year}-${String(p.month).padStart(2, '0')}`);
```

- `computeBudgetSummary(state, period)`.
- `computeAllTimeSummary(state)` separado y etiquetado como histórico.
- Selector global de período en Overview/Ledger.
- Default: mes actual; si no hay datos, el mes más reciente con datos (importante para demos).
- Tests: 12 meses, borde 31/01 → 01/02, UTC-5, cambio de año.

### 4.2 Fechas
Una sola utilidad, no cuatro implementaciones. Guardar siempre `YYYY-MM-DD` local. Para Excel, construir la fecha desde los componentes locales del `Date` del parser, no desde `getUTC*`. Para el importador, detectar formato por columna y pedir confirmación si es ambiguo (`03/04/2026`).

### 4.3 Importes
El parser debe recibir una preferencia regional. Heurística segura:

- Si hay ambos separadores, el último es decimal.
- Si solo hay coma y exactamente 2 decimales, coma decimal.
- Si solo hay coma y 3 dígitos, es miles, no decimal.
- Si solo hay punto y 3 dígitos, es miles.
- Monedas de 0 decimales (CLP, COP en contexto) no inventan centavos.

Tests: `1,234`, `12,500`, `1.234,56`, `1,234.56`, `1234`, `-45,90`, `(45,90)`.

### 4.4 Anualización fiscal
La tasa plana debe aplicarse una vez al año:

```ts
const annualTax = roundCents(annualTaxableBase * flatIncomeTaxPct / 100);
const taxPerPayment = roundCents(annualTax / annualPayments);
```

No `monthlyTax = normalizedMonthlyBase * rate` y luego `monthlyTax * annualPayments`. Añadir un test que compare `sum(taxPerPayment) ≈ annualTax` y que el tipo efectivo sea el declarado.

**Nota:** para Panamá, el camino progresivo es distinto y no parece afectado por este bug; aun así, la validación legal sigue pendiente (§10).

---

## 5. Privacidad y seguridad

### 5.1 Qué sale realmente por el tutor

| Dato | ¿Sale? | Evidencia | Riesgo |
|---|---|---|---|
| Pregunta libre | Sí, hasta 600 caracteres | `server.ts:52–63` | Puede contener nombres, bancos, deudas, direcciones. |
| Resumen agregado (7 campos) | Sí | `financeService.ts:455–473`; `mentorService.ts:648–654` | Agregados incorrectos por período; no identifica personas. |
| Nombre/ID de perfil | No en el resumen | `buildAnonymizedSummary` | La pregunta libre puede incluirlo. |
| Transacciones individuales | No en el resumen | Igual | No se envían salvo que el usuario las escriba. |
| `localOnly` | No bloquea | `mentorService.ts:636–645` | El toggle es decorativo. |
| API key | Solo servidor | `server.ts:30–41`; grep sin `VITE_*` | Correcto; no expuesta al cliente. |
| Logs del servidor | No se observan | `server.ts` | Pero se devuelve el error crudo del proveedor. |

### 5.2 Claims que deben cambiar

- “100% anónimo” → “Tu pregunta y un resumen agregado se envían al proveedor de IA; no enviamos tu nombre ni tus transacciones individuales”. Solo si además se redacta PII.
- “0 nombres o cuentas enviados” → verdadero solo para el resumen, falso para la pregunta libre.
- “Guardar solo en este equipo” → debe implicar cero llamadas a IA; hoy no lo implica.
- “Respaldo en la nube” / “sync multi-dispositivo” → marcar claramente como no disponible o eliminar de la UI.

### 5.3 Checklist de hardening del servidor

- [ ] `helmet` con CSP compatible con Vite/PWA.
- [ ] `cors` con allowlist de origen.
- [ ] `express-rate-limit` por IP y por sesión; cuota diaria de tokens.
- [ ] `zod` para `mode`, `region`, `profileMode`, `question` y cada campo numérico del resumen (rangos, finitos, moneda allowlist).
- [ ] Timeout de proveedor con `AbortController` (por ejemplo 20 s) y 504 genérico.
- [ ] Modelo por `GEMINI_MODEL` con allowlist; no hardcodear `gemini-4-hydrogen`.
- [ ] Errores genéricos al cliente; log interno con `requestId` y sin PII.
- [ ] Límite de body ya existe (256 kb); añadir límite de respuesta.
- [ ] `/api/health` (liveness) y `/api/ready` (comprueba clave/modelo).
- [ ] Bind a `127.0.0.1` por defecto o proxy inverso con TLS.
- [ ] `start` compilado; `NODE_ENV=production`; validación de entorno al arranque.
- [ ] Tests de rutas: 400, 401/429, 502/503/504, timeout, esquema inválido.

### 5.4 Datos en reposo y dispositivo compartido

IndexedDB y localStorage guardan el estado completo en texto plano. Para una app local-first es aceptable como decisión, pero debe explicarse. Si se quiere elevar:

- Cifrado opcional con passphrase (WebCrypto AES-GCM) para el backup y, opcionalmente, para el store.
- Bloqueo por PIN/biometría al abrir (WebAuthn), con recuperación clara.
- Wipe que borre IndexedDB, localStorage, Cache Storage y service worker, verificando cada paso.
- Copia automática antes de operaciones destructivas.

**Fortalezas actuales:** no hay `dangerouslySetInnerHTML`, el CSV escapa fórmulas (`=`, `+`, `-`, `@`), se usa BOM/CRLF, y los enlaces externos llevan `rel="noopener noreferrer"`. No se encontraron secretos en el repo (solo el placeholder de `.env.example`).

---

## 6. UX/UI, Leyes de UX y web moderna

### 6.1 Leyes aplicadas al producto

| Ley | Observación | Acción |
|---|---|---|
| **Jakob** | Un ledger financiero se espera editable, con undo y transferencias | Añadir edición, undo, confirmación y tipos `transfer`/`income`. |
| **Fitts** | Acciones primarias y tap targets de 34–38 px | Mínimo 44 px en móvil; CTA inferior fijo en sheets. |
| **Hick** | Quick Log con 8+ presets y grid de categorías | 4 presets contextuales + “más opciones”. |
| **Miller** | Overview con muchas tarjetas y métricas | Agrupar en “Este mes”, “Objetivos”, “Deuda”, “Patrimonio”. |
| **Tesler** | El usuario debe elegir período, formato de fecha, moneda y categoría | Absorber complejidad: período por defecto, parseo por locale, categoría sugerida editable. |
| **Doherty** | Confirmaciones bloqueantes para todo | Optimistic UI + undo para lo reversible; confirmación solo para destructivo. |
| **Peak-End** | Onboarding y exportación son momentos clave | Cerrar el onboarding con “tu primer número” y la exportación con confirmación clara. |
| **Aesthetic-Usability** | Design system fuerte | Conservar; no rehacer la UI al corregir datos. |
| **Von Restorff** | Varias acciones compiten | Un solo CTA primario por pantalla. |
| **Goal-Gradient** | No hay goals | Añadir progreso visible de ahorro/deuda. |
| **Loss Aversion** | El simulador ya muestra interés ahorrado | Enfatizar “ahorras X en intereses”, no vergüenza. |
| **Commitment** | Onboarding largo | Micro-compromiso: “registra tu primer gasto” antes de pedir más datos. |

### 6.2 Accesibilidad WCAG 2.2 AA

- [ ] Focus trap + Escape + scroll lock + retorno de foco en todos los modales.
- [ ] `inert`/`aria-hidden` del contenido de fondo.
- [ ] Skip link al `main`.
- [ ] `aria-live` para guardado/exportación/errores.
- [ ] Charts con tabla alternativa o `aria-describedby`.
- [ ] Navegación completa por teclado en categorías y presets.
- [ ] Contraste de texto y estados de foco visibles.
- [ ] `prefers-reduced-motion` ya implementado: conservar.
- [ ] Tests con `axe-core` en CI y smoke manual con lector de pantalla.

### 6.3 Web moderna / PWA

- **Routing:** deep links y botón atrás; estado de período en URL.
- **Code splitting:** `React.lazy` para Simulator/Payroll/Excel; `manualChunks` para vendor.
- **Service worker:** `registerType: 'prompt'` en una app financiera para no recargar a mitad de una edición; pantalla “actualización disponible”.
- **Manifest:** `screenshots`, `shortcuts` (“Registrar gasto”, “Abrir tutor”), `categories: ['finance', 'productivity']`, `display_override`.
- **Offline:** página de fallback clara; indicador de “sin conexión, datos locales”.
- **Fuentes:** autoalojadas, `preload` de la principal, `font-display: swap`.
- **Imágenes:** nada de PDFs/video en `public/`; presupuesto de bundle en CI.
- **SEO:** `og:image`, `canonical`, `robots.txt`, JSON-LD `SoftwareApplication`; `lang` correcto desde el primer paint si se prerenderiza.
- **Rendimiento:** virtualizar ledger; `content-visibility: auto` en listas largas; medir LCP/INP en móvil de gama media.
- **Observabilidad:** error boundary + reporte opt-in y anonimizado; no telemetría por defecto.

### 6.4 Microcopy y confianza

- Cambiar “presupuesto” por “gasto del mes” mientras no existan envelopes.
- Mostrar junto a cada KPI: período, moneda y fuente (“calculado con 23 movimientos”).
- Añadir “¿Cómo se calcula?” en deuda, runway y nómina.
- Errores humanos con acción: “No pudimos guardar. Reintentar / Descargar backup”.
- Empty states que enseñan: “Aún no hay movimientos este mes. Importa un CSV o registra el primero”.
- No usar testimonios ni cifras inventadas; la confianza se gana con transparencia.

---

## 7. Backlog creativo de alto valor

### Quick wins (≤1 día cada uno)

1. **Selector de período global** con default al mes actual o al último con datos.
2. **Undo de borrado** con snackbar de 5–10 s.
3. **Confirmación de wipe** con texto claro y backup previo.
4. **Enforcement de `localOnly`** + test unitario.
5. **Preview del payload IA** antes de enviar.
6. **Eliminar “100% anónimo”** hasta que sea verdad.
7. **Backup automático antes de cambiar persona**.
8. **`navigator.storage.persist()`** y estado visible.
9. **Autoalojar fuentes** y eliminar artefactos de `public/`.
10. **Presets de Quick Log por moneda/mediana** y categoría de ingreso correcta.
11. **`aria-modal` + Escape + focus trap** con un hook compartido.
12. **Tests de fechas, importes y anualización**.

### Medium (1–2 semanas)

1. **Envelopes y goals**: límites por categoría, progreso, alertas 80/100%, aportes a objetivos.
2. **Recurrentes**: detección desde historial, confirmación, calendario de vencimientos.
3. **Deuda conectada al ledger**: pagos que amortizan, interés estimado, payoff real.
4. **Cuentas/wallets y transferencias**: separar personal/negocio, evitar doble conteo.
5. **Import mapping**: previsualización, selección de columnas, formato de fecha/número, plantillas por banco.
6. **Backup cifrado + restore versionado**: AES-GCM con passphrase, validación de esquema, migraciones.
7. **Routing + deep links** y estado de período en URL.
8. **Accesibilidad completa** y auditoría WCAG 2.2 AA.
9. **CI + Playwright + axe**: flujos onboarding, quick log, import, export, tutor, wipe.
10. **Datos demo relativos** y modo demo efímero.

### Big bets (1–3 meses)

1. **Sync multi-dispositivo con cifrado E2E** (solo si hay demanda real; define identidad, recuperación y retención).
2. **Modo hogar/compartido** con presupuesto conjunto y privacidad por miembro.
3. **Open banking** vía agregador regulado; requiere backend, compliance y consentimiento.
4. **Coach con citas y confianza**: cada respuesta muestra qué números usó, período y supuestos; modo offline por reglas.
5. **OCR de recibos on-device** para registrar gastos sin subir imágenes.
6. **Modo micro-negocio**: ingresos/gastos separados, ITBMS/IVA estimado, facturas y “paquete para contador”.
7. **Calendario financiero**: pagos, nómina, décimo, suscripciones y “money date” semanal.
8. **“Safe-to-spend” diario** con explicación y ajuste por objetivos.
9. **Simulador de mudanza de país** usando los presets de nómina y costo de vida.
10. **Plan de 13er mes** para Panamá/LATAM: ahorro, deuda o inversión.

---

## 8. Roadmap right-sized a producción

| Fase | Duración | Entregables | Criterio de salida |
|---|---:|---|---|
| **0. Red de seguridad** | 1 semana | `localOnly` real; copy veraz; backup/restore; snapshot antes de persona; errores visibles; `storage.persist()`; quitar 17 MB; `start` compilado | Ninguna acción destructiva pierde datos sin recuperación; los claims coinciden con el código. |
| **1. Corrección** | 2 semanas | Motor de período; fechas locales; parser de importes; anualización fiscal; datos demo relativos; tests multi-mes/timezone/locale | KPIs correctos en 12 meses y 3 zonas horarias; ISR anual coincide con la tasa declarada. |
| **2. Seguridad y ops** | 2 semanas | Auth/rate limit/schema/timeout; modelo por env; errores genéricos; CSP/headers; fuentes locales; CI con audit/build/test | `npm ci --omit=dev && npm run build && npm start` funciona; endpoint resiste abuso básico; sin P1 de audit. |
| **3. UX y accesibilidad** | 2 semanas | Edición/undo/confirmación; selector de período; diálogos accesibles; skip link; charts alternativos; routing/deep links; empty states | Flujos completos por teclado; axe sin errores críticos; botón atrás funciona. |
| **4. Producto** | 3–4 semanas | Envelopes/goals/recurrentes; deuda integrada; cuentas/transferencias; import mapping; backup cifrado | Presupuesto cerrado de principio a fin; pagos de deuda reflejados; importación revisable. |
| **5. Lanzamiento** | 2 semanas | Legal por país; privacidad/términos; retención; incident response; observabilidad; backup drill; assets de tienda/PWA | Checklist de lanzamiento firmado; restore probado; política publicada; monitoreo activo. |

**Dependencias:** no empezar Fase 4 sin Fase 1; no prometer sync sin Fase 2 y diseño de identidad; no añadir países sin validación fiscal y idioma.

**Arquitectura:** mantener React/PWA + Express endurecido. Migrar solo el endpoint IA a un servicio aparte si el volumen lo exige. Postgres cuando exista multiusuario. Rust, nunca antes de un benchmark que lo justifique.

---

## 9. Matriz de intervención para el agente maestro

| Hallazgo | Archivos | Cambio | Test / aceptación |
|---|---|---|---|
| Período | `financeService.ts`, `OverviewView.tsx`, `LedgerCsvView.tsx` | `Period` + filtros + selector | Multi-mes, borde de mes, cambio de año |
| Fechas | `QuickLogSheet.tsx`, `excelService.ts`, `importerService.ts` | Utilidad local única | UTC-5, UTC+1, UTC+9 |
| Importes | `importerService.ts` | Parser por locale + preview | `1,234`, `1.234,56`, negativos |
| ISR plano | `payrollService.ts` | Anualizar una vez | 12/13/14 pagas, tipo efectivo |
| Privacidad | `mentorService.ts`, `TutorDrawer.tsx`, `HubAboutPrivacyViews.tsx` | `localOnly` corta fetch; copy; preview | Test sin red con localOnly |
| Datos | `App.tsx`, `storageService.ts` | Snapshot, restore, errores, persist | Cuota llena, wipe, restore inválido |
| Deuda | `financeService.ts`, `SimulatorEmpowermentView.tsx`, `LedgerCsvView.tsx` | Pagos amortizan | Saldo baja, timeline cambia |
| Ledger | `LedgerCsvView.tsx`, `App.tsx` | Editar, undo, confirmar | Borrar/undo, edición |
| Envelopes | `types/finance.ts`, `financeService.ts`, `OverviewView.tsx` | Límites, goals, recurrentes | 80/100%, progreso |
| Server | `server.ts`, `package.json` | Compilar, validar, limitar | 401/429/504, arranque prod |
| PWA | `index.html`, `vite.config.ts`, `public/` | Lang, manifest, fuentes, artefactos | Lighthouse, install, offline |
| A11y | componentes de modales | Hook `useDialog` | Teclado, axe, foco |

---

## 10. No verificado (límites explícitos)

- **Tratamiento legal del décimo panameño e ISR.** La búsqueda externa sugiere que el ISR sí aplica al décimo y que el Seguro Educativo está exento; el código es direccionalmente consistente, pero **no es asesoría fiscal ni validación legal**. Requiere revisión de un contador/abogado panameño con la normativa vigente.
- **Validez del modelo `gemini-4-hydrogen`.** No se consultó al proveedor; el ID puede no existir o cambiar. Debe ir por variable de entorno validada.
- **Exactitud de tasas de los otros 9 presets.** Son referencias planas editables, no cálculos jurisdiccionales completos. No verificado contra fuentes oficiales 2026.
- **Comportamiento runtime.** No se inició servidor ni navegador; no se probó IndexedDB real, service worker, instalación PWA ni lectores de pantalla.
- **Explotabilidad de los 7 advisories.** No se hizo análisis de alcanzabilidad; solo se leyó la salida de `npm audit`.
- **Contenido de `dist/`.** No se ejecutó build; la presencia de los 17 MB en producción se infiere de que Vite copia `public/`.
- **Legal/compliance.** No hay política de privacidad ni términos revisados; GDPR/CCPA y normativa local quedan fuera de esta auditoría.
- **Disponibilidad y configuración del hosting.** TLS, proxy, headers, backups y monitoreo no forman parte del código revisado.

---

## 11. Fortalezas que deben preservarse

- **43 tests / 6 suites pasando** y `tsc --noEmit` limpio.
- **Separación de servicios** (`financeService`, `storageService`, `mentorService`, `importerService`, `payrollService`) con tipos de dominio claros.
- **Design system** con tokens, tipografía display, numerals tabulares, modo oscuro y `prefers-reduced-motion`.
- **Exportación CSV robusta**: BOM UTF-8, CRLF y escape de fórmulas.
- **Enlaces externos** con `rel="noopener noreferrer"`.
- **Sin secretos en el repo**; la clave Gemini vive solo en el servidor.
- **Local-first real**: no se piden credenciales bancarias; el importador procesa archivos en el navegador.
- **Fallback offline determinista** del tutor, útil cuando no hay red o IA.
- **Presets regionales y disclaimers** que distinguen estimación de cálculo legal.
- **Buenos estados de error puntuales**, como el neto inalcanzable en `PayrollModal`.

---

## 12. Siguiente paso

Este es el contenido completo del informe. Para el agente maestro, el orden recomendado es:

1. Ejecutar la Fase 0 (red de seguridad) antes de cualquier feature nueva.
2. Corregir período, fechas, importes y anualización con tests antes de tocar la UI.
3. Endurecer el endpoint y el arranque de producción.
4. Recién entonces añadir envelopes, deuda integrada y accesibilidad completa.

No se modificó `REVERSE_ENGINEERING.md` ni ningún otro archivo del proyecto para generar este informe.
