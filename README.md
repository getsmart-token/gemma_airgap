# Gemma AirGap Agent

The **Gemma AirGap Agent** is a hybrid conversational AI web application that seamlessly switches between Cloud and fully Air-Gapped Local (on-device) processing. It powers the AI terminal at [getstoken.org/agent](https://getstoken.org/agent) — part of the free **GetSmart Token** education platform by [Digital Financial Aid Corporation](https://getstoken.org) (501(c)(3)).

## What It Does

A single floating **Agent Button** launches a full chat terminal. Depending on the module selected, the app routes your prompt either to a fast cloud endpoint or switches to a completely air-gapped, browser-based Gemma 4 model running locally via WebGPU — no data leaves the device.

- **Cloud Mode (Modules 1–4, 6–10):** Proxied through the `/api/chat` Edge route using the Gemini API (`gemma-4-26b-a4b-it` by default). API key stays server-side — never in the client bundle.
- **Local / Air-Gapped Mode (Module 5 — The Neon Ninja):** Downloads Gemma 4 E2B (int4-quantized, ~1.5 GB) into the browser's Cache API via `@mediapipe/tasks-genai` and WebGPU. Once cached the model runs fully offline. The UI badge transitions to `[WifiOff] Air-Gapped` to confirm the edge switch.

## The 10 CitiZen Modules

| # | CitiZen | Skill Focus | Mode |
|---|---------|-------------|------|
| 1 | The Tech Shaman | Local AI · Privacy | Cloud |
| 2 | The Cypher-Nomad | Sovereign Identity · Base Network | Cloud |
| 3 | The Prompt Whisperer | Edge AI Prompting · Cryptography | Cloud |
| 4 | The Urban Samurai | On-Chain Transparency · BaseScan | Cloud |
| 5 | The Neon Ninja | Air-Gapped AI · Offline Security | **Local** |
| 6 | The Solar Monk | AI Hallucinations · Truth Detection | Cloud |
| 7 | The Tech-Bazaar Trader | NFTs vs Liquid Tokens | Cloud |
| 8 | The Steampunk Scrapper | AI Personas · Math Concepts | Cloud |
| 9 | The Street Artist | DeFi Micro-Transactions | Cloud |
| 10 | The Prime | AI Agent Creation · Community Impact | Cloud |

## Workflow

1. Open the terminal at [getstoken.org/agent](https://getstoken.org/agent) (or run locally — see below).
2. Select a module from the drop-down.
3. Enter a prompt — e.g. *"Generate my unique Resistance Call-Sign"* for Module 1.
4. Select **Module 5 (The Neon Ninja)** to trigger local model download and air-gapped mode.

## Local Development

```bash
git clone https://github.com/getsmart-token/gemma_airgap.git
cd gemma_airgap
npm install
cp .env.example .env        # or create .env manually
npm run dev                 # http://localhost:5173
```

### Environment Variables

```env
# Required for cloud modules
VITE_GEMINI_API_KEY=YOUR_GOOGLE_AI_STUDIO_KEY

# Optional overrides
VITE_GEMINI_MODEL=gemma-4-26b-a4b-it   # default cloud model
VITE_LOCAL_MODEL_URL=/models/gemma-4-E2B-it-web.task  # self-host the local model (recommended)
```

### Self-Hosting the Local (Air-Gap) Model

The default `VITE_LOCAL_MODEL_URL` points to HuggingFace, which requires Gemma license acceptance. For reliable local development:

1. Accept the [Gemma license](https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm) on HuggingFace while signed in.
2. Download `gemma-4-E2B-it-web.task` (~1.5 GB).
3. Place it in `public/models/gemma-4-E2B-it-web.task`.
4. Set `VITE_LOCAL_MODEL_URL=/models/gemma-4-E2B-it-web.task` in your `.env`.

This serves the model same-origin — no CORS, no auth issues.

Alternative browser-runnable models:
- **Gemma 4 E4B** (~4 GB, higher quality): `https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it-web.task`
- **Gemma 3n E2B** (multimodal): `https://huggingface.co/google/gemma-3n-E2B-it-litert-lm/resolve/main/gemma-3n-E2B-it-int4-Web.litertlm`

## Tech Stack

| Layer | Technology |
|---|---|
| UI Framework | React 19 + TypeScript |
| Build Tool | Vite |
| Cloud AI | Google Gemini API (`gemma-4-26b-a4b-it` via REST) |
| Local AI | `@mediapipe/tasks-genai` · LiteRT · WebGPU |
| Styling | CSS variables · GetsToken branding (`#16A34A`, `#0A120A`, Inter) |

## Architecture Notes

- **API key security:** Cloud calls are proxied through the Next.js `/api/chat` Edge route on the main site — the `VITE_GEMINI_API_KEY` is only needed for standalone local dev. In production the key never reaches the client bundle.
- **Thinking budget:** Gemma 4 cloud (`gemma-4-26b-a4b-it`) has thinking OFF by default — no `thinkingConfig` is sent. Gemini 2.5+ gets `thinkingBudget: 0` explicitly to prevent silent token consumption.
- **Offline hash:** Module 5 sessions append a unique `#OFFLINE-HASH-XXXXXXXX` to every reply, cryptographically confirming the response was generated on-device.
- **Transcript windowing:** A 3 000-token sliding window preserves the system prompt and drops the oldest conversation turns to avoid context overflow.

## Repository Structure

```
gemma_airgap/
├── src/
│   ├── components/
│   │   ├── AgentButton.tsx   # Floating pulsing button
│   │   └── ChatUI.tsx        # Full chat terminal UI
│   ├── data/
│   │   └── modules.ts        # Module definitions (CitiZens, prompts, modes)
│   ├── prompts/
│   │   └── buildSystemPrompt.ts
│   ├── services/
│   │   ├── CloudAgent.ts     # Gemini API multi-turn chat
│   │   └── LocalAgent.ts     # MediaPipe/LiteRT on-device inference
│   ├── App.tsx
│   └── main.tsx
├── public/
│   └── models/               # Place self-hosted .task file here
├── index.html
└── vite.config.ts
```

## Related Repositories

- **Main site:** [getsmart-token/getsmart-web](https://github.com/getsmart-token/getsmart-web) — Next.js 15 on Cloudflare Pages
- **Help docs:** [getsmart-token/gs_help_int](https://github.com/getsmart-token/gs_help_int) — Hugo documentation site

## About GetSmart Token

GetSmart is operated by **Digital Financial Aid Corporation**, a 501(c)(3) nonprofit (EIN 88-3868816), providing free independent education and verified skill credentials to workers and learners worldwide. $GETS tokens are non-tradable utility tokens issued on the Base network (Coinbase) to record educational achievement.

- Website: [getstoken.org](https://getstoken.org)
- Agent demo: [getstoken.org/agent](https://getstoken.org/agent)
- Course: [getstoken.org/course](https://getstoken.org/course)
- Contact: [hello@getstoken.org](mailto:hello@getstoken.org)
