# FinMentor — ingeniería inversa y pase a producción

## Alcance y dictamen ejecutivo

- Auditoría estática del proyecto actual, sus pruebas y `npm audit --omit=dev`; no se inició ningún servidor ni se leyó `.env`.
- Se excluyeron como evidencia `dev-dist/`, `node_modules/`, `dist/`, `.git/` y `bun.lock`. No se incorporaron sus contenidos a los hallazgos.
- Cada conclusión distingue implementación observada de límites externos. Sin evidencia verificable: **No verificado**.
- Dictamen: PWA local-first funcional para prototipo y cálculos educativos; no equivale a un producto financiero listo para producción ni a un backend multiusuario.
- Evidencia a favor: pruebas unitarias y de regresión de servicios, presets regionales, importación local y cálculo de planilla (`src/services/*.test.ts`).
- Bloqueos principales: suma presupuestaria sin filtrar fechas, envío de pregunta libre y agregados financieros al proveedor IA pese a etiquetas de anonimato, API Gemini expuesta sin controles de abuso en la aplicación, errores de persistencia silenciados y arranque de producción dependiente de `tsx` de desarrollo.

## 1. Higiene, stack y empaquetado

| Comprobación | Resultado basado en código |
|---|---|
| Nombre/script de pruebas | `package.json` declara `name: finmentor`; `test` ejecuta `tsx --test src/services/*.test.ts` (`package.json:2,13`). |
| Stack | React 19, TypeScript, Vite 8, Express 4, `@google/genai`, Tailwind 4 y `vite-plugin-pwa` (`package.json:16–28,37–40`). |
| Excel | `xlsx` no aparece como dependencia declarada; sí están `read-excel-file` y `write-excel-file` (`package.json:15–28`). Las rutas de lectura/escritura se usan en `src/services/excelService.ts:1–2,41–43,66–80`. |
| Exclusiones | `.gitignore` excluye `dev-dist/`, `node_modules/`, `dist/`, `build/` y `coverage/` (`.gitignore:1–6`). `tsconfig.json` solo excluye `dist`, no `dev-dist` (`tsconfig.json:27`). |
| Configuración TS | `noEmit`, `moduleResolution: bundler`, `jsx: react-jsx`; `skipLibCheck: true` (`tsconfig.json:2–28`). |
| Desajuste de arranque | `start` ejecuta `tsx server.ts` (`package.json:9`), pero `tsx` está en `devDependencies` (`package.json:37–40`). `build` solo hace `vite build` (`package.json:8`); no hay script que compile `server.ts`. Con instalación de producción que omita devDependencies, el `start` declarado no tiene su ejecutor. |
| Herramientas en runtime | Vite y plugins de compilación están bajo `dependencies` (`package.json:17–18,26–27`); candidato a separar del runtime desplegado. `motion` (`package.json:22`) no tiene uso directo encontrado en `src/`; `autoprefixer` y `esbuild` (`package.json:34–35`) tampoco muestran uso directo en código/configuración. Su redundancia transitiva: **No verificado**. |
| Metadata/AI Studio | `metadata.json` declara `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (`metadata.json:1–6`); el backend agrega `User-Agent: aistudio-build` (`server.ts:34–41`) y Vite conserva ajustes para `DISABLE_HMR` (`vite.config.ts:117–123`). Hay acoplamiento de entorno que conviene retirar del artefacto de producción. |
| Identidad web | `index.html` define título, descripción, metadatos Open Graph/Twitter e idioma inicial fijo `en` (`index.html:1–19`). React actualiza el idioma del documento desde el perfil (`src/App.tsx:108–110`). |

### Dependencias y audit

- Resultado ejecutado: `npm audit --omit=dev` devuelve **7 vulnerabilidades moderadas**; comando termina con código 1. No se ejecutó `npm audit fix`.
- Rutas afectadas según salida de npm: `vite-plugin-pwa → workbox-build → glob` (avisos `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`) y `write-excel-file → archiver-node/readdir-glob → minimatch` (avisos `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`). `vite-plugin-pwa` y `write-excel-file` son dependencias directas (`package.json:27–28`); salida del comando, no línea de fuente.
- Severidad observada: moderada; no se observó aviso alto/crítico en esa ejecución. Exposición exacta del código a cada advisory: **No verificado**; no implica explotabilidad demostrada.
- La salida de npm sugiere `--force` con retrocesos incompatibles (`vite-plugin-pwa@1.1.0` y `write-excel-file@4.1.1`). No aplicar ese remedio automático; resolver con versiones compatibles y volver a auditar.
- Los rangos del manifiesto usan `^` (`package.json:16–40`); producción debe desplegar desde lockfile revisado y mantener actualización de dependencias en CI.
- No se declara `engines` ni rango mínimo de Node en el manifiesto (`package.json:1–41`); runtime real de producción: **No verificado**.
- `clean` contiene `rm -rf dist dev-dist server.js` (`package.json:11`); no se ejecutó. No incluirlo en pasos de validación solo lectura.
- `tsconfig.json` tiene `allowJs: true` y `skipLibCheck: true`, pero no fija `strict` ni `noUncheckedIndexedAccess` (`tsconfig.json:2–28`). El typecheck pasa, no certifica esos modos estrictos.
- `start` y `dev` comparten el mismo `tsx server.ts` (`package.json:7,9`); la rama `NODE_ENV=production` sirve `dist`, pero no compila ni empaqueta el servidor (`server.ts:185–203`).

## 2. Backend y contrato de IA

### Endpoints observados

| Método/ruta | Entrada | Salida/códigos comprobables | Evidencia |
|---|---|---|---|
| `GET /api/health` | Sin payload. | `200` por defecto; `{status:"ok", service:"finmentor-api"}`. No comprueba Gemini ni base de datos. | `server.ts:48–50` |
| `POST /api/mentor` | JSON: `mode`, `region`, `profileMode`, `question`, `anonymizedSummary` con siete campos numéricos/moneda. Límite Express `256kb`; pregunta recortada, requerida y máximo 600 caracteres. | `400` pregunta vacía/larga; `503` si no hay clave; `502` respuesta IA vacía; en fallo de IA `503` por indisponibilidad o `502` por otros errores; éxito `200` con `answer`, `keyTakeaways`, `mathHighlight`, `warningFlag?`, `source:"gemini_api"`. | `server.ts:13–27,46–68,102–180` |

- Solo se valida la pregunta; `mode`, `region`, `profileMode` y cada valor de `anonymizedSummary` no tienen validación de esquema/intervalos en el servidor (`server.ts:13–27,52–65`).
- `@google/genai` usa `GEMINI_API_KEY` leída del proceso, rechaza placeholder y fija modelo `gemini-4-hydrogen` (`server.ts:30–41,103–111`). La respuesta pide JSON estructurado con schema del SDK; después se hace `JSON.parse` y una aserción TypeScript, no validación runtime independiente (`server.ts:109–136,158–169`).
- Reintenta una vez si el mensaje coincide con `503|UNAVAILABLE`, con espera fija de 600 ms (`server.ts:102–144`). No se configura timeout/deadline ni cancelación para `generateContent` (`server.ts:102–150`); tiempo máximo efectivo: **No verificado**.
- Ante fallos no clasificados, `server.ts` retorna el mensaje crudo del proveedor al cliente (`server.ts:172–180`), lo que puede revelar detalles operativos.
- `mentorService.ts` envía el objeto completo del contrato por `fetch('/api/mentor')`; con respuesta no-2xx o excepción produce una respuesta determinista offline (`src/services/mentorService.ts:633–682`). No es un modelo Ollama local.
- En el cliente el fallback es local si AI está desactivada o no hay conexión; si el endpoint falla, también retorna guía offline y advertencia (`src/services/mentorService.ts:643–682`).

### Red y migrabilidad

- Puerto fijo `3000`; `app.listen(PORT, '0.0.0.0')` escucha en todas las interfaces (`server.ts:11,205–206`). En producción sirve `dist/` y el fallback SPA; en desarrollo monta Vite middleware (`server.ts:185–203`).
- No se configura middleware de CORS, autenticación, autorización, rate limiting, cuota/token budget, Helmet/CSP ni límite de concurrencia en `server.ts:42–210`. Controles en proxy/infraestructura: **No verificado**.
- El límite JSON y longitud de pregunta son controles útiles, pero no protegen contra solicitudes automatizadas/coste Gemini ni timeout agotado. El bind público amplía la superficie si el puerto se expone.
- Contrato conceptual limpio para extraer: request tipado `MentorRequest` y response tipado `MentorResponse` (`src/types/finance.ts:198–224`); implementación aún acopla al endpoint relativo, SDK Gemini, modelo y formato de salida (`server.ts:6,103–136`; `src/services/mentorService.ts:633–682`).
- Migración sugerida: conservar contrato versionado `/api/v1/mentor`, validarlo con Pydantic en FastAPI y encapsular proveedores (Gemini, Ollama CPU) tras una interfaz; no trasladar UI ni IndexedDB al backend por defecto.
- El `mode` por defecto es `concept_teacher`; `region` por defecto `es-PA`; `profileMode` por defecto `salaried` (`server.ts:56–59`). El servidor acepta strings no reconocidos sin normalizarlos.
- La respuesta schema pide `answer`, `keyTakeaways`, `mathHighlight`; limita takeaways a cuatro al serializar, pero no verifica tipo/longitud de `answer` ni longitud de cada string luego del parse (`server.ts:109–136,158–169`).
- No hay streaming: una llamada `generateContent` se espera completa antes de responder (`server.ts:102–153`). Impacto/latencia bajo carga: **No verificado**.
- Health devuelve `ok` sin revisar configuración de API key o proveedor (`server.ts:48–50`). Conviene separar liveness de readiness.
- El fallback SPA en producción retorna `404` solo si falta el build; de lo contrario cualquier ruta GET desconocida puede caer en `index.html` (`server.ts:192–203`). Probar rutas API desconocidas y errores del proxy.
- La infraestructura que termina TLS, limita cuerpos concurrentes o oculta mensajes internos no forma parte del código revisado: **No verificado**.
- `express.json` configura límite por solicitud, no límite de frecuencia ni tamaño de respuesta del proveedor (`server.ts:46`). No se observan métricas, tracing o correlation IDs para seguir una llamada.

## 3. Modelo de datos, persistencia y respaldo

- Dominio tipado: perfil y preferencias, movimientos, deudas, suscripciones, misiones/desafíos, resumen anonimizado y contrato de mentor (`src/types/finance.ts:1–234`).
- Persistencia principal real: IndexedDB `finmentor_offline_db`, store `app_state_store`, una clave `primary_state`; versión de base IndexedDB `1` (`src/services/storageService.ts:20–23,183–197`).
- Fallback real: localStorage key `finmentor_state_v1`; persiste JSON del estado completo. No hay cifrado explícito en `storageService.ts:199–217,252–286`.
- `localOnly` no habilita una sincronización existente: cuando una transacción se crea offline y la opción es falsa, solo marca `syncPending`; `queueOfflineTransaction` sigue guardando el estado local (`src/services/storageService.ts:315–327`). Servicio de sync remoto: **No verificado**.
- Migrador fija `schemaVersion: 3`, conserva perfiles editados y completa idioma, país, divisa, nómina, gig inputs y preferencias (`src/services/storageService.ts:40–101,126–165`). Transacciones/deudas/suscripciones ausentes se convierten en arrays vacíos (`src/services/storageService.ts:53–75`); esto puede ocultar un payload incompleto.
- Validación de entidad es parcial: se valida `profile` como objeto y algunos campos; arrays solo se comprueban con `Array.isArray`, no se valida cada transacción/deuda/suscripción ni `mode`/`payCycle` (`src/services/storageService.ts:40–75,126–165`). `null` dentro de una lista puede hacer fallar el migrador al leer `tx.id` (`src/services/storageService.ts:53–60`).
- La suite sí prueba migración v1/v2→v3 preservando valores editados (por ejemplo ingreso y ahorro) y sanitizando nómina (`src/services/i18nMigration.test.ts:22–101,131–163`). Pérdida en migraciones reales no reproducida: **No verificado**; falta validación por esquema/versiones y prueba de carga IndexedDB real.
- Errores de `loadState` caen a localStorage; errores al guardar IndexedDB caen a escritura localStorage y cualquier error de esa escritura se ignora (`src/services/storageService.ts:230–281`). El llamador tampoco espera/reporta error (`src/App.tsx:149–151`). Guardado exitoso cuando ambas rutas fallan puede aparentar éxito: brecha de integridad.
- `wipeAll` también ignora errores de IndexedDB/localStorage (`src/services/storageService.ts:284–301`).
- Respaldo disponible: `exportJson` envuelve estado completo en JSON con `schemaVersion:"3.0"` y descarga el fichero (`src/services/storageService.ts:304–312`; `src/App.tsx:438–448`). No se encontró flujo de restauración/importación de backup ni validación de esquema de backup: **No verificado**; UI expone descarga y borrado, no restauración (`src/components/HubAboutPrivacyViews.tsx:299–309,400–409`).
- El JSON descargado no se cifra por el código revisado; protección del archivo depende del dispositivo/usuario. La copia contiene datos de perfil, ingresos y movimientos.
- El estado de IndexedDB se almacena como un único objeto serializado por la API structured-clone, no como entidades con índices consultables (`src/services/storageService.ts:20–23,230–248,252–269`).
- `DB_VERSION` permanece en `1`, mientras el objeto lógico usa `schemaVersion: 3`; son versiones distintas y no hay migración `onupgradeneeded` más allá de crear el store si falta (`src/services/storageService.ts:20–23,183–197,255`).
- La carga llama al migrador, pero no guarda inmediatamente el resultado migrado en IndexedDB; la reescritura depende de una edición posterior (`src/services/storageService.ts:230–250`).
- `localStorage` también guarda idioma/tema (`src/App.tsx:68–79,102–117`); el fallback principal de datos está serializado sin secreto ni protección criptográfica (`src/services/storageService.ts:199–217`).
- `privacySettings.localOnly` se inicializa a `true` en ausencia de campo (`src/services/storageService.ts:159–162`), pero no cifra datos ni cambia el motor de guardado.
- La inicialización de App no captura ni muestra error de `loadState` (`src/App.tsx:122–148`); el manejo interno actual puede devolver `null`, indistinguible de perfil nuevo.
- Las funciones de guardar estado se invocan como `void` desde distintos handlers (`src/App.tsx:149–151,188–194`); no hay confirmación de persistencia antes de cambiar de pantalla.

## 4. Nómina y motor financiero

### Presets globales verificados

| País / preset | Moneda por defecto | Pagas anuales por defecto | Evidencia |
|---|---:|---:|---|
| Panamá (`PA`) | USD | 13 | `src/services/payrollService.ts:88–130` |
| México (`MX`) | MXN | 13 | `src/services/payrollService.ts:131–170` |
| Colombia (`CO`) | COP | 13 | `src/services/payrollService.ts:171–210` |
| Brasil (`BR`) | BRL | 13 | `src/services/payrollService.ts:211–250` |
| Argentina (`AR`) | ARS | 13 | `src/services/payrollService.ts:251–290` |
| Uruguay (`UY`) | UYU | 13 | `src/services/payrollService.ts:291–330` |
| España (`ES`) | EUR | 14 | `src/services/payrollService.ts:331–370` |
| Estados Unidos (`US`) | USD | 12 | `src/services/payrollService.ts:371–410` |
| Europa general (`EU`) | EUR | 12 | `src/services/payrollService.ts:411–451` |
| Otro país / Personalizado (`CUSTOM`) | USD inicial; moneda editable | 12 inicial; 12/13/14 elegibles | `src/services/payrollService.ts:452–490` |

- Orden de los diez presets y opciones anuales 12/13/14: `src/services/payrollService.ts:74–86,114–119,154–159,194–199,234–239,274–279,314–319,354–359,394–399,434–440,475–481`.
- Solo Panamá habilita ISR progresivo; su preset usa etiquetas CSS, Seguro Educativo y décimo. Los otros presets anulan CSS de décimo e ISR progresivo (`src/services/payrollService.ts:88–130,131–490,826–879`).
- Pruebas recorren todos los países/idiomas/pagas, verifican ausencia de términos Panamá fuera de PA y selección no destructiva conservando idioma y deducciones (`src/services/payrollService.test.ts:183–414`). Resultado observado: pasan.
- Tasas fuera de PA son referencias planas/editables, no cálculos fiscales jurisdiccionales completos; el disclaimer lo admite (`src/services/payrollService.ts:67–71,131–490`). No validan situación fiscal individual, topes, beneficios ni normas cambiantes.

### Panamá: cálculo e inversión Neto → Bruto

- ISR progresivo codificado: 0% hasta 11,000; 15% entre 11,000 y 50,000; 25% sobre 50,000 (`src/services/payrollService.ts:764–769,881–905`). Base anual es bruto mensual por número efectivo de pagas (`src/services/payrollService.ts:912–930`); valor por defecto PA=13 (`src/services/payrollService.ts:96–97`).
- Asalariado PA por defecto: CSS 9.75%, CSS del décimo 7.25%, Seguro Educativo 1.25%, ISR progresivo activado (`src/services/payrollService.ts:121–129`). El código exime Seguro Educativo del décimo (`src/services/payrollService.ts:970–994`).
- Matemática observada coincide con ejemplos de pruebas a 800, 1,500 y 4,500 mensuales; pruebas cubren 0/15/25%, deducciones excesivas, décimo y round-trip (`src/services/payrollService.test.ts:18–155`). La obligación fiscal legal vigente fuera del modelo: **No verificado**.
- `roundCents` usa `Math.round((x + Number.EPSILON)*100)/100`; evita algunos artefactos, no convierte a enteros de centavos ni a decimal exacto (`src/services/payrollService.ts:771–776`).
- Inversa: búsqueda binaria monotónica, límite de bruto `1e9`, hasta 40 expansiones y 80 iteraciones; prueba candidatos ±2 centavos y retorna `isReachable:false` si tasas porcentuales hacen imposible el neto (`src/services/payrollService.ts:1123–1186`). Neto cero retorna bruto cero (`src/services/payrollService.ts:1129–1131`); pruebas de borde y barrido de centavos pasan (`src/services/payrollService.test.ts:70–155`).

### Presupuesto, deudas y precisión

- `normalizeToMonthly` normaliza ciclos quincenal, 26 pagos/año y 14 pagos/año (`src/services/financeService.ts:13–25`).
- Hallazgo de corrección: `computeBudgetSummary` suma todas las transacciones de ingreso/egreso por tipo/categoría, sin filtrar `date`; luego reporta esos totales como mensuales (`src/services/financeService.ts:52–70,93–135`). Si el historial contiene varios meses, flujo libre, cobertura de emergencia y resumen enviado a IA pueden quedar inflados. P1; agregar ventana temporal definida y pruebas multi-mes.
- Ingreso usa `max(salario mensual, suma histórica de ingresos)` y no suma ni concilia ambas fuentes (`src/services/financeService.ts:58–65`). No se acredita deduplicación entre salario configurado y movimientos.
- Deuda admite solo estrategias `avalanche` (mayor APR primero) y `snowball` (menor saldo primero); no hay tercer modo “APR” separado (`src/services/financeService.ts:184–186,233–239,260–264`). El APR sí participa como criterio de avalancha.
- Interés mensual = saldo × APR / 12; interés y pagos operan en `number` sin redondear a centavos cada período; se redondean totales/saldos reportados (`src/services/financeService.ts:213–215,249–255`). Riesgo de pequeños residuos/desviaciones acumuladas; no usa `Decimal`.
- Horizonte máximo 360 meses, sin indicador explícito de simulación no liquidada al alcanzar el tope (`src/services/financeService.ts:196–198,260–285`). Probar saldos crecientes por interés y pagos mínimos insuficientes.
- Proyección de inversión fija 8% bruto y compara 0.05% vs 2% de comisiones; guía de asignación usa edad y perfil y calcula máximo Bitcoin 5% de ahorros (`src/services/financeService.ts:363–393`). Es escenario heurístico/comentado educativo, no una cotización ni recomendación individual.
- Deducciones extra se sanitizan a porcentaje entre 0–100 o importe fijo no negativo; pueden superar el bruto pero el neto queda limitado a cero y se informa desbordamiento (`src/services/payrollService.ts:799–879,1048–1075`).
- Al cambiar país, el servicio puede conservar idioma y deducciones personales y pedir opt-in para sustituir preset (`src/services/payrollService.ts:637–706`); prueba de regresión cubre el cambio desde PA (`src/services/payrollService.test.ts:314–397`).
- `computeGigNetEarnings` limita la comisión de plataforma a 80%, resta costos y permite `netBeforeTax` negativo si costos exceden bruto (`src/services/financeService.ts:142–167`). UI/validación de límites adicionales: **No verificado**.
- `emergencyMonthsCovered` divide ahorros por esenciales más 50% de salud; runway usa esenciales/4.33 (`src/services/financeService.ts:116–123`). Son métricas deterministas, sensibles al error de período del resumen.
- `buildAnonymizedSummary` redondea importes agregados a unidad entera y emergencia a décima; no envía nombre/ID de perfil en esa función (`src/services/financeService.ts:455–472`).
- No se observa fuente en tiempo real de tasas, índices, precios, bancos ni impuestos; motor calcula a partir de datos introducidos y constantes (`src/services/financeService.ts:1–485`; `src/services/payrollService.ts:1–1229`).
- “APR” figura como campo numérico de deuda y alimenta orden de avalancha; el algoritmo no pronostica pagos variables, cargos ni cambios de tasa (`src/types/finance.ts:132–139`; `src/services/financeService.ts:213–239`).
- Para ciclo `monthly_14`, la base anual se calcula desde mensual normalizado multiplicado por 12; el ciclo `biweekly` se anualiza con 26/12 (`src/services/payrollService.ts:1056–1086`). Pruebas deben mantener consistencia gross/annual/net en estos casos fuera de PA.
- `computePanamaAnnualIsr` supone toda la base salarial anual y no descuenta CSS ni Seguro Educativo de esa base, según comentario y cálculo (`src/services/payrollService.ts:881–905`). Es una decisión de modelo legal que requiere validación externa vigente.

## 5. Importador/exportador Excel y CSV

- `.xls` bloqueado; solo extensiones `.xlsx` y `.csv`; tamaño máximo 5 MiB (`src/services/importerService.ts:11–12,71–94`). Validación usa nombre/extensión y `file.size`, no inspección MIME/firma (`src/services/importerService.ts:71–94`).
- Interfaz procesa archivo local: CSV con `file.text()`, XLSX con `readSheet(file)` en navegador; no se sube a servidor (`src/services/excelService.ts:15–43`). XLSX procesa primera hoja (`src/services/excelService.ts:41–43`).
- Límite 5,000 filas existe en parser compartido (`src/services/importerService.ts:349–371`) y parser CSV (`src/services/importerService.ts:514–535`). XLSX se descomprime/lee antes de comprobar filas (`src/services/excelService.ts:41–43`); el límite no es una barrera de memoria previa a parseo.
- CSV se parte por líneas y el parser de comillas recorre cada línea, no conserva una celda quoted multilinea entre líneas (`src/services/importerService.ts:140–160,514–535`). Caso con saltos de línea embebidos: cobertura funcional no encontrada.
- Redacción PII usa regex: cuenta/tarjeta 10–19 dígitos con espacios/guiones y IBAN en mayúsculas de longitud acotada (`src/services/importerService.ts:57–58,128–137`). Posible falso negativo: IBAN en minúsculas, identificadores con puntos/máscaras o formatos distintos; no es detector universal. Valores numéricos enteros ≥10 dígitos se clasifican como tarjeta, con posible falso positivo (`src/services/importerService.ts:302–316`).
- Duplicados se particionan por fingerprint fecha/tipo/monto/descripción y cada fila preexistente puede consumirse una sola vez; duplicados internos del archivo se preservan (`src/services/importerService.ts:552–588`). Prueba multiset cubre cero, una y dos coincidencias (`src/services/importerService.test.ts:169–202`).
- Exportación escapa texto que inicia con `=`, `+`, `-`, `@`, tab o CR con apóstrofo (`src/services/importerService.ts:59–69`). CSV aplica a encabezados/campos de texto y mantiene monto firmado como número textual sin escapar (`src/services/importerService.ts:591–642`); XLSX marca los textos como String y monto como Number (`src/services/importerService.ts:650–692`).
- Pruebas de exportación confirman fórmula neutralizada en CSV/XLSX y monto negativo conservado numérico/no alterado (`src/services/importerService.test.ts:98–167`). Defensa de fórmula en importación entrante no es lo mismo que exportar; sanitización visible se aplica al exportador.
- El buffer XLSX se lee y vuelve a importar; archivo original no se persiste en el código de parser (`src/services/excelService.ts:18–45`). `rawDiscarded: true` es un indicador de resultado, no verificación forense de borrado de memoria (`src/services/importerService.ts:339–343,505–510`).
- El parser detecta columnas por encabezados, acepta heurística si faltan y descarta filas sin concepto/monto usable (`src/services/importerService.ts:356–384,398–460`). Calidad de mapeo bancario no se garantiza por institución.
- Importes textuales negativos se normalizan a magnitud y el tipo se decide por columna/heurística del concepto; CSV/XLSX con columnas debit/credit separadas requieren revisión del usuario (`src/services/importerService.ts:164–187,402–460`).
- Regex IBAN es sensible a mayúsculas (`[A-Z]`) porque no usa bandera `i` ni normaliza a uppercase antes de buscar (`src/services/importerService.ts:58,128–137`); esta es una brecha concreta de redacción.
- Para XLSX la cuota de 5 MB es comprimida; el código no establece límite de celdas, worksheets ni ratio de expansión antes de `readSheet` (`src/services/excelService.ts:22,41–43`). Mitigar archivos ZIP/XML extremos con parser y límite previo apropiado.
- Errores de parseo se convierten en `PARSE_ERROR` sin telemetría ni causa diagnóstica al usuario (`src/services/excelService.ts:44–55`). Mensaje bilingüe genérico disponible (`src/services/importerService.ts:120–123`).
- El exportador emite BOM UTF-8 y CRLF en CSV y monta `.xlsx` con columnas tipadas (`src/services/importerService.ts:613–644,658–694`). Correcto para Excel; otras hojas de cálculo deben verificarse en pruebas de compatibilidad.
- La categoría por comercio depende de expresiones regulares de nombres de proveedores; desconocidos terminan como `fun_fund`, no como categoría neutral sin revisar (`src/services/importerService.ts:228–300,486–497`). UX debe presentar el resultado como sugerencia editable.

## 6. Idioma, frontend, tutor y PWA

- `language` (`es|en`) y `region` son tipos separados; `UserProfile` conserva ambas propiedades (`src/types/finance.ts:1–5,100–115`). Pruebas verifican español en EE.UU., inglés en Panamá y override de idioma (`src/services/i18nMigration.test.ts:111–129,176–235`).
- Búsqueda en strings visibles de `src/components/` e `i18nService.ts` no encontró los términos solicitados `IndexedDB`, `localStorage`, `RAM`, `PII`, `JSON`, `FastAPI`, `Rust`, `Local-First` ni `Determinista`; resultado limitado a esos paths/patrones.
- Tutor flotante se monta globalmente desde `App` y comparte `buildAnonymizedSummary`/`askFinMentor` con la vista Teacher (`src/App.tsx:56,1078–1085`; `src/components/TutorDrawer.tsx:4–11,90–110`; `src/components/TeacherView.tsx:4–6,52–66`).
- Sugerencias cambian según pestaña, país y pagas (`src/components/TutorDrawer.tsx:47–58`; `src/services/mentorService.ts:42–70,180–225`). Cierre por Escape, scrim exterior y X; foco inicial al input y retorno al trigger (`src/components/TutorDrawer.tsx:60–85,137–152,188–199`).
- Diálogo declara `role=dialog`, `aria-modal=true` y tiene etiqueta; no se observa trampa de foco ni aislamiento/inert del resto del documento al abrir (`src/components/TutorDrawer.tsx:145–153`). Verificación WCAG/lector de pantalla completa: **No verificado**.
- La respuesta IA se inserta como texto React (`response.answer`, takeaways, math y warning), no como HTML (`src/components/TutorDrawer.tsx:292–328`). Búsqueda de `dangerouslySetInnerHTML` en `src/` y `server.ts`: sin coincidencias.
- Componentes grandes: `App.tsx` 1,092 líneas; `ProfileWizardModal.tsx` 1,030; `OverviewView.tsx` 882; `PayrollModal.tsx` 842; `LedgerCsvView.tsx` 698; `SimulatorEmpowermentView.tsx` 685. Acoplan estado y presentación; separar por flujos/hooks y mantener límites de dominio.
- PWA configurada con `vite-plugin-pwa`, `registerType: autoUpdate`, manifest standalone, `start_url/scope: /`, cache de assets y denylist de navegación `/api/` (`vite.config.ts:13–57`). Fuentes Google se cachean un año (`vite.config.ts:57–85`) y se cargan desde terceros (`index.html:26–31`): registrar divulgación de metadatos/IP o autoalojar fonts.
- Los cinco artefactos solicitados existen: `public/icon.svg`, `public/apple-touch-icon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`. Los tamaños 192/512 y `maskable` figuran en manifest (`vite.config.ts:33–50`); maskable no está en `includeAssets` (`vite.config.ts:15–21`), pero sí en `manifest.icons`.
- `metadata.json` y textos de interfaz señalan funciones de nube/negocios como próximas (`metadata.json:5–6`; `src/components/HubAboutPrivacyViews.tsx:255–275,340–347`); backup cifrado entre dispositivos no está implementado en la ruta observada.
- La preferencia de idioma inicial persiste en localStorage y el idioma activo se aplica a `document.documentElement.lang` (`src/App.tsx:60–80,108–110`); el `<html>` arranca en inglés antes de hidratar el estado (`index.html:2`).
- `TeacherView` y TutorDrawer duplican el flujo de `runPrompt` y el resumen, aunque reutilizan servicio compartido (`src/components/TeacherView.tsx:45–66`; `src/components/TutorDrawer.tsx:90–110`). Extraer hook evita divergencia de validación/consentimiento.
- El trigger flotante tiene nombre accesible, `aria-expanded` y `aria-controls`; el drawer mantiene IDs estables para relacionarlos (`src/components/TutorDrawer.tsx:120–135,145–152`).
- Los mensajes de estado usan `role=status`/`aria-live` durante carga y respuesta (`src/components/TutorDrawer.tsx:275–291`). No se observó estrategia equivalente de anuncio para error de guardado.
- Hay controles visuales y textos de ayuda bilingües; la navegación principal y títulos están renderizados como texto, sin fragmentos HTML dinámicos en la búsqueda acotada (`src/App.tsx:491–520,831–850`).
- Servicio worker excluye navegación `/api/` del fallback de SPA y solo configura caché runtime de Google Fonts; política de caché de respuestas API: **No verificado** (`vite.config.ts:54–85`).
- `devOptions.enabled` activa service worker durante desarrollo (`vite.config.ts:88–91`); validar que el entorno de pruebas no conserve caché obsoleta al alternar build/dev.

## 7. Seguridad, privacidad y pruebas

- Datos que salen por tutor: `buildAnonymizedSummary` construye ingresos, esenciales, fugas/suscripciones, deuda, APR, meses de emergencia y moneda (`src/services/financeService.ts:455–472`); el cliente agrega la pregunta literal y envía el request (`src/components/TutorDrawer.tsx:90–110`; `src/services/mentorService.ts:648–654`).
- Nombre, identificador y transacciones individuales no se incluyen en el objeto resumen observado; la pregunta libre sí puede contener PII y no se redacta antes del `fetch`. El servidor serializa ambos (`server.ts:91–100`). El claim “100% anónimo” es más fuerte que la garantía técnica (`src/components/TutorDrawer.tsx:272–274`; `src/components/TeacherView.tsx:91–95,199`).
- `localOnly` y `aiEnabled` son toggles separados (`src/App.tsx:988–1005`). Tutor pasa `aiEnabled`, no `localOnly` (`src/components/TutorDrawer.tsx:93–109`); por tanto, con IA activa puede enviarse resumen aunque “Guardar solo en este equipo” esté activo (`src/components/HubAboutPrivacyViews.tsx:328–359`). Aclarar consentimiento y datos compartidos por solicitud.
- No aparece variable `VITE_*` en rutas de aplicación revisadas (`src/`, `server.ts`, configs); clave configurada es server-side `GEMINI_API_KEY` (`server.ts:30–41`). `.env` no existe en la raíz al momento del chequeo; su contenido nunca se abrió.
- No se observó merge arbitrario de un backup ni `Object.assign` con datos de restore en el código de aplicación. Como no hay restauración implementada, riesgo de prototype pollution por backup: **No verificado**, no evidencia de explotación. JSON parse de localStorage sí existe (`src/services/storageService.ts:199–205`).
- Riesgos reales de abuso: sin auth/rate limit/coste máximo/timeout en ruta IA (`server.ts:42–46,52–150,205–206`); errores de storage/export/wipe se silencian (`src/services/storageService.ts:206–217,245–301`); resumen mensual sin periodo (`src/services/financeService.ts:52–70,93–135`).
- Pruebas ejecutadas: `npm test` pasó 43/43; 6 suites; cubre normalización, resumen básico, gig, deuda, proyección, guía offline, migración, internacionalización, import/export y payroll (`src/services/financeService.test.ts:14–112`; `src/services/i18nMigration.test.ts:22–307`; `src/services/importerService.test.ts:1–203`; `src/services/mentorService.test.ts:1–168`; `src/services/payrollService.test.ts:1–414`).
- `npm run lint` ejecutó `tsc --noEmit` y pasó. No se ejecutó build porque escribiría artefactos en `dist/`, excluidos del alcance de salida.
- Brechas críticas no cubiertas: pruebas de rutas Express/status/timeout/validación/errores; fuga PII del prompt; límites temporales de presupuesto; IndexedDB real y fallos de persistencia; restore de backup inexistente; XSS/seguridad con DOM/browser, accesibilidad automatizada y PWA offline/E2E.
- Búsqueda acotada en `src/` y `server.ts` no encontró `dangerouslySetInnerHTML`, `VITE_*`, ni merge `Object.assign` de input externo. Esto reduce evidencia de sink directo, no sustituye análisis dinámico del DOM.
- Datos personales siguen expuestos a scripts del mismo origen por almacenamiento browser plaintext si hubiera XSS; CSP/headers dependen del hosting y son **No verificado** (`src/services/storageService.ts:199–217,252–269`; `vite.config.ts:1–125`).
- No se observaron tablas/ORM/API de cuentas ni persistencia en PostgreSQL; el servidor solo expone salud, mentor y assets SPA (`server.ts:42–210`; `src/services/storageService.ts:183–329`).
- `npm test` comprueba funciones puras y parser, pero no valida condiciones de red ni despliegue. Los 43 tests pasados no implican validación fiscal o seguridad de producción.
- La regresión de lenguaje/país es fuerte en reglas conocidas; no representa auditoría humana completa de cada string de los componentes grandes (`src/services/i18nMigration.test.ts:238–307`; búsqueda estática de términos indicada arriba).

## 8. Matriz Real vs Mock

| Funcionalidad | Estado | Evidencia | Brecha para producción |
|---|---|---|---|
| PWA offline y navegación | Real / parcial | `vite.config.ts:13–57`; `src/App.tsx:831–850` | Validar instalación, upgrades del SW, cuota/caché y flujos offline en navegadores objetivo. |
| Persistencia de perfiles | Real local | `src/services/storageService.ts:183–281` | Error observable, cifrado/amenazas de equipo compartido, integridad/recuperación. |
| Exportación backup JSON | Real; solo exporta | `src/services/storageService.ts:304–312`; `src/App.tsx:438–448` | Import seguro, versionado, validación, cifrado opcional y restauración probada. |
| Nómina Panamá y presets | Real como estimador | `src/services/payrollService.ts:88–490,764–994` | Verificación fiscal local, fuentes/versionado de tasas y límites legales. |
| Estimador de otros países | Parcial / aproximado | `src/services/payrollService.ts:131–490` | Tasas simples y editables; no reemplaza reglas tributarias oficiales. |
| Cashflow mensual | Parcial; riesgo de resultado incorrecto | `src/services/financeService.ts:52–135` | Agrupar y etiquetar período antes de mostrar métricas mensuales. |
| Deuda avalanche/snowball | Real determinista | `src/services/financeService.ts:184–285` | Redondeo monetario controlado, caso de no liquidación, test de precisión. |
| Mentor Gemini | Real cuando hay clave/red | `server.ts:30–180` | Validación, consentimiento granular, budget/timeout, protección antiabuso, evaluación de calidad. |
| Mentor offline | Real, determinista y acotado | `src/services/mentorService.ts:42–632` | Catálogo de reglas no sustituye conversación/modelo local; probar casos límite. |
| Excel/CSV | Real en navegador | `src/services/excelService.ts:18–91` | Anti-bombas de descompresión, detección PII más robusta, formato de CSV quoted multilinea. |
| Recursos/retos/personas | Mock/estático | `src/services/personasData.ts:18–825`; `src/services/connectorRegistry.ts:3–278` | No hay conexión bancaria ni datos sincronizados; validar enlaces, origen y fecha de revisión. |
| Respaldo cifrado/sync multi-dispositivo | Solo prototipo/promesa futura | `src/components/HubAboutPrivacyViews.tsx:255–275,340–347` | Diseñar consentimiento, cifrado, identidad, recuperación, retención y amenazas antes de implementarlo. |

- No hay API de open banking ni OAuth con instituciones en el backend revisado; el importador consume archivos locales y el registro de conectores contiene URLs informativas (`src/services/excelService.ts:18–45`; `src/services/connectorRegistry.ts:3–25,38–70`; `server.ts:42–210`).
- Los perfiles/personas y retos están codificados como constantes; deben etiquetarse como ejemplos y no presentarse como datos importados del usuario (`src/services/personasData.ts:18–825`; `src/services/connectorRegistry.ts:174–278`).
- “Real” describe ejecución determinista observada, no validación externa de reglas, exactitud fiscal ni promesa de disponibilidad de servicios (`src/services/payrollService.ts:67–71`; `src/services/financeService.ts:363–393`).
- Disponibilidad pública, configuración del dominio, certificados, políticas de privacidad del proveedor Gemini y recuperación ante desastre: **No verificado**.
- La ejecución `npm audit` se limitó a dependencias omitidas de desarrollo según el comando solicitado; advisories solo dev no están inventariados aquí.
- No se modificaron pruebas ni código para hacer que la auditoría pase; `npm test` y `npm run lint` son evidencia de estado observado.

## 9. Riesgos prioritarios y hoja de ruta de producción

### Top 5

| Prioridad | Hallazgo | Evidencia / acción mínima |
|---|---|---|
| P1 | Agregados históricos se presentan como mensuales; puede alterar flujo libre y recomendaciones. | `financeService.ts:52–70,93–135`; establecer período explícito y tests multi-mes antes de release. |
| P1 | Anonimato absoluto no garantizado: pregunta libre va intacta a Gemini y agregado financiero también; `localOnly` no lo bloquea. | `TutorDrawer.tsx:90–110,272–274`; `mentorService.ts:648–654`; `PrivacyVault` `HubAboutPrivacyViews.tsx:328–359`; consentimiento contextual, minimización y advertencia precisa. |
| P1 | Endpoint de gasto IA escucha en todas las interfaces sin controles de aplicación de abuso, timeout ni cuota. | `server.ts:42–46,52–150,205–206`; auth si aplica, rate limit/cost ceiling, deadline, observabilidad, límites por usuario e ingress privado. |
| P1 | Persistencia puede fallar sin avisar; backup exportado no tiene restore ni validación. | `storageService.ts:245–301`; `storageService.ts:304–312`; reportar fallo, confirmar guardado, restauración probada y esquema. |
| P1 | Arranque de producción declarado usa ejecutor de desarrollo; además hay 7 advisories moderados en audit. | `package.json:8–10,37–40`; salida `npm audit --omit=dev`; compilar servidor/usar runtime soportado y remediar sin downgrade forzado. |

- **P0:** no se asigna ninguno con evidencia actual; no se ejecutó pentest ni se verificó despliegue público, por lo que la ausencia de P0 no equivale a certificación.
- Los P1 anteriores bloquean un lanzamiento de cara al público con datos reales hasta que se mitiguen o acepten formalmente con controles compensatorios.
- La señal del audit es deuda real de cadena de suministro; determinar si el código vulnerable alcanza rutas de usuario requiere revisar lockfile/advisories y actualizar en rama controlada.

### Diseño objetivo recomendado

1. **Conservar en frontend:** React/PWA, UX de tutor, import/export local y funciones de cálculo después de corregir fechas/precisión. Mantener `MentorRequest`/`MentorResponse` como límite público versionado (`src/types/finance.ts:198–224`).
2. **FastAPI:** migrar únicamente endpoints de dominio/IA que requieran servicio remoto; Pydantic estricto, OpenAPI versionado, idempotencia donde aplique, timeout/deadline, límites de tamaño y pruebas de contrato. Mantener provider adapters Gemini/Ollama sin exponer claves al navegador.
3. **Ollama CPU / nube:** fallback determinista actual permanece como modo offline fiable; Ollama se habilita solo como proveedor optativo tras benchmark CPU, límites de concurrencia/tokens y UX que indique dónde se procesa cada solicitud. La existencia de Ollama en el proyecto: **No verificado**.
4. **PostgreSQL:** no introducir solo para reemplazar IndexedDB. Añadir si hay cuentas/sync multi-dispositivo: tenant ownership, control de acceso, migraciones revisables, cifrado en tránsito/reposo, backups probados, retención/exportación y auditoría de acceso.
5. **Rust:** no justificado aún por evidencia de cuello de botella; conservar cálculo en TS o mover a Python para backend primero. Considerar Rust/WASM o núcleo Rust solo con perfiles, especificación monetaria compartida y pruebas cross-runtime.
6. **Finanzas confiables:** usar enteros en centavos o decimal exacto en cálculos acumulativos, seleccionar intervalo de fechas, mostrar moneda/periodo/hipótesis y diferenciar estimación educativa de cálculo fiscal. Versionar tasas por jurisdicción y validar con asesoría competente.
7. **Privacidad y seguridad:** actualizar claim “100% anónimo”; mostrar antes de enviar campos concretos, opción de envío sin agregados, redacción de identificadores en pregunta y default de IA coherente con el consentimiento. Documentar retención del proveedor y no guardar prompts con PII en logs.
8. **Web moderna / UX:** autofocus y devolver foco ya están; añadir focus trap/resto inerte para modal, pruebas keyboard/screen reader, fallos de guardado visibles, lenguaje llano, error/reintento no destructivo y respeto de `prefers-reduced-motion`.
9. **Entrega:** CI debe correr test, typecheck, audit y build en entorno aislado; separar dependencias build/runtime, producir artefacto mínimo, declarar Node/engine y validar health/readiness detrás de TLS/proxy. Configurar CSP y headers de seguridad en hosting.

### Optimización inmediata sugerida

- Orden recomendado: 1) corregir período en budget summary; 2) consentimiento/PII del tutor; 3) límites y timeout del endpoint; 4) fiabilidad del guardado y restore; 5) servidor compilable y remediación audit; 6) prueba de browser/E2E y accesibilidad.
- Priorizar extracción de hooks y subcomponentes desde `App.tsx`/`ProfileWizardModal.tsx`, con límites por flujo y sin reescritura completa.
- No iniciar Rust, PostgreSQL ni sincronización hasta que exista requisito de escala/multiusuario y medición que lo justifique.
