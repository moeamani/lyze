# Lyze

Research data collection and reporting with surveys, interview guides, participant consent, session recordings, manual transcripts and CSV imports. AI assistance and automatic transcription are unavailable. An optional, explicitly labeled synthetic thesis fixture is available for demonstration only. Existing research records are preserved.

## Run locally

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Local development uses PGlite in `.data/pglite`. Set `AUTH_SECRET` in `.env.local`. Accounts use a username and password. For production, connect Postgres using `DATABASE_URL` or `POSTGRES_URL`.

## Amani thesis collection

Open **Projects → Open or set up thesis project** inside the intended workspace. This creates the project in the connected database, with six draft studies:

- Teacher survey and learner survey: background questions, 20 LMS design-quality items, an attention check between CO2 and CO3, and six cognitive-load items.
- Teacher and learner interviews: the Appendix C protocol and Appendix D think-aloud tasks.
- Teacher and learner observation forms: completion, timing, wrong turns, help requests, confirmation checks, emotion quotes and design observations for each task.

The instruments are transcribed from the supplied thesis. TTQ is omitted at the researcher's request. VO4 and UC4 are reverse-scored, but response exports preserve the raw answers. Cognitive-load items accept whole numbers from 0 to 10. Follow-up willingness is optional; collect contact information separately.

Setup is atomic and repeat clicks open the existing project. It starts with zero participants and zero responses. Review the English instruments and consent information, supply researcher contact and any applicable ethics details, and arrange the Persian version described in the thesis before publishing. No ethics approval is asserted by the template. Declining survey consent ends participation before the questionnaire.

Use each survey's builder to review and publish, then its Share tab to obtain a real participant link. Interview guides and transcripts remain editable. Uploading a recording stores the file and preserves any existing transcript. Enter or import the transcript yourself.

## Reports and PDF exports

Open a project's **Reports** tab. **Build data report** assembles charts and tables from saved answers without a model or AI-written narrative. **Blank report** supports manual text, chart and table blocks. Reports can be edited, previewed for PDF, printed or saved as PDF through the browser, downloaded as Markdown, and optionally shared by link. Survey **Results** and **Analyze** tabs provide ordinary descriptive statistics and statistical tools. AI writing and other model entry points remain disabled.

Reports containing demonstration studies or generated responses carry a sample-data notice in the editor, on read-only pages, in PDF/print output and in Markdown exports, independently of report titles and editable blocks.

## Optional synthetic demonstration

Projects also offers a separate **Synthetic demonstration dataset** fixture requested for testing. It contains 172 simulated teacher surveys, 253 simulated learner surveys, 24 short invented interview illustrations and 24 simulated observation sheets. It omits TTQ. Survey counts, female and institution counts, follow-up willingness counts and selected marginal means/SDs use thesis Tables 4.1 and 4.4 as targets. Individual responses, consent choices, dates, conversations and observations are invented. The full original dataset, correlations, reliability and inferential results are not reconstructed.

Every record contains a synthetic origin label that travels with exports. Studies are marked Demo, named SYNTHETIC and closed to public collection. A provenance panel shows the simulated date window and achieved statistics. This fixture never populates the real thesis collection project, and generated responses are excluded from the real-response dashboard total. The date window is the three calendar months ending on the setup date; those dates are explicitly simulated, not collection evidence.

## Deployment configuration

The connected repository deployment uses `npm run build`. Configure:

- `AUTH_SECRET` and the public `APP_URL`.
- `DATABASE_URL` or `POSTGRES_URL` for persistent Postgres.
- A private Vercel Blob store (`BLOB_READ_WRITE_TOKEN`) or S3 storage for durable uploads.

AI and transcription keys are not used. Historical database tables and records remain for compatibility; migrations do not delete existing collected data. The app does not publish surveys automatically.

## Verification

```sh
npm run lint
npm run typecheck
npm test -- tests/unit/thesis.test.ts tests/unit/collection-only.test.ts tests/unit/forms.test.ts tests/unit/interviews-service.test.ts --maxWorkers=1 --hookTimeout=60000 --testTimeout=30000
npm run build
```

Tests for removed model integrations have been replaced with checks that generation is unavailable and cannot make network calls. Thesis tests cover instrument scales and ordering, consent refusal, workspace permissions, repeat setup and empty collection records.
