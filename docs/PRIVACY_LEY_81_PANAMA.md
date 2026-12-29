# Privacy Baseline and Panama Ley 81 Notes

This document describes FinMentor's operational privacy baseline aligned with the principles of Panama's Ley 81 de 26 de marzo de 2019 (Ley de Protección de Datos Personales), regulated by Decreto Ejecutivo 285 de 2021 and overseen by Panama's Autoridad Nacional de Transparencia y Acceso a la Información (ANTAI) ([antai.gob.pa](https://www.antai.gob.pa/)). It is an engineering transparency baseline, not legal advice, a certification, or a compliance seal. Final legal review by a licensed Panamanian attorney is recommended before monetization or commercial launch.

## 1. Data Minimization and Bank-Free Architecture

FinMentor is built around data minimization. The app never asks for bank logins, usernames, or passwords, and it does not store bank credentials. No account registration is required to use the local workspace.

The user's profile, budgets, transactions, goals, notes, and preferences stay inside the user's browser on their own device. FinMentor does not require sending financial workspace data to a server for its core calculators, budget views, debt payoff comparisons, or offline guides.

## 2. Local-Only Storage and Strict Offline Toggle

FinMentor keeps workspace storage local to the device and provides a strict Local-Only toggle:

- Workspace data is stored in the browser using `localStorage` and IndexedDB on the user's device.
- Local-Only mode blocks cloud sync and online AI requests, so no workspace data leaves the device while it is enabled.
- Cloud backup is not active today. The non-Local-Only state is prepared for future optional backup but still keeps data on the device in the current app.
- Automatic local restore points are stored on the device (up to 5) and can be cleared from the Settings -> Privacy screen.
- CSV and XLSX imports are parsed ephemerally in the browser. Account numbers are stripped during import handling and the original spreadsheet file is discarded right away.
- JSON backups are exported, validated, and restored locally in the browser (maximum file size 5 MB). The user controls where exported backup files are stored.

## 3. Optional Online Tutor

The online Tutor is optional and can be blocked at any time. Fresh profiles start with the online Tutor enabled (`localOnly: false`, `aiEnabled: true`) so users can ask questions immediately, while turning on Local-Only mode (or turning off online tutor assistance) in Privacy blocks all network requests immediately. Calculators and the offline guide always remain available without internet.

When a user does send an online Tutor request:

- Client-side and server-side pattern-based redaction masks common emails, phone numbers, IBAN and contiguous account numbers, Luhn-valid payment card numbers, and Panama cedula numbers across both the active question and the bounded recent chat history (capped by turn count and character length). Because automated pattern matching cannot catch every personal detail, the app advises users not to type personal names or account details into questions.
- PII is not written to `audit_logs`. Audit records are limited to operational metadata needed to monitor the service.
- Soft rate limits are enforced using a hashed IP identifier rather than storing a raw IP address in application records.
- Infrastructure providers may still process standard connection metadata under their own policies as described in the processor section below.

## 4. ARCO Rights Mapping

Panama Ley 81 recognizes Access, Rectification, Cancellation, and Opposition (ARCO) rights. FinMentor maps these rights to concrete in-app controls:

| Right | In-app mechanism | Notes |
| --- | --- | --- |
| Access | Open Settings -> Privacy to view local data controls, local restore points, and export a JSON backup of the workspace. | The user can inspect their local profile and entries directly in the app. No bank credentials or bank account data are held by the operator. |
| Rectification | Edit entries and profile settings directly in the app, or restore a corrected JSON backup file. | Because workspace data stays on the device, corrections take effect locally without a server request. |
| Cancellation (Erasure) | Use the "Erase all" confirmation in Settings -> Privacy to remove the saved profile and entries from the browser and return to the start screen. Local restore points can also be cleared separately, and users can clear browser site data. | No PII is intentionally written to server `audit_logs`. For any correspondence sent to the operator, deletion can be requested at `finmentor.hundredth217@aleeas.com`. |
| Opposition | Keep Local-Only mode enabled or turn off online tutor assistance to block all online tutor requests. | The app remains usable offline with deterministic calculators and guides. |

Portability is also supported in practice through the local JSON backup export and restore controls.

### Data Rights Contact

Data rights requests for Access, Rectification, Cancellation, Opposition, and portability can be sent to `finmentor.hundredth217@aleeas.com`.

## 5. Retention Policy and Processor Transparency

- **Local workspace data:** Retained on the user's device until the user erases it in the app or clears browser storage. The operator does not receive or retain this local workspace data.
- **Imported spreadsheets:** Parsed locally and discarded immediately after parsing. The import feature does not upload the original file.
- **Online Tutor requests:** Processed only when Local-Only mode is off, online tutor assistance is enabled, and the user submits a question. Automated redaction runs before processing and logging. `audit_logs` retain operational metadata without PII.
- **Rate limiting:** Soft rate limits use a hashed IP value for throttling. The operator should confirm production log retention settings in the hosting dashboards before commercial launch.

### Service Processors

- **Vercel:** Hosts the static frontend and Progressive Web App assets, including the OpenGraph image and app bundle. Vercel may process standard HTTP request metadata in infrastructure logs.
- **Render:** Hosts the optional backend API and PostgreSQL database used for backend operations such as Tutor handling and non-PII `audit_logs`. Render may process standard service and connection metadata in infrastructure logs.
- **AI provider (Groq):** The deployed online Tutor currently uses Groq (`openai/gpt-oss-120b`) as a third-party inference provider. When a user sends a question with Local-Only off, Groq receives only the redacted question and bounded recent conversation history (plus an anonymized, rounded financial summary context when relevant), never the user's saved profile name or merchant list. The operator should document Groq's current data processing terms and retention policy before commercial launch.

The operator should document exact infrastructure log retention periods, execute any required data processing agreements, and disclose any additional subprocessors before commercial launch.

## 6. Educational-Only Disclaimer

FinMentor provides educational simulations only. It is not regulated financial, tax, or investment advice, and it does not create a fiduciary or advisory relationship. Calculations are deterministic estimates for learning and planning. Users should consult qualified professionals for their specific circumstances.

## 7. No Certifications Claimed

FinMentor makes no claim of ISO 27001, SOC 2, PCI DSS, or any other security certification, and this document is not an official Ley 81 compliance seal. This is an honest description of current product behavior and a baseline for legal review. Zero fake certifications, badges, or bank logos are used.

## 8. Operator Pre-Launch Legal Checklist

- [x] Live forwarding contact address: `finmentor.hundredth217@aleeas.com`.
- [ ] Review and publish infrastructure log retention details for Render and Vercel.
- [ ] Confirm Groq terms and document the current data processing terms and retention policy.
- [ ] Obtain final legal review and sign-off from a licensed Panamanian attorney before monetization.
