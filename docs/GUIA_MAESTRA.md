# FinMentor: Guia Maestra de Ingenieria Inversa y Arquitectura (De Cero a Produccion)

Documento rector para construir, endurecer y lanzar **FinMentor** paso a paso desde Pop!_OS en VS Code y terminal, combinando la disciplina didactica de **Think it** con los hallazgos reales de `REVERSE_ENGINEERING.md` y `RE_AUDIT_REPORT.md`.

---

## 1. Reglas de Colaboracion (Metodo Paso a Paso)

1. **Nada de reescrituras ciegas en AI Studio:** El prototipo visual y de frontend ya cumplio su funcion. A partir de la Fase 0 se trabaja localmente en `~/finmentor` con **VS Code + terminal Pop!_OS + Git**, bloque por bloque.
2. **Validacion obligatoria en cada paso:** Todo cambio se prueba en terminal (`npm test`, `tsc`, `cargo test`, `pytest`, `ruff`) y se revisa su salida real antes de avanzar al siguiente bloque.
3. **Acuerdo Equilibrado (3 puntos de vista):**
   - **Global desde el dia 1:** Se mantienen los **10 presets globales + `Otro pais / Personalizado`**, idioma independiente `ES | EN`, 12/13/14 pagas y parser regional (`1,234.56` y `1.234,56`).
   - **Honestidad fiscal por capas:** Panama lleva calculo progresivo detallado y versionado (`Ley 462 de 2025` / `Art. 700` sujetos a validacion externa); los otros paises se etiquetan con transparencia como *"estimacion referencial editable"*.
   - **Stack completo en rebanadas verticales:** Construimos **React PWA + Rust (`finmentor-core`) + FastAPI (`uv`) + PostgreSQL + IA Hibrida**, pero **spec-first y por rebanadas funcionales** (*walking skeleton* temprano), nunca portando bugs ni saltando pruebas.

---

## 2. Entorno Real Confirmado (Pop!_OS 24.04 LTS)

| Recurso / Herramienta | Estado Verificado | Regla Operativa |
|---|---|---|
| CPU / Flags | Intel Core i7-9750H (6c/12t), `avx2 fma` | Apto para Ollama CPU y compilacion nativa. |
| Memoria RAM | 23.11 GiB totales (~4.9 GiB libres con navegador) | Cerrar pestanas pesadas antes de compilar Rust o correr modelos 7B en Ollama. |
| Disco NVMe | 365 GB disponibles (`17%` usado) | Espacio amplio para dependencias y artefactos. |
| GPU | Intel UHD 630 (`integrated`). **GTX 1650 inservible** | **PROHIBIDO** CUDA/drivers NVIDIA en local. Todo entrenamiento va a **Google Colab**. |
| Docker / Bun | **No disponibles / descartados en local** | Trabajo 100% nativo en Pop!_OS (`npm`, `uv`, `rustup`, Postgres nativo o gestionado en **Render**). |
| Toolchains ya listos | `git 2.43`, `node v22.24`, `npm 10.9.9`, `python 3.12.3`, `uv 0.13.8`, `ollama 0.40.16` | Unificar gestor JS en **`npm` (`package-lock.json`)** y eliminar `bun.lock`. |
| Dictado por voz | `Handy` (`F9`) | No tocar configuracion de audio, PipeWire ni Wayland. |
| Video de lanzamiento | `ffmpeg 6.1.1` + `ffprobe` instalados | Compositor CPU con Playwright; TTS (`edge-tts` / `piper`) o `narration.wav` propio para PR #22. |
| Despliegue objetivo | **Render** (FastAPI + PostgreSQL) y **Vercel / Render Static** (PWA) | Sin dependencia de contenedores locales en tu laptop. |

---

## 3. Identidad Visual Oficial (Ritmo Compartido, viva en `src/index.css`)

Cualquier ajuste de interfaz, landing page o video debe preservar los tokens oficiales activos en `src/index.css` y `src/components/BrandLogo.tsx`:

- **Modo Claro (`[data-tema="claro"]`):** canvas `#F7F5EF`, superficie `#FFFFFF`, sutil `#EFEDE4`, borde `#D2D9D4` (hairline `#E2E7E2`, control `#7B8C88`), texto `#18343B`, secundario `#566B70`, accion `#086C75` (hover `#06565D`, tinta `#FFFFFF`), menta `#7AD692`, coral `#E06D53`, positivo `#297A4D`, cautela `#A35912` (calibrado AA en PR #16), deuda `#AD4136` (calibrado AA `4.86:1` sobre `#F9E6E0` en PR #19).
- **Modo Oscuro (`.dark`, `[data-tema="oscuro"]`):** canvas `#102328`, superficie `#17343A`, sutil `#1E3E44`, borde `#406068` (hairline `#2A474D`, control `#7C9296`), texto `#F6F8F2`, secundario `#B2C6C8`, accion `#56D4C3` (tinta `#0B2024`), menta `#7AD692`, coral/deuda `#FF8176` (soft `#3A2421`), cautela `#FFC05A` (soft `#3B2E16`), positivo `#7AD692`.
- **Firma visual:** Logo de dos arcos conectados (**M implicita** en espacio negativo) con puntos terminales coral, borde perimetral degradado `--fm-grad-perimeter` (`#56D4C3 -> #7AD692 -> #FFC05A -> #FF8176` en oscuro; `#086C75 -> #297A4D -> #FFC05A -> #E06D53` en claro) en hover/focus y cuatro *washes* atmosfericos de esquina (`--fm-atmo-*`).
- **Tipografia y UX:** `Bricolage Grotesque` (titulares), `DM Sans` (texto), `IBM Plex Mono` con `tabular-nums` (cifras), cero jerga tecnica en la UI, cero gradientes morado/cian, cero certificaciones o bancos inventados y soporte estricto a `prefers-reduced-motion`.

---

## 4. Diagnostico Consolidado de Partida

### Fortalezas a preservar
- `43/43` pruebas unitarias base y `tsc --noEmit` en verde.
- Exportador/importador seguro sin `xlsx` (`read-excel-file` + `write-excel-file`), `.xls` bloqueado, escape de formulas en CSV/XLSX (`=`, `+`, `-`, `@`, `\t`, `\r`) y deteccion de duplicados por conteo (multiset).
- Fallback determinista del Tutor cuando no hay red, sin `dangerouslySetInnerHTML` y sin llaves `VITE_*` expuestas.

### Bloqueos P0/P1 detectados (obligatorios antes de escalar)
1. **Higiene de artefactos y build:** `17 MB` de PDFs, capturas y video en `public/assets/aistudio/`; conflicto `esbuild ^0.25.0` vs `vite 8.4.2`; doble lockfile (`bun.lock` + `package-lock.json`); `start` atado a `tsx` de desarrollo; `7` advisories moderados en `npm audit --omit=dev`.
2. **Privacidad inconsistente:** `privacySettings.localOnly` no bloquea `/api/mentor`; claim "100% anonimo" falso frente a pregunta libre sin redactar; regex de IBAN sensible solo a mayusculas (`[A-Z]`).
3. **Integridad de datos:** Cambiar de persona reemplaza datos reales sin confirmacion ni snapshot; `storageService` silencia errores de guardado/borrado; no llama `navigator.storage.persist()`; `exportJson` no tiene restauracion validada.
4. **Cuatro bugs numericos reales:**
   - `computeBudgetSummary` suma todo el historial sin filtrar por periodo `YYYY-MM`.
   - Cuatro bugs de fecha UTC (Quick Log tras 19:00 UTC-5, Excel `getUTC*`, `dd/mm/yyyy` crudo, dedupe sin normalizar).
   - Parser numerico convierte `"1,234"` en `1.234` y `"12,500"` en `12.5`.
   - Tasa plana con 13 o 14 pagas multiplica doble y cobra de mas (ej. `2,000 x 14` al `15%` da `4,900` en lugar de `4,200`).
5. **Producto y servidor:** `server.ts` en `0.0.0.0:3000` sin rate limit, timeout ni validacion de esquema; deuda desconectada del ledger; ledger sin edicion ni *undo*; sin envelopes/goals reales; modales sin hook `useDialog` (focus trap/Escape); sin routing; fuentes externas de Google.

---

## 5. Arquitectura Objetivo del Monorepo

```text
finmentor/
├── AGENT.md                      # Reglas permanentes para agentes en VS Code / OpenCode
├── README.md                     # Documentacion real y comandos de arranque
├── LICENSE
├── .gitignore                    # Excluye node_modules, dist, dev-dist, .venv, target, .env, *.gguf
├── .github/workflows/ci.yml      # Lint + tests TS/Rust/Python + Playwright + audit
├── docs/
│   ├── adr/                      # Decisiones de arquitectura (ADRs)
│   ├── audits/                   # REVERSE_ENGINEERING.md y RE_AUDIT_REPORT.md
│   └── finance-spec.md           # Especificacion matematica canonica (dinero, fechas, impuestos)
├── packages/
│   └── contracts/
│       └── golden-fixtures.json  # Casos dorados compartidos (TS, Rust y Python)
├── apps/
│   └── web/                      # Frontend React 19 + TS + Tailwind v4 + Vite PWA
├── crates/
│   └── finmentor-core/           # Core puro determinista en Rust (PyO3 server-first, WASM despues)
├── services/
│   └── api/                      # Backend FastAPI (uv) + Pydantic v2 + Alembic + PostgreSQL
├── database/
│   └── migrations/               # Migraciones SQL / Alembic versionadas
├── ai_pipeline/                  # Dataset sin PII, evals, Modelfile Ollama y cuaderno Colab Unsloth
└── evals/                        # Pruebas de factualidad, tool-calling, PII y red-teaming
```

---

## 6. Plan Cronologico Paso a Paso (Fases 0 a 5)

> **Estado real en `main` (`6c9b764`):** Fases 0, 1, 2 (`services/api` con auth, CRUD, analytics, backup, Alembic y `finmentor-core` PyO3) y 3 completadas (PRs #11 a #19). CI activo con 4 jobs en verde (`web-and-server`, `e2e-web`, `rust-and-python`, `api-postgres`), `130/130` tests unitarios, `12/12` E2E Playwright + `axe-core` WCAG 2.1 AA, code splitting con `index` en `270.68 kB` (`80.48 kB` gzip) y PWA offline con 77 entradas precacheadas.
>
> **Secuencia inmediata:** PR #20 (guia + kit Product Hunt) -> PR #21 (Landing Page publica) -> PR #22 (pipeline `ffmpeg` + video narrado en ingles) -> Fase 4 (IA hibrida opt-in) -> Fase 5 (despliegue y lanzamiento).

### FASE 0: Higiene, Git y Red de Seguridad P0 (Sin instalar Rust ni Postgres aun)
- **Paso 0.1:** Inspeccionar `.gitignore`, `package.json` y `.aistudio/`. Mover/eliminar los `17 MB` de `public/assets/aistudio/` para que nunca entren al build publico.
- **Paso 0.2:** Quedarse con `package-lock.json` (borrar `bun.lock`), resolver `esbuild` y limpiar dependencias sin uso (`motion` si aplica), crear `README.md`, `LICENSE` y `AGENT.md`, guardar auditorias en `docs/audits/` e inicializar Git con primer commit limpio.
- **Paso 0.3 (Privacidad y Datos P0):**
  - Hacer que `localOnly === true` corte `askFinMentor` antes de cualquier `fetch` (con test unitario de 0 red).
  - Actualizar copy veraz (quitar "100% anonimo"), mostrar preview de payload y redactar PII en cliente (IBAN case-insensitive, tarjetas/cuentas, emails, telefonos).
  - Snapshot rotativo antes de cambiar persona o resetear + confirmacion explicita + errores visibles de `storageService` (`aria-live`) + `navigator.storage.persist()` + **restauracion JSON validada por esquema**.
- **Paso 0.4 (Cierre temporal del prototipo Express):** Compilar `server.ts` para no usar `tsx` en `start`, añadir timeout, rate limit, validacion con `zod` y modelo por env mientras preparamos FastAPI.
- **Gate de salida:** `npm install` limpio sin `--legacy-peer-deps`, `npm run lint`, `npm test` y `npm run build` en verde, y ninguna accion destructiva pierde datos.

### FASE 1: Especificacion Matematica + Core Determinista en Rust (`PyO3` Server-First)
- **Paso 1.1:** Redactar `docs/finance-spec.md` (dinero en unidades menores / `Decimal` como strings en JSON, fechas locales `YYYY-MM-DD`, redondeo, formulas de Panama, tasa plana 12/13/14 pagas, deudas y limite 360 meses) y crear `packages/contracts/golden-fixtures.json`.
- **Paso 1.2:** Corregir los 4 bugs en el motor TypeScript actual contra los fixtures dorados:
  - `computeBudgetSummary(state, period)` filtrando por `YYYY-MM` + fechas relativas en demos.
  - Utilidad unica de fecha local en `QuickLogSheet`, `excelService` e `importerService`.
  - Parser de importes por locale (`1,234.56` vs `1.234,56`) con seleccion visible en importacion.
  - Anualizacion unica de tasa plana (`annualTax = annualBase * rate`, `taxPerPayment = annualTax / annualPayments`).
- **Paso 1.3:** Instalar Rust nativo (`rustup`, `rustc`, `cargo`, `maturin`) en Pop!_OS.
- **Paso 1.4:** Construir `crates/finmentor-core` (puro, sin I/O, sin reloj de sistema; recibe `today`, `tz` y tablas versionadas como entrada) + `PyO3` (`allow_threads`) pasando **exactamente** `golden-fixtures.json` en `cargo test` y `pytest`. *(WASM entra despues cuando el contrato este congelado).*
- **Gate de salida:** 100% de coincidencia entre fixtures dorados en TS, Rust (`cargo test`) y Python (`pytest`).

### FASE 2: Walking Skeleton Backend (`FastAPI` + `uv` + `PostgreSQL`)
- **Paso 2.1:** Crear `services/api` con `uv` (FastAPI, Pydantic v2, SQLAlchemy async + `asyncpg`, Alembic, `argon2-cffi`, `httpx`, `ruff`, `pytest`).
- **Paso 2.2:** Definir el contrato de privacidad estricto en arquitectura:
  - **Modo 1: Local-only (default):** IndexedDB + backup cifrado local; cero llamadas a API/IA nube/Postgres.
  - **Modo 2: Cuenta Nube (opt-in):** PostgreSQL (en **Render Postgres** o Postgres local nativo sin Docker) con tablas `users`, `profiles`, `accounts`, `transactions` (`bigint` unidades menores + `currency`, `date`), `debts`, `budgets`, `audit_logs`, `tenant_id` y `ON DELETE CASCADE`.
- **Paso 2.3:** Endpoints `/api/v1/health`, `/api/v1/ready`, auth real (JWT + Argon2id / refresh), CRUD de movimientos/presupuesto calculado via `finmentor_core` (Rust PyO3) y migracion validada desde JSON local hacia Postgres.
- **Gate de salida:** Walking skeleton probado de punta a punta (login -> movimiento -> presupuesto del mes con Rust -> export/backup -> llamada tutor), tests de autorizacion e inyeccion pasando.

### FASE 3: UX Real de Producto y Accesibilidad WCAG 2.2 AA
- **Paso 3.1:** Edicion inline de movimientos y snackbar "Deshacer" (5-10s); deuda conectada a pagos del ledger; indicador explicito a 360 meses sin liquidar; `QuickLogSheet` adaptado por moneda.
- **Paso 3.2:** Envelopes por categoria con alertas `80%/100%`, metas de ahorro y deteccion confirmada de recurrentes; preview de mapeo de columnas en importacion y limite anti-expansion XML/ZIP previo en XLSX.
- **Paso 3.3:** Hook compartido `useDialog` (Escape, focus trap, scroll lock, `inert` en fondo, retorno de foco), skip link, routing con deep links (`/overview`, `/ledger`, `/simulator`, `/tutor`), fuentes `@fontsource` autoalojadas, `lang` sincronizado y `vite-plugin-pwa` con `registerType: 'prompt'`.
- **Gate de salida:** Auditoria `axe-core` sin errores criticos, navegacion completa por teclado y movil `360 px` en claro/oscuro.

### FASE 4: IA Hibrida Propia (`Tool Calling` + `RAG` + `Ollama` + `Groq/Gemini` + `Colab`)
- **Paso 4.1 (Seguridad IA primero):** El LLM **nunca** hace aritmetica financiera; usa *tool calling* hacia `finmentor-core` y **RAG** sobre guias financieras y leyes versionadas con cita y fecha.
- **Paso 4.2 (Enrutador Hibrido en FastAPI):**
  - Respeto estricto de `localOnly` (en modo offline/local usa motor determinista en cliente, o **Ollama CPU** en escritorio si el usuario corre la version local).
  - En nube: modelos base en **Groq** / **Gemini** con timeout `AbortController`, cuota por usuario, logs sin PII y redaccion de PII en cliente antes de salir.
- **Paso 4.3 (Fine-tuning en Google Colab, opcional tras evals):** Entrenar `Qwen/Qwen2.5-7B-Instruct` con Unsloth 4-bit (split `90/10` sin PII, formato ChatML) solo si las *evals* muestran que mejora tono bilingue y disciplina de *tool calling*; exportar `GGUF q4_k_m` para `ollama create finmentor-ai`. *(Nota: Groq sirve catalogo fijo, no pesos GGUF propios; si se despliega el modelo propio en nube, usar vLLM/Together/OpenRouter).*
- **Gate de salida:** Suite `evals/` en verde (factualidad, 0 calculos inventados, rechazo seguro, 0 fuga PII y latencia medida).

### FASE 5: Landing Page, Video de Lanzamiento, CI/CD y Salida al Publico
- **Paso 5.0A (PR #21, Landing Page Publica):** Construir la landing page de alto impacto visual con el ritmo dinamico, transiciones fluidas e interactividad de referencia (tipo `revolte.ai`), ejecutada 100% con la identidad oficial **Ritmo Compartido** (`#102328` / `#17343A` / `#56D4C3` / `#7AD692` / `#FFC05A` / `#FF8176` en base oscura, bandas de contraste en `#F7F5EF` / `#086C75`, `--fm-grad-perimeter` y `Bricolage Grotesque` / `DM Sans` / `IBM Plex Mono`).
  - **Estructura objetivo (12 secciones):**
    1. Header flotante translucido (`Ritmo Compartido`, enlaces cortos, selector `ES | EN`, `Probar demo` / `Abrir FinMentor`).
    2. Hero oscuro atmosferico con *washes* animados sutiles y **caja interactiva de intencion** con chips rapidos (`Calcular quincena`, `Plan de deudas`, `Importar movimientos`, `Transporte hibrido`) que abren la app directo en ese flujo.
    3. Showcase de video interactivo con marco luminoso (`finmentor-hero-loop.mp4` sin audio + boton para reproducir la version narrada en ingles con subtitulos) y barra de **hechos reales** (`0 bancos vinculados`, `Local-Only por defecto`, `10 paises`, `ES / EN`, `Matematica exacta`). Prohibido inventar logos de bancos o sellos tipo `SOC 2` / `GDPR`.
    4. Manifiesto editorial corto + 3 pilares (`Control real`, `Privacidad por diseno`, `Cuentas verificables`).
    5. Modelo operativo de 3 pasos con tabs animados (`1. Elige tu ciclo`, `2. Organiza tus gastos`, `3. Decide con claridad`).
    6. Showcase dividido de 6 modulos con vista previa central interactiva (Presupuesto, Transporte hibrido, Deudas Avalancha/Bola de nieve, Nomina por pais, Tutor contextual, Archivos locales).
    7. Selector de modo (`Solo en este equipo`, `Excel y CSV sin bancos`, `PWA offline`, `Nube opcional` marcado como proximamente).
    8. Galeria filtrable de 6 escenarios (`Todos`, `Quincenal`, `Independiente`, `Deudas`, `Transporte`) enlazados a los perfiles demo reales.
    9. Diagrama animado de flujo (`Tus datos -> Motor exacto -> Presupuesto -> Tutor -> Decision`), dejando explicito que la IA nunca calcula dinero.
    10. Tarjetas de audiencia (`Quincenal`, `Independientes y gig`, `Familias con metas`).
    11. Grid de privacidad honesta (4 tarjetas reales: `Cero accesos bancarios`, `Modo Local-Only real`, `Archivos en tu equipo`, `Aviso educativo`) + bloque de contraste con metricas verificables (`100%` determinista / `0` cuentas bancarias conectadas).
    12. Acordeon FAQ en banda clara (`#F7F5EF`), CTA final atmosferico y footer limpio con descargo educativo.
  - **Reglas tecnicas:** Ruta/entry separada o lazy para no inflar el bundle de la PWA, `prefers-reduced-motion`, cero estilos en linea innecesarios, SEO/OpenGraph reales, `axe-core` WCAG 2.1 AA y prueba `360px` sin overflow.
- **Paso 5.0B (PR #22, Video Narrado en Ingles y Kit Product Hunt):** Pipeline 100% por codigo en CPU (`ffmpeg 6.1.1` + Playwright + Chromium ya instalados, sin CUDA). Captura pantallas reales en ingles + tarjetas animadas HTML/SVG con **Ritmo Compartido**, combina narracion en ingles (TTS neuronal via `edge-tts` / `piper` o `narration.wav` propio) y genera:
  - `launch/finmentor-ph-16x9.mp4` (`1920x1080`, `30fps`, `~65s`, listo para Product Hunt).
  - `launch/finmentor-hero-loop.mp4` (loop ligero sin audio para el showcase de la landing).
  - `launch/finmentor-captions-en.srt` y `launch/finmentor-poster.png`.
  - Todo el material textual, guion y checklist viven en `docs/PRODUCT_HUNT_KIT.md`.
- **Paso 5.1:** GitHub Actions sin Docker obligatorio (`cargo test`/`clippy`, `pytest`/`ruff`, `tsc`/`vitest`/`Playwright + axe`, `npm audit`, `gitleaks`, presupuesto maximo de tamano en `dist/`).
- **Paso 5.2:** Despliegue continuo: Backend FastAPI + Rust wheel + PostgreSQL en **Render**; PWA estatica en **Vercel / Render Static** con headers CSP/security reales.
- **Paso 5.3:** Revision legal/fiscal externa de Panama y textos por pais (Ley 81 de Panama, terminos, privacidad), simulacro de restauracion de backups y salida escalonada (Alpha privada -> Beta abierta -> Product Hunt y alianzas).

---

## 7. Plantilla Lista para `~/finmentor/AGENT.md`

Copia este bloque como `AGENT.md` en la raiz de `~/finmentor` si trabajas con agentes en VS Code / OpenCode:

```markdown
# AGENT.md - Reglas de Ingenieria para FinMentor

## Entorno Local (Pop!_OS 24.04 LTS)
- CPU: Intel i7-9750H (6c/12t, avx2+fma) | RAM: 23.11 GiB | Disco NVMe: 365 GB libres.
- GPU: Intel UHD 630 (integrated). NVIDIA GTX 1650 defectuosa: PROHIBIDO usar CUDA o drivers NVIDIA.
- Sin Docker en local ni bun: usar Node 22 + npm, Python 3.12 + uv, Rust nativo y Postgres nativo o Render.
- No tocar configuracion de audio, Wayland ni Handy (F9).

## Principios de Trabajo
1. Trabajar paso a paso en rebanadas verificables; prohibido hacer big-bang o reescrituras sin tests.
2. Nunca romper la estetica oficial Ritmo Compartido (src/index.css), ES|EN independiente ni Excel seguro (read-excel-file/write-excel-file, prohibido xlsx).
3. El LLM nunca calcula dinero: toda aritmetica vive en el nucleo determinista (TS corregido -> Rust finmentor-core) con dinero en unidades menores o Decimal.
4. Si privacySettings.localOnly es true, cero peticiones a IA nube, sync o analytics.
5. Verificar siempre con pruebas reales (tsc, npm test, cargo test, pytest, ruff) despues de cada bloque.
```
