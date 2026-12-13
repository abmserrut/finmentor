# AGENT.md - Reglas de Ingenieria para FinMentor

## Entorno Local (Pop!_OS 24.04 LTS)
- CPU: Intel i7-9750H (6c/12t, avx2+fma) | RAM: 23.11 GiB | NVMe: 365 GB libres.
- GPU: Intel UHD 630 (integrated). NVIDIA GTX 1650 defectuosa: PROHIBIDO CUDA o drivers NVIDIA.
- Sin Docker local ni bun: usar Node 22 + npm, Python 3.12 + uv, Rust nativo y Postgres nativo o Render.
- No tocar audio, Wayland ni Handy (F9).

## Flujo Git y Calidad
- GitHub Flow: `main` siempre estable; trabajar en ramas cortas + Conventional Commits + PR con CI verde.
- Preservar Direccion E (Brujula esmeralda), ES|EN independiente y Excel seguro (`read-excel-file`/`write-excel-file`, prohibido `xlsx`).
- El LLM nunca calcula dinero: toda aritmetica vive en el nucleo determinista (TS -> Rust `finmentor-core`).
- Si `localOnly` es `true`, cero peticiones externas a IA, sync o analytics.
