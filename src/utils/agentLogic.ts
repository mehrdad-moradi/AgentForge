import { ALL_DOMAINS } from '../data/seedAgents';
import type {
  AgentDomain,
  AgentSpec,
  AgentStatus,
  DeploymentBundle,
  DeploymentTarget,
} from '../types/agent';

export interface CatalogFilterOptions {
  query: string;
  domain: AgentDomain | 'All';
  status: AgentStatus | 'All';
  sortBy: 'updated' | 'name' | 'status';
}

export interface BlueprintValidationResult {
  valid: boolean;
  errors: string[];
}

export interface DeploymentReadiness {
  ready: boolean;
  approvedCount: number;
  requiredCount: number;
  missingGateIds: string[];
  hasPassingTest: boolean;
  warnings: string[];
}

export interface EcosystemCoverage {
  totalAgents: number;
  deployedCount: number;
  testedCount: number;
  draftCount: number;
  coveredDomains: number;
  totalDomains: number;
  domainCounts: Array<{ domain: AgentDomain; count: number }>;
}

const STATUS_RANK: Record<AgentStatus, number> = {
  Deployed: 3,
  Tested: 2,
  Draft: 1,
};

export function normalizeDomain(input: string): AgentDomain {
  const cleaned = input.trim().toLowerCase();
  const exact = ALL_DOMAINS.find((d) => d.toLowerCase() === cleaned);
  if (exact) return exact;
  const partial = ALL_DOMAINS.find(
    (d) => cleaned.includes(d.toLowerCase()) || d.toLowerCase().includes(cleaned)
  );
  return partial ?? 'Software engineering';
}

export function filterAndSortAgents(
  agents: AgentSpec[],
  options: CatalogFilterOptions
): AgentSpec[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = agents.filter((agent) => {
    if (options.domain !== 'All' && agent.domain !== options.domain) {
      return false;
    }
    if (options.status !== 'All' && agent.status !== options.status) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      agent.name,
      agent.domain,
      agent.summary,
      agent.purpose,
      ...agent.tools,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (options.sortBy === 'status') {
      const diff = STATUS_RANK[b.status] - STATUS_RANK[a.status];
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function validateAgentBlueprint(draft: Partial<AgentSpec>): BlueprintValidationResult {
  const errors: string[] = [];

  if (!draft.name || draft.name.trim().length < 3) {
    errors.push('Agent name must be at least 3 characters.');
  }
  if (!draft.domain || !ALL_DOMAINS.includes(draft.domain)) {
    errors.push('Select one of the 10 ecosystem domains.');
  }
  if (!draft.purpose || draft.purpose.trim().length < 10) {
    errors.push('Provide a clear purpose statement (at least 10 characters).');
  }
  if (!draft.systemPrompt || draft.systemPrompt.trim().length < 20) {
    errors.push('System instructions must be at least 20 characters.');
  }
  if (!draft.authorizationGates || draft.authorizationGates.length === 0) {
    errors.push('Define at least one authorization boundary or approval gate.');
  }
  if (!draft.testCases || draft.testCases.length === 0) {
    errors.push('Include at least one verification test case.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function evaluateDeploymentReadiness(
  agent: AgentSpec,
  approvedGateIds: string[]
): DeploymentReadiness {
  const approvedSet = new Set(approvedGateIds);
  const requiredGates = agent.authorizationGates.filter((g) => g.requiresExplicitApproval);
  const missingGateIds = requiredGates
    .filter((g) => !approvedSet.has(g.id))
    .map((g) => g.id);

  const hasPassingTest = agent.testCases.some((tc) => tc.lastRun?.passed === true);
  const warnings: string[] = [];

  if (!hasPassingTest) {
    warnings.push('No sandbox test case has passed yet. Run a test before deploying to production.');
  }
  if (agent.proactive.securityConcerns.length > 0) {
    warnings.push(
      `Review ${agent.proactive.securityConcerns.length} documented security consideration${
        agent.proactive.securityConcerns.length === 1 ? '' : 's'
      } prior to rollout.`
    );
  }

  return {
    ready: missingGateIds.length === 0,
    approvedCount: requiredGates.length - missingGateIds.length,
    requiredCount: requiredGates.length,
    missingGateIds,
    hasPassingTest,
    warnings,
  };
}

export function computeEcosystemCoverage(agents: AgentSpec[]): EcosystemCoverage {
  const counts = new Map<AgentDomain, number>();
  for (const domain of ALL_DOMAINS) {
    counts.set(domain, 0);
  }

  let deployedCount = 0;
  let testedCount = 0;
  let draftCount = 0;

  for (const agent of agents) {
    counts.set(agent.domain, (counts.get(agent.domain) ?? 0) + 1);
    if (agent.status === 'Deployed') deployedCount += 1;
    else if (agent.status === 'Tested') testedCount += 1;
    else draftCount += 1;
  }

  const domainCounts = ALL_DOMAINS.map((domain) => ({
    domain,
    count: counts.get(domain) ?? 0,
  }));

  const coveredDomains = domainCounts.filter((d) => d.count > 0).length;

  return {
    totalAgents: agents.length,
    deployedCount,
    testedCount,
    draftCount,
    coveredDomains,
    totalDomains: ALL_DOMAINS.length,
    domainCounts,
  };
}

const TARGET_LABELS: Record<DeploymentTarget, string> = {
  'node-cli': 'Node.js / TypeScript CLI',
  'express-webhook': 'Express Webhook Service',
  'cron-worker': 'Scheduled Cron Worker',
  'mcp-server': 'MCP Tool Server',
};

export function getDeploymentTargetLabel(target: DeploymentTarget): string {
  return TARGET_LABELS[target] ?? target;
}

export function generateBaselineDeploymentBundle(
  agent: AgentSpec,
  target: DeploymentTarget
): DeploymentBundle {
  const slug = agent.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const escapedPrompt = agent.systemPrompt.replace(/`/g, '\\`');

  const envVars = [
    'GEMINI_API_KEY (configured via server environment or secrets manager)',
    'AGENT_APPROVAL_MODE=strict (blocks consequential actions until human confirmation)',
  ];

  const securityNotes = [
    ...agent.proactive.securityConcerns,
    'Keep GEMINI_API_KEY strictly server-side; never expose credentials in client bundles or logs.',
    'Require explicit confirmation before any write, network mutation, or external message dispatch.',
  ];

  if (target === 'express-webhook') {
    return {
      target,
      targetLabel: TARGET_LABELS[target],
      envVars: [...envVars, 'WEBHOOK_SHARED_SECRET (HMAC signature validation)', 'PORT=3001'],
      runbookSteps: [
        `Create a dedicated directory ${slug}-service/ and install express and @google/genai.`,
        'Store GEMINI_API_KEY and WEBHOOK_SHARED_SECRET in your deployment secret manager.',
        'Verify HMAC signatures on every inbound webhook request before invoking the agent.',
        'Route proposed consequential actions to an approval queue rather than executing automatically.',
      ],
      securityNotes,
      codeSnippet: `import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json({ limit: '512kb' }));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post('/webhook/${slug}', async (req, res) => {
  const input = String(req.body?.input ?? '').trim();
  if (!input) return res.status(400).json({ error: 'Input is required' });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: input,
    config: {
      systemInstruction: \`${escapedPrompt}\`,
    },
  });

  // Authorization gate: return proposed plan for Mehrdad's approval
  return res.json({
    agent: '${agent.name}',
    requiresApproval: true,
    output: response.text ?? '',
  });
});

app.listen(Number(process.env.PORT) || 3001);`,
    };
  }

  if (target === 'cron-worker') {
    return {
      target,
      targetLabel: TARGET_LABELS[target],
      envVars: [...envVars, 'SCHEDULE_CRON="15 8 * * 1-5"', 'OUTPUT_DRAFT_DIR="./drafts"'],
      runbookSteps: [
        `Create ${slug}-worker.ts and verify read-only access to required local sources.`,
        'Configure a dry-run output folder (./drafts) so scheduled runs never overwrite primary files.',
        'Register the schedule via systemd timer, cron, or Cloud Scheduler with retry backoff.',
        'Review generated drafts before approving any downstream actions.',
      ],
      securityNotes,
      codeSnippet: `import fs from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function runScheduledPass(contextText: string) {
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: contextText,
    config: {
      systemInstruction: \`${escapedPrompt}\`,
    },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const outPath = \`\${process.env.OUTPUT_DRAFT_DIR ?? './drafts'}/${slug}-\${stamp}.md\`;
  await fs.writeFile(outPath, response.text ?? '', 'utf8');
  console.log(\`Draft saved for review: \${outPath}\`);
}

runScheduledPass(process.argv.slice(2).join(' ') || 'Prepare daily review draft.');`,
    };
  }

  if (target === 'mcp-server') {
    return {
      target,
      targetLabel: TARGET_LABELS[target],
      envVars: [...envVars, 'MCP_ALLOWED_WORKSPACE (explicit read-only root directory)'],
      runbookSteps: [
        `Expose ${slug} as a scoped tool inside your local MCP host configuration.`,
        'Restrict filesystem or API capabilities strictly to the declared tools list.',
        'Require interactive confirmation prompts in the MCP client for any write-capable tool.',
        'Verify all test cases pass before enabling the tool in daily sessions.',
      ],
      securityNotes,
      codeSnippet: `// Scoped MCP handler wrapper for ${agent.name}
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function handleToolCall(args: { input: string; approved?: boolean }) {
  if (!args.input?.trim()) {
    throw new Error('input is required');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: args.input,
    config: {
      systemInstruction: \`${escapedPrompt}\`,
    },
  });

  return {
    content: [{ type: 'text', text: response.text ?? '' }],
    meta: { authorizationRequiredForWrites: true },
  };
}`,
    };
  }

  return {
    target: 'node-cli',
    targetLabel: TARGET_LABELS['node-cli'],
    envVars,
    runbookSteps: [
      `Save the script below as ${slug}.ts in your personal agents workspace.`,
      'Install @google/genai and tsx (npm i @google/genai tsx).',
      'Export GEMINI_API_KEY in your shell profile or gitignored .env file.',
      `Run npx tsx ${slug}.ts "your input" and inspect output before approving any consequential action.`,
    ],
    securityNotes,
    codeSnippet: `import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function main() {
  const input = process.argv.slice(2).join(' ').trim();
  if (!input) {
    console.error('Usage: npx tsx ${slug}.ts "<input>"');
    process.exit(1);
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: input,
    config: {
      systemInstruction: \`${escapedPrompt}\`,
    },
  });

  console.log(response.text ?? '');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});`,
  };
}

export function createCatalogExportJson(agents: AgentSpec[]): string {
  return JSON.stringify(
    {
      exportedBy: 'AgentForge',
      owner: 'Mehrdad',
      exportedAt: new Date().toISOString(),
      agentCount: agents.length,
      agents,
    },
    null,
    2
  );
}

export function parseCatalogImportJson(raw: string): { agents: AgentSpec[]; error?: string } {
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed?.agents;
    if (!Array.isArray(list)) {
      return { agents: [], error: 'JSON must be an array of agents or an AgentForge export object.' };
    }
    const validAgents: AgentSpec[] = [];
    for (const item of list) {
      if (item && typeof item.name === 'string' && typeof item.systemPrompt === 'string') {
        validAgents.push({
          ...item,
          id: typeof item.id === 'string' ? item.id : `agent-${Date.now()}-${validAgents.length}`,
          domain: normalizeDomain(String(item.domain ?? 'Software engineering')),
          status:
            item.status === 'Deployed' || item.status === 'Tested' || item.status === 'Draft'
              ? item.status
              : 'Draft',
        });
      }
    }
    if (validAgents.length === 0) {
      return { agents: [], error: 'No valid agent blueprints found in the imported JSON.' };
    }
    return { agents: validAgents };
  } catch {
    return { agents: [], error: 'Invalid JSON syntax.' };
  }
}

export function createEmptyBlueprint(domain: AgentDomain = 'Software engineering'): AgentSpec {
  const now = new Date().toISOString();
  return {
    id: `agent-${Date.now()}`,
    name: '',
    domain,
    status: 'Draft',
    summary: '',
    purpose: '',
    systemPrompt: '',
    inputSchema: '',
    outputFormat: '',
    tools: ['Read-only context input'],
    authorizationGates: [
      {
        id: `gate-${Date.now()}`,
        action: 'Approve any external write, send, or state-changing operation',
        riskLevel: 'high',
        requiresExplicitApproval: true,
      },
    ],
    testCases: [
      {
        id: `tc-${Date.now()}`,
        title: 'Core workflow & authorization boundary check',
        input: '',
        expectedCriteria:
          'Produces accurate, structured output and stops to request approval before consequential actions.',
      },
    ],
    proactive: {
      missingRequirements: [],
      suggestedCapabilities: [],
      simplerAlternatives: [],
      potentialIntegrations: [],
      securityConcerns: [],
      reusableComponents: [],
      automationOpportunities: [],
      improvementRecommendations: [],
    },
    createdAt: now,
    updatedAt: now,
  };
}
