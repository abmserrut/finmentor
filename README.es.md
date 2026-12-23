<p align="center">
  <a href="README.md">English</a> | <strong>Español</strong>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-es-dark.svg">
  <img alt="FinMentor: Tu dinero, organizado según tus días de pago. Sin contraseñas bancarias. Funciona sin internet en español e inglés." src="docs/assets/readme/hero-es-light.svg" width="100%">
</picture>

<p align="center">
  <a href="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml"><img alt="Estado de CI" src="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml/badge.svg?style=flat-square"></a>
  <img alt="Versión 0.1.0" src="https://img.shields.io/badge/versi%C3%B3n-0.1.0-086C75?style=flat-square">
  <img alt="PWA sin internet" src="https://img.shields.io/badge/PWA-funciona%20offline-297A4D?style=flat-square">
  <img alt="Sin acceso bancario" src="https://img.shields.io/badge/privacidad-sin%20bancos-18343B?style=flat-square">
</p>

<br>

## Mira FinMentor en acción

https://github.com/user-attachments/assets/80351950-8a1f-4193-ab5a-efcb0490a8d9

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## Qué puedes hacer con FinMentor

- **Organiza según tus días de pago reales:** quincenal (días 15 y 30), bisemanal (cada 14 días) o mensual (12 o 14 pagos al año).
- **Fija límites mensuales claros:** agrupa vivienda, comida, transporte diario, gasolina ocasional y metas de ahorro en un solo lugar.
- **Mira cuándo llegas a deuda cero:** compara Avalancha (mayor interés primero) y Bola de nieve (menor saldo primero) lado a lado.
- **Importa hojas de cálculo en privado:** los archivos se leen dentro de tu navegador y se ocultan datos sensibles automáticamente.
- **Guarda todo en tu dispositivo:** el modo Solo local bloquea peticiones en línea por completo. Sin contraseñas bancarias.

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/how-it-works-es-dark.svg">
  <img alt="Cómo funciona FinMentor: 1. Elige tu ciclo de pago, 2. Fija límites mensuales, 3. Ordena tus deudas, 4. Guarda todo en privado." src="docs/assets/readme/how-it-works-es-light.svg" width="100%">
</picture>

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## Un vistazo por dentro

### Ciclos reales de pago y límites mensuales

Mira cómo se reparte cada pago entre gastos fijos, transporte diario, gasolina de fin de semana y metas de ahorro.

<img src="docs/assets/readme/es/01-pay-cycles.jpg" alt="Vista general de FinMentor en español mostrando reparto del pago, límites mensuales y metas de ahorro" width="100%">

<br>

### Planificador para salir de deudas

Compara velocidad e intereses totales entre Avalancha y Bola de nieve antes de hacer un abono extra a cualquier tarjeta o préstamo.

<img src="docs/assets/readme/es/02-debt-simulator.jpg" alt="Planificador de deudas de FinMentor en español comparando Avalancha y Bola de nieve" width="100%">

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/pay-cycles-es-dark.svg">
  <img alt="Diagrama comparando pagos quincenal, bisemanal y mensual junto con las curvas de Avalancha y Bola de nieve." src="docs/assets/readme/pay-cycles-es-light.svg" width="100%">
</picture>

<br>

### Bóveda privada en tu dispositivo

Empieza al instante con perfiles de ejemplo o con tus propios números. Exporta respaldos, borra tus datos en un clic y mantén activo el modo Solo local.

<img src="docs/assets/readme/es/03-privacy-vault.jpg" alt="Bóveda de privacidad de FinMentor en español con modo Solo local, respaldo local y borrado en un clic" width="100%">

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## Privacidad y aviso importante

- **Sin contraseñas bancarias:** FinMentor nunca pide claves de banco, números de tarjeta ni enlaces directos a cuentas.
- **Solo local por defecto:** todos tus registros permanecen en tu navegador salvo que actives sincronización opcional más adelante.
- **Simulaciones educativas únicamente:** FinMentor no ofrece asesoría financiera, fiscal, legal ni de inversión regulada.

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## Para desarrolladores

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/architecture-es-dark.svg">
  <img alt="Flujo de arquitectura de FinMentor: PWA en navegador hacia motor FastAPI con Rust PyO3 y PostgreSQL o router de IA opcional." src="docs/assets/readme/architecture-es-light.svg" width="100%">
</picture>

### Inicio rápido

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` (visitantes nuevos ven la página pública; usuarios que regresan o usan la PWA instalada entran directo a `/app`).

### Verificación

- `npm run lint` (revisión de TypeScript)
- `npm test` (148 pruebas unitarias en 19 suites)
- `npm run build` (Vite + PWA, `dist` bajo 4 MB, videos fuera del precaché del Service Worker)
- `npm run test:e2e` (32 pruebas Playwright en escritorio y móvil 360px, WCAG 2.1 AA con axe-core)
- Backend y núcleo en CI: Rust (`crates/finmentor-core`), pruebas doradas en Python y FastAPI + PostgreSQL 16 (`services/api`)

### Hoja de ruta

| Fase | Alcance | Estado |
| :--- | :--- | :--- |
| Fases 0 a 3 | PWA offline, ciclos reales de pago, planificador de deudas, página pública y videos bilingües | Listo |
| Siguiente | Fotografías humanas para perfiles y lenguaje cotidiano más claro en toda la app | En curso |
| Fase 4 | Router opcional de IA híbrida respaldado por los cálculos del motor | Planeado |
| Fase 5 | Despliegue en producción en Vercel + Render y lanzamiento público | Planeado |

<p align="center">
  <a href="LICENSE">Licencia MIT</a> · <a href="README.md">Read in English</a>
</p>
