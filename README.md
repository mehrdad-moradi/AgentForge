# AgentForge

**AgentForge** is a personal AI agent architect, catalog, test sandbox, proactive intelligence auditor, and deployment workbench designed to turn ideas into clear, secure, testable, and implementable AI agents across engineering and everyday life.

## Features

- **Architect Studio** — Co-design AI agent blueprints conversationally or author specifications manually, complete with input/output contracts, system instructions, scoped tool lists, verification test cases, and consequential authorization gates.
- **Agent Catalog** — Organize existing agents across 10 personal and technical domains with live search, domain/lifecycle filtering (`Draft`, `Tested`, `Deployed`), sorting, duplication, and JSON import/export.
- **Live Test Sandbox** — Execute an agent's system prompt and authorization guardrails against structured verification scenarios or ad-hoc adversarial prompts, logging pass/fail evaluations and security checks.
- **Proactive Intelligence Audit** — Evaluates every agent across 8 engineering dimensions:
  - Security & authorization concerns
  - Missing requirements
  - Simpler non-agent alternatives
  - Suggested capabilities
  - Potential integrations
  - Reusable components
  - Automation opportunities
  - Improvement recommendations
- **Agent Ideas** — Recommends high-leverage agents tailored to selected focus domains, current goals, and authorized data boundaries, alongside simpler non-agent alternatives and one-click transfer into Architect Studio.
- **Deploy Agent** — Prepares least-privilege deployment kits (`Node.js / TypeScript CLI`, `Express Webhook Service`, `Scheduled Cron Worker`, or `MCP Tool Server`) with runnable starter code, environment variable checklists, and mandatory explicit authorization gates before marking an agent deployed.

## Ecosystem Domains

AgentForge organizes agents across 10 core domains:

1. Professional productivity
2. Software engineering
3. Technical problem solving
4. Knowledge management
5. Research and learning
6. Personal organization
7. Career development
8. Decision making
9. Time management
10. Everyday life

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Express (`server.ts`) with Vite middleware in development and static asset serving in production
- **AI Integration**: Server-side `@google/genai` SDK (`gemini-4-hydrogen`) via `/api/forge/*` endpoints
- **Persistence**: Local browser persistence (`localStorage`) with JSON catalog import/export
- **Testing**: Node built-in test runner (`node:test`) with `tsx`

## Getting Started

### Prerequisites

- Node.js 22+
- A Gemini API key

### Installation

```bash
git clone <your-repo-url>
cd agentforge
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and configure your server-side key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
```

> **Security Note**: `GEMINI_API_KEY` is read exclusively by the Express backend in `server.ts` and is never exposed to the browser bundle. Never commit `.env` to version control.

### Running Locally

Start the full-stack development server (Express API + Vite frontend on port `3000`):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Building for Production

```bash
npm run build
NODE_ENV=production npm start
```

### Type Checking & Unit Tests

```bash
# TypeScript check
npm run lint

# Core domain logic unit tests
npx tsx --test src/utils/agentLogic.test.ts
```

## Project Structure

```text
├── server.ts                        # Express server + server-side Gemini API routes
├── index.html                       # Application shell and font imports
├── src/
│   ├── App.tsx                      # Workspace layout, navigation, and persistence
│   ├── components/
│   │   ├── ArchitectStudioView.tsx  # Conversational architect & blueprint editor
│   │   ├── CatalogView.tsx          # Searchable, filterable agent catalog table
│   │   ├── IdeasView.tsx            # Goal & domain-driven agent recommendations
│   │   ├── DeployView.tsx           # Runtime deployment kits & authorization gates
│   │   ├── AgentDetailModal.tsx     # Spec editor, live test sandbox, & audit inspector
│   │   └── ProactivePanel.tsx       # 8-dimension proactive intelligence breakdown
│   ├── data/
│   │   └── seedAgents.ts            # Initial starter agents and curated ideas
│   ├── services/
│   │   └── forgeApi.ts              # Typed client wrappers for /api/forge/* routes
│   ├── types/
│   │   └── agent.ts                 # TypeScript interfaces and domain types
│   └── utils/
│       ├── agentLogic.ts            # Pure filtering, validation, readiness, & bundle logic
│       └── agentLogic.test.ts       # Unit tests for core logic
└── .env.example                     # Environment variable template
```

## API Endpoints

All model interactions run through server-side Express routes:

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/forge/architect` | `POST` | Conversational agent design and structured blueprint generation |
| `/api/forge/test` | `POST` | Executes an agent prompt in the sandbox and evaluates test criteria |
| `/api/forge/audit` | `POST` | Runs an 8-dimension Proactive Intelligence & security audit |
| `/api/forge/ideas` | `POST` | Generates tailored agent recommendations for selected domains & goals |
| `/api/forge/deploy-kit` | `POST` | Generates runtime-specific deployment steps and starter code |

## License

Apache-2.0
