This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Switching between OpenAI and a local Ollama model

The `/api/optimize` endpoint can talk to either the hosted OpenAI API or a
local [Ollama](https://ollama.com) instance, controlled entirely by
`model.config.json` at the project root:

```json
{
  "provider": "openai",
  "openai": {
    "defaultModel": "gpt-4o-mini"
  },
  "ollama": {
    "baseUrl": "http://localhost:11434/v1",
    "model": "llama3"
  }
}
```

- **`provider: "openai"`** — uses the OpenAI API. Requires `OPENAI_API_KEY`
  to be set in `.env.local` (see `.env.example`). The model can still be
  overridden per-request from the UI's model dropdown; if none is sent,
  `openai.defaultModel` is used.
- **`provider: "ollama"`** — points the same OpenAI SDK client at a local
  Ollama server's OpenAI-compatible endpoint (`ollama.baseUrl`) and always
  uses `ollama.model`. No `OPENAI_API_KEY` is required in this mode. Make
  sure `ollama serve` is running and the model has been pulled
  (e.g. `ollama pull llama3`).

To switch providers, just edit `model.config.json` and restart the dev/prod
server — no code changes needed.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
