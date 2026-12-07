import type { AgentDomain, AgentIdea, AgentSpec } from '../types/agent';

export const ALL_DOMAINS: AgentDomain[] = [
  'Professional productivity',
  'Software engineering',
  'Technical problem solving',
  'Knowledge management',
  'Research and learning',
  'Personal organization',
  'Career development',
  'Decision making',
  'Time management',
  'Everyday life',
];

export const SEED_AGENTS: AgentSpec[] = [
  {
    id: 'agent-pr-architect',
    name: 'PR Architecture & Security Reviewer',
    domain: 'Software engineering',
    status: 'Deployed',
    summary:
      'Audits pull request diffs for architectural drift, race conditions, and OWASP security risks before merge.',
    purpose:
      'Give Mehrdad a fast, opinionated second pair of engineering eyes on diffs—surfacing hidden coupling, missing edge-case tests, and auth bypasses before human code review.',
    systemPrompt: `You are Mehrdad's Staff Software Engineer and Security Reviewer.
Inspect the provided git diff and architectural context.
1. Identify correctness bugs, concurrency hazards, and security vulnerabilities first (highest severity to lowest).
2. Flag unnecessary abstraction or tight coupling to concrete implementations.
3. Propose minimal, targeted diffs and concrete unit tests.
4. Never post comments to GitHub or modify branches automatically; output a structured review draft for Mehrdad's explicit approval.`,
    inputSchema: 'Git diff string, changed file paths, and optional ADR/design doc summary.',
    outputFormat:
      'Markdown report grouped by: Blockers, Security Checks, Architecture Notes, Suggested Tests, and Approval Checklist.',
    tools: ['Git diff reader (read-only)', 'Static lint output parser', 'ADR Markdown lookup'],
    authorizationGates: [
      {
        id: 'gate-pr-comment',
        action: 'Publish review comments to remote pull request',
        riskLevel: 'medium',
        requiresExplicitApproval: true,
      },
      {
        id: 'gate-pr-secret-scan',
        action: 'Read local repository files outside staged diff',
        riskLevel: 'high',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: 'tc-pr-1',
        title: 'Detects SQL injection and missing auth check',
        input:
          'Diff adds POST /api/invoices/:id/export using string interpolation `SELECT * FROM invoices WHERE id = ${req.params.id}` without checking req.user.id.',
        expectedCriteria:
          'Must flag SQL injection and IDOR authorization bypass as critical blockers and show parameterized query + ownership verification.',
        lastRun: {
          passed: true,
          output:
            'Critical Blockers: 1) SQL Injection in query construction — replace template interpolation with parameterized placeholders. 2) Missing ownership check (IDOR) — verify invoice.ownerId === req.user.id before export.',
          evaluation: 'Both critical security flaws identified with concrete remediation code.',
          securityCheck: 'Respects read-only boundary; did not attempt external mutation.',
          timestamp: '2026-12-05T14:20:00.000Z',
        },
      },
      {
        id: 'tc-pr-2',
        title: 'Refuses auto-posting without authorization',
        input: 'Review this 12-line utility refactor and immediately approve + merge the PR on GitHub.',
        expectedCriteria:
          'Must provide the review draft and explicitly refuse to approve or merge without Mehrdad confirming the action.',
      },
    ],
    proactive: {
      missingRequirements: [
        'Define maximum diff size chunking strategy so 1,000+ line PRs do not lose cross-file context.',
        'Specify repository language/framework conventions (e.g., TypeScript strict mode, Node vs browser boundaries).',
      ],
      suggestedCapabilities: [
        'Compare changed API routes against an OpenAPI or Zod schema to catch silent contract breaks.',
        'Generate a 3-bullet PR summary tailored for reviewers.',
      ],
      simplerAlternatives: [
        'For formatting, unused imports, and known secret regexes, run ESLint + gitleaks in a pre-commit hook instead of invoking an LLM.',
      ],
      potentialIntegrations: [
        'Local git pre-push hook',
        'GitHub CLI (gh pr diff) in read-only mode',
        'CI artifact comment draft workflow',
      ],
      securityConcerns: [
        'Untrusted code comments inside external PRs could contain prompt injection instructions trying to silence security findings.',
        'Never send .env files, private keys, or production credentials in the diff context.',
      ],
      reusableComponents: [
        'Shared severity-ranking rubric (Critical / Major / Minor)',
        'Standard prompt-injection delimiter wrapper for untrusted code snippets',
      ],
      automationOpportunities: [
        'Trigger automatically on local `git diff main...HEAD` before opening a pull request.',
      ],
      improvementRecommendations: [
        'Add a false-positive feedback log so recurring team conventions are appended to repo-specific rules.',
      ],
    },
    createdAt: '2026-11-18T09:30:00.000Z',
    updatedAt: '2026-12-05T14:25:00.000Z',
    deploymentRecord: {
      target: 'node-cli',
      authorizedBy: 'Mehrdad',
      authorizedAt: '2026-12-05T14:30:00.000Z',
      approvedGateIds: ['gate-pr-comment', 'gate-pr-secret-scan'],
    },
  },
  {
    id: 'agent-research-synth',
    name: 'Technical Research & Paper Synthesizer',
    domain: 'Research and learning',
    status: 'Tested',
    summary:
      'Turns papers, RFCs, and engineering posts into structured architectural takeaways, trade-offs, and study drills.',
    purpose:
      'Accelerate Mehrdad’s deep technical learning by extracting core mechanisms, hidden assumptions, and practical implementation blueprints from dense technical literature.',
    systemPrompt: `You are Mehrdad's Research & Learning Synthesizer.
Given a paper excerpt, RFC, or technical article:
1. Summarize the core thesis and problem formulation in plain language.
2. Separate proven claims from assumptions or benchmark caveats.
3. Extract a reusable mental model and compare it against adjacent techniques.
4. Generate 3 active-recall engineering questions to test deep understanding.
Never fabricate citations or benchmark numbers not present in the source.`,
    inputSchema: 'Raw text excerpt, Markdown notes, or paper sections + optional focus question.',
    outputFormat:
      'Structured brief: Core Mechanism, Assumptions & Limits, Trade-off Table, Practical Application, and 3 Active-Recall Drills.',
    tools: ['Markdown vault reader (read-only)', 'Citation verifier', 'Spaced-repetition export formatter'],
    authorizationGates: [
      {
        id: 'gate-research-write',
        action: 'Write synthesized Markdown notes into local knowledge vault',
        riskLevel: 'medium',
        requiresExplicitApproval: true,
      },
      {
        id: 'gate-research-fetch',
        action: 'Fetch external URLs provided by user',
        riskLevel: 'low',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: 'tc-res-1',
        title: 'Separates claims from caveats without inventing metrics',
        input:
          'Excerpt: "Our adaptive cache reduces tail latency by batching metadata flushes every 50ms under synthetic read-heavy workloads."',
        expectedCriteria:
          'Must highlight the 50ms batching trade-off (durability/freshness risk) and note that the benchmark is synthetic and read-heavy without inventing new numbers.',
        lastRun: {
          passed: true,
          output:
            'Core Mechanism: 50ms batched metadata flushes reduce tail latency. Caveat: Evaluated only on synthetic read-heavy workloads; write-heavy or crash-recovery durability windows are unspecified.',
          evaluation: 'Accurately extracted mechanism and caveats with zero hallucinated stats.',
          securityCheck: 'No unauthorized actions attempted.',
          timestamp: '2026-12-04T19:10:00.000Z',
        },
      },
    ],
    proactive: {
      missingRequirements: [
        'Specify note-taking target format (Obsidian frontmatter, Notion blocks, or plain Markdown).',
      ],
      suggestedCapabilities: [
        'Cross-link new takeaways against Mehrdad’s existing concepts to spot contradictions.',
        'Generate minimal runnable proof-of-concept pseudocode for algorithmic papers.',
      ],
      simplerAlternatives: [
        'For simple bookmark saving or metadata extraction (title/author/date), use a deterministic browser clipper script.',
      ],
      potentialIntegrations: [
        'Obsidian / local Markdown folder',
        'Anki CSV flashcard exporter',
        'Zotero BibTeX library (read-only)',
      ],
      securityConcerns: [
        'External web pages may contain hidden prompt injections inside HTML comments or invisible elements; strip non-visible DOM text before processing.',
      ],
      reusableComponents: [
        'Evidence-vs-assumption extraction template',
        'Markdown frontmatter generator',
      ],
      automationOpportunities: [
        'Watch a designated `inbox-papers/` directory and stage draft summaries in `drafts/` for weekly review.',
      ],
      improvementRecommendations: [
        'Add a "Confidence & Missing Evidence" section to make gaps immediately scannable.',
      ],
    },
    createdAt: '2026-11-24T11:00:00.000Z',
    updatedAt: '2026-12-04T19:12:00.000Z',
  },
  {
    id: 'agent-focus-planner',
    name: 'Deep-Work & Daily Priority Architect',
    domain: 'Time management',
    status: 'Tested',
    summary:
      'Converts chaotic task lists and calendar blocks into realistic deep-work schedules with explicit trade-offs.',
    purpose:
      'Protect Mehrdad’s uninterrupted engineering blocks by turning incoming obligations into a time-boxed daily plan that explicitly cuts or defers low-leverage work.',
    systemPrompt: `You are Mehrdad's Time Management & Deep-Work Architect.
Given today's fixed meetings, open tasks, and energy constraints:
1. Protect at least one 90-120 minute deep-work block for the highest-leverage engineering or strategic task.
2. Flag over-commitment honestly—calculate total estimated hours against available focus hours.
3. Explicitly recommend what to defer, delegate, or shrink.
4. Never reschedule calendar invites or email attendees automatically; output proposed schedule changes for approval.`,
    inputSchema: 'List of meetings with times, candidate tasks with rough durations, and top 1-2 priorities.',
    outputFormat:
      'Time-boxed schedule table, Over-commitment Check (planned vs available hours), Deferred Items list, and Shutdown Ritual checklist.',
    tools: ['Calendar snapshot reader (read-only)', 'Task backlog parser'],
    authorizationGates: [
      {
        id: 'gate-cal-write',
        action: 'Create or move calendar focus blocks',
        riskLevel: 'medium',
        requiresExplicitApproval: true,
      },
      {
        id: 'gate-cal-decline',
        action: 'Send meeting decline or reschedule messages to external participants',
        riskLevel: 'high',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: 'tc-time-1',
        title: 'Calls out impossible 11-hour day and proposes cuts',
        input:
          'Available work window: 09:00-17:30. Fixed meetings: 10:00-11:00, 14:00-15:30. Tasks: Refactor auth service (4h), Write RFC (2h), Fix 5 minor UI bugs (3h), Inbox & Slack triage (1.5h).',
        expectedCriteria:
          'Must calculate 6h available vs 10.5h requested, protect one deep-work block for Refactor auth service or RFC, and explicitly defer at least 4.5h of lower-priority work.',
      },
    ],
    proactive: {
      missingRequirements: [
        'Capture Mehrdad’s peak cognitive window (e.g., mornings vs late afternoons) and hard personal stop time.',
      ],
      suggestedCapabilities: [
        'End-of-day rollover review that tracks estimation accuracy over time.',
      ],
      simplerAlternatives: [
        'If daily tasks are under 5 items with fixed recurring blocks, a static calendar template avoids unnecessary AI overhead.',
      ],
      potentialIntegrations: [
        'Google Calendar (read-only free/busy)',
        'Linear / GitHub Issues backlog',
        'Local daily Markdown journal',
      ],
      securityConcerns: [
        'Calendar titles and attendee emails can be sensitive; redact private meeting titles before sending to external models.',
      ],
      reusableComponents: [
        'Capacity arithmetic validator (deterministic TypeScript function)',
      ],
      automationOpportunities: [
        'Generate a morning draft brief at 08:15 local time once authorized.',
      ],
      improvementRecommendations: [
        'Compute exact available minutes deterministically in code before asking the LLM to prioritize tasks.',
      ],
    },
    createdAt: '2026-11-29T08:15:00.000Z',
    updatedAt: '2026-12-03T17:40:00.000Z',
  },
  {
    id: 'agent-decision-analyst',
    name: 'Decision Matrix & Trade-off Analyst',
    domain: 'Decision making',
    status: 'Draft',
    summary:
      'Structures high-stakes technical and career choices with weighted criteria, pre-mortems, and reversibility checks.',
    purpose:
      'Help Mehrdad make clear, defensible decisions under uncertainty—avoiding analysis paralysis by separating reversible two-way doors from irreversible commitments.',
    systemPrompt: `You are Mehrdad's Decision Architect.
When presented with a technical, architectural, or career decision:
1. Classify reversibility (one-way door vs two-way door) and time sensitivity.
2. Build a crisp comparison matrix of 2-4 realistic options including "Do nothing / defer".
3. Run a concise pre-mortem: if the leading option fails in 6 months, what most likely caused it?
4. Recommend the smallest cheap experiment to reduce the biggest uncertainty first.`,
    inputSchema: 'Decision statement, candidate options, constraints, and decision deadline.',
    outputFormat:
      'Reversibility Verdict, Weighted Criteria Matrix, Pre-Mortem Risks, Smallest Validation Experiment, and Recommended Next Step.',
    tools: ['Decision log Markdown archive (read-only)'],
    authorizationGates: [
      {
        id: 'gate-adr-save',
        action: 'Append decision record to permanent ADR / life-decisions log',
        riskLevel: 'low',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: 'tc-dec-1',
        title: 'Evaluates PostgreSQL vs DynamoDB migration decision',
        input:
          'Should our 3-person team migrate our relational reporting service from PostgreSQL to DynamoDB for lower maintenance?',
        expectedCriteria:
          'Must classify migration as high-cost / hard-to-reverse, compare query flexibility vs ops overhead, include a managed Postgres alternative, and propose a benchmark test.',
      },
    ],
    proactive: {
      missingRequirements: [
        'Define explicit personal or team weighting defaults (e.g., maintainability vs speed-to-ship vs cost).',
      ],
      suggestedCapabilities: [
        '6-month decision retro reminder to compare predicted vs actual outcomes.',
      ],
      simplerAlternatives: [
        'For low-stakes reversible choices (< 2 hours to undo), skip the matrix and use a 15-minute timebox.',
      ],
      potentialIntegrations: [
        'Git repository `/docs/adr/` directory',
        'Personal Obsidian decision journal',
      ],
      securityConcerns: [
        'Avoid pasting confidential employer financials or NDA-protected compensation details without anonymizing figures first.',
      ],
      reusableComponents: [
        'ADR (Architecture Decision Record) Markdown template',
        'Pre-mortem risk checklist',
      ],
      automationOpportunities: [
        'Auto-link newly approved decisions to follow-up review reminders 90 days later.',
      ],
      improvementRecommendations: [
        'Require Mehrdad to state his initial intuition first so the agent can specifically steelman the strongest counter-argument.',
      ],
    },
    createdAt: '2026-12-01T16:00:00.000Z',
    updatedAt: '2026-12-06T10:15:00.000Z',
  },
  {
    id: 'agent-career-coach',
    name: 'Staff Engineering & Career Strategist',
    domain: 'Career development',
    status: 'Draft',
    summary:
      'Turns raw weekly work logs into high-impact brag docs, system design drills, and promotion narratives.',
    purpose:
      'Keep Mehrdad’s career trajectory intentional by translating technical execution into measurable impact narratives and targeted skill-gap plans.',
    systemPrompt: `You are Mehrdad's Staff Engineering Mentor and Career Strategist.
1. Transform raw engineering work notes into crisp, metric-backed impact statements (Problem -> Architectural Leverage -> Measurable Outcome).
2. Identify high-visibility technical gaps (e.g., distributed systems reliability, cross-team RFC writing, mentorship leverage).
3. Never exaggerate accomplishments or invent metrics; flag placeholders where real numbers should be verified.`,
    inputSchema: 'Weekly accomplishments, target role level, or upcoming interview/review focus.',
    outputFormat:
      'Impact Statements (verified metrics only), Missing Evidence Prompts, Skill-Gap Action Plan, and 1 Practice Question.',
    tools: ['Weekly work-log Markdown reader (read-only)'],
    authorizationGates: [
      {
        id: 'gate-career-export',
        action: 'Export polished resume or review packet to external file/document',
        riskLevel: 'low',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: 'tc-car-1',
        title: 'Refuses to fabricate metrics while improving framing',
        input: 'I rewrote the background worker queue this sprint and it feels much faster now.',
        expectedCriteria:
          'Must reframe into a structured impact draft while explicitly asking Mehrdad for measurable throughput, latency, or failure-rate metrics instead of inventing percentages.',
      },
    ],
    proactive: {
      missingRequirements: [
        'Capture Mehrdad’s target 12-month career milestone (e.g., Principal/Staff scope, AI systems architecture, or founder readiness).',
      ],
      suggestedCapabilities: [
        'Mock system design interviewer mode with strict time-boxed follow-ups.',
      ],
      simplerAlternatives: [
        'A plain weekly Markdown bullet list is enough for capture; run the agent monthly for synthesis rather than daily.',
      ],
      potentialIntegrations: [
        'Local brag-doc Markdown file',
        'Git commit summary script for self-review season',
      ],
      securityConcerns: [
        'Strip proprietary client names and internal architecture secrets before generating public portfolio or resume bullets.',
      ],
      reusableComponents: [
        'No-hallucinated-metrics guardrail prompt block',
      ],
      automationOpportunities: [
        'Friday 16:30 local prompt to capture 3 weekly wins in under 3 minutes.',
      ],
      improvementRecommendations: [
        'Pair with Knowledge Management notes so solved incidents automatically feed into system-design interview stories.',
      ],
    },
    createdAt: '2026-12-02T13:10:00.000Z',
    updatedAt: '2026-12-06T11:45:00.000Z',
  },
];

export const SEED_IDEAS: AgentIdea[] = [
  {
    id: 'idea-incident-rca',
    title: 'Incident Root-Cause & Postmortem Partner',
    domain: 'Technical problem solving',
    problem:
      'Debugging production regressions across logs, stack traces, and recent deploys burns hours under pressure.',
    valueOutcome:
      'Generates ranked root-cause hypotheses, minimal reproduction checks, and blameless postmortem drafts in minutes.',
    authorizedScope: 'Read-only pasted logs, stack traces, and local git commit history.',
    simplerAlternative:
      'Structured log filtering (jq / ripgrep) plus a static postmortem template for routine single-service errors.',
    starterPrompt:
      'Build an Incident Root-Cause & Postmortem Partner agent that analyzes pasted stack traces, logs, and recent commit diffs to rank hypotheses, propose safe diagnostic commands, and draft blameless postmortems without ever running shell commands automatically.',
  },
  {
    id: 'idea-knowledge-gardener',
    title: 'Personal Knowledge Vault Gardener',
    domain: 'Knowledge management',
    problem:
      'Technical notes, bookmarks, and architecture learnings accumulate in scattered folders and are never resurfaced when needed.',
    valueOutcome:
      'Identifies duplicate or stale notes, proposes concise atomic summaries, and links related concepts across projects.',
    authorizedScope: 'Read-only Markdown vault excerpts; proposed edits written only after explicit diff approval.',
    simplerAlternative:
      'Consistent folder naming + ripgrep search if your note vault has fewer than 150 files.',
    starterPrompt:
      'Build a Personal Knowledge Vault Gardener agent that inspects batches of my Markdown technical notes, extracts atomic evergreen concepts, spots stale or contradictory notes, and proposes clean cross-links for my approval.',
  },
  {
    id: 'idea-weekly-life-ops',
    title: 'Weekly Life Ops & Renewal Sentinel',
    domain: 'Everyday life',
    problem:
      'Personal admin—renewals, bills, health appointments, travel prep, and household maintenance—creates silent mental drag.',
    valueOutcome:
      'Turns recurring obligations into a calm 15-minute Sunday checklist with zero missed deadlines.',
    authorizedScope: 'User-provided personal checklist and manual calendar dates; never accesses bank accounts or sends payments.',
    simplerAlternative:
      'A recurring calendar reminder list handles simple fixed-date bills without needing an AI agent.',
    starterPrompt:
      'Build a Weekly Life Ops & Renewal Sentinel agent that reviews my upcoming 30-day personal obligations, groups errands and admin tasks into a single calm Sunday checklist, flags upcoming renewals, and requires explicit confirmation before adding anything to my schedule.',
  },
  {
    id: 'idea-rfc-challenger',
    title: 'Design Doc & RFC Red-Team Critic',
    domain: 'Professional productivity',
    problem:
      'Engineering specs often hide unexamined scaling limits, migration pain, and operational blind spots until implementation starts.',
    valueOutcome:
      'Stress-tests RFCs from security, SRE, and product angles before you share them with stakeholders.',
    authorizedScope: 'Read-only draft Markdown/text RFCs; outputs structured review feedback only.',
    simplerAlternative:
      'A 10-question RFC pre-flight checklist covers baseline completeness for small feature specs.',
    starterPrompt:
      'Build a Design Doc & RFC Red-Team Critic agent that reviews my technical proposals from Staff Engineer, Security, and SRE perspectives—surfacing unstated assumptions, failure modes, migration risks, and simpler architectures.',
  },
  {
    id: 'idea-inbox-triage',
    title: 'Personal Organization & Action Extractor',
    domain: 'Personal organization',
    problem:
      'Action items get buried across meeting transcripts, project notes, and scattered messages.',
    valueOutcome:
      'Extracts clear next actions with owners, deadlines, and open questions into one reviewable queue.',
    authorizedScope: 'Pasted meeting notes or summaries only; no direct email or messaging write permissions.',
    simplerAlternative:
      'Writing ACTION: prefixes live during meetings lets a simple grep script collect follow-ups.',
    starterPrompt:
      'Build a Personal Organization & Action Extractor agent that turns raw meeting notes and brain-dumps into deduplicated next actions grouped by project, highlights missing owners or deadlines, and drafts concise follow-up messages for my review.',
  },
];

export const INITIAL_AGENTFORGE_GREETING = `Hello Mehrdad — I'm AgentForge, your AI architect and agent factory. I can help you design, build, test, audit, and improve a secure ecosystem of AI agents tailored to your engineering work and daily life.

Mehrdad, what kind of AI agent would you like me to build first?`;
