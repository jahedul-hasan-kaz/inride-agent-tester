# inride AI Agent Tester

Internal web app for QA and developers to chat with the inride AI agent gateway and inspect what it does.
Static single-page app (Vite + React + TypeScript, Tailwind, TanStack Query). It has no server of its own.

## Setup

```bash
npm install
cp .env.example .env   # optional; the default URL is built in
npm run dev            # http://localhost:5174
```

| Env var | Default | Meaning |
|---|---|---|
| `VITE_AI_AGENT_URL` | `https://ai-agent-e67omzgiyq-ue.a.run.app` | Gateway base URL (no trailing slash). More URLs can be added in the UI. |

Other scripts: `npm run typecheck`, `npm run build` (output in `dist/`), `npm run preview`.

## Requirements on the gateway

- `playground.enabled` must be on (otherwise `/v1/playground/*` returns 404).
- This app's origin (e.g. `http://localhost:5174`) must be listed in `playground.cors_origins`.
- Cloud Run must allow unauthenticated access. If it requires authentication, the browser only reports a generic network/CORS error.

Only the backend team can change these settings.

## Privacy

Settings are kept in this browser's `localStorage` only. API keys are never written to disk or to the repo. The app sends no data to third parties.

## Status

- [x] Stage a: shell, config, environment switcher, health badge
- [x] Stage b: dealer and thread lookups, message history
- [x] Stage c/d: chat, streaming, option chips, workflow data, API mode, production safety prompts
- [ ] Stage e: extras, Dockerfile (Part 3)
