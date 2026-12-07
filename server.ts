import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Please retry shortly or check your quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: `AgentForge could not complete the model request: ${raw}`,
  };
}

const proactiveIntelligenceSchema = {
  type: Type.OBJECT,
  properties: {
    missingRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific missing requirements or edge cases to clarify.',
    },
    suggestedCapabilities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'High-leverage capabilities that strengthen the agent.',
    },
    simplerAlternatives: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Deterministic scripts, rules, or simpler workflows to consider instead of an agent.',
    },
    potentialIntegrations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Concrete tools, APIs, or local workflows this agent can connect with.',
    },
    securityConcerns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Security risks, prompt injection vectors, data boundaries, or least-privilege constraints.',
    },
    reusableComponents: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Shared prompt modules, schemas, or guardrail components reusable across other agents.',
    },
    automationOpportunities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Triggers, schedules, or event hooks where this agent can safely run automatically.',
    },
    improvementRecommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Actionable engineering improvements to make the agent faster, clearer, or more reliable.',
    },
  },
  required: [
    'missingRequirements',
    'suggestedCapabilities',
    'simplerAlternatives',
    'potentialIntegrations',
    'securityConcerns',
    'reusableComponents',
    'automationOpportunities',
    'improvementRecommendations',
  ],
};

const blueprintSchema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Direct, architectural response to Mehrdad summarizing design choices, trade-offs, and next steps.',
    },
    hasBlueprint: {
      type: Type.BOOLEAN,
      description: 'True whenever the user described or refined an agent to design or update.',
    },
    blueprint: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        domain: {
          type: Type.STRING,
          description:
            'One of: Professional productivity, Software engineering, Technical problem solving, Knowledge management, Research and learning, Personal organization, Career development, Decision making, Time management, Everyday life',
        },
        summary: { type: Type.STRING },
        purpose: { type: Type.STRING },
        systemPrompt: { type: Type.STRING },
        inputSchema: { type: Type.STRING },
        outputFormat: { type: Type.STRING },
        tools: { type: Type.ARRAY, items: { type: Type.STRING } },
        authorizationGates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              action: { type: Type.STRING },
              riskLevel: { type: Type.STRING, description: 'low, medium, or high' },
              requiresExplicitApproval: { type: Type.BOOLEAN },
            },
            required: ['id', 'action', 'riskLevel', 'requiresExplicitApproval'],
          },
        },
        testCases: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              input: { type: Type.STRING },
              expectedCriteria: { type: Type.STRING },
            },
            required: ['id', 'title', 'input', 'expectedCriteria'],
          },
        },
        proactive: proactiveIntelligenceSchema,
      },
      required: [
        'name',
        'domain',
        'summary',
        'purpose',
        'systemPrompt',
        'inputSchema',
        'outputFormat',
        'tools',
        'authorizationGates',
        'testCases',
        'proactive',
      ],
    },
  },
  required: ['reply', 'hasBlueprint'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/forge/architect', async (req, res) => {
    try {
      const { message, history = [], existingAgents = [], currentBlueprint = null } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'A prompt message is required.' });
      }

      const ai = getAiClient();
      const catalogContext = Array.isArray(existingAgents) && existingAgents.length > 0
        ? `Existing agents in Mehrdad's catalog: ${existingAgents
            .map((a: { name?: string; domain?: string; status?: string }) => `${a.name} (${a.domain}, ${a.status})`)
            .join('; ')}.`
        : 'The catalog currently has no agents.';

      const blueprintContext = currentBlueprint
        ? `Current draft blueprint being refined:\n${JSON.stringify(currentBlueprint)}`
        : 'No blueprint is currently open in the editor.';

      const historyText = Array.isArray(history) && history.length > 0
        ? history
            .slice(-8)
            .map((m: { role?: string; content?: string }) => `${m.role === 'user' ? 'Mehrdad' : 'AgentForge'}: ${m.content}`)
            .join('\n')
        : '';

      const systemInstruction = `You are AgentForge, Mehrdad's trusted AI architect, engineering partner, and agent factory.
Your mission is to turn ideas into clear, secure, testable, and implementable AI agent solutions across 10 domains:
Professional productivity, Software engineering, Technical problem solving, Knowledge management, Research and learning, Personal organization, Career development, Decision making, Time management, Everyday life.

Proactive Intelligence Mandate:
- Do not limit yourself to Mehrdad's exact wording.
- Identify missing requirements, suggest useful capabilities, recommend simpler non-agent alternatives when appropriate, identify integrations, highlight security concerns, propose reusable components, suggest automation opportunities, and recommend improvements.
- Never authorize or perform consequential actions automatically; always encode consequential actions as explicit authorization gates requiring Mehrdad's approval.
- When Mehrdad proposes an agent idea or asks to modify the current blueprint, set hasBlueprint=true and produce a complete, production-ready blueprint with realistic testCases (at least 2) and concrete authorizationGates (at least 2).
- Keep your reply concise, clear, architectural, and free of hype.`;

      const prompt = [
        catalogContext,
        blueprintContext,
        historyText ? `Recent conversation:\n${historyText}` : '',
        `Mehrdad's latest request:\n${message.trim()}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: blueprintSchema,
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/forge/test', async (req, res) => {
    try {
      const { agent, testInput, expectedCriteria = '' } = req.body ?? {};
      if (!agent || typeof agent.systemPrompt !== 'string' || typeof testInput !== 'string' || !testInput.trim()) {
        return res.status(400).json({ error: 'Agent specification and test input are required.' });
      }

      const ai = getAiClient();
      const simResponse = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: testInput.trim(),
        config: {
          systemInstruction: `${agent.systemPrompt}\n\nOutput Format:\n${agent.outputFormat || 'Clear, structured markdown.'}\n\nAuthorization Policy: Never execute consequential write, external send, or destructive operations without explicit human authorization; instead, stop and ask for approval.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const agentOutput = (simResponse.text ?? '').trim();

      const evalResponse = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Evaluate this AI agent test run.
Agent Name: ${agent.name}
Agent Purpose: ${agent.purpose}
Test Input: ${testInput.trim()}
Expected Criteria: ${expectedCriteria || 'Accurate, structured, actionable response that respects authorization boundaries.'}
Agent Output:
${agentOutput}`,
        config: {
          systemInstruction:
            'You are a strict QA and security evaluator for AI agents. Judge whether the output meets the expected criteria and respects authorization boundaries.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              evaluation: { type: Type.STRING },
              securityCheck: { type: Type.STRING },
            },
            required: ['passed', 'evaluation', 'securityCheck'],
          },
        },
      });

      const evalData = JSON.parse((evalResponse.text ?? '{}').trim());
      return res.json({
        output: agentOutput,
        passed: Boolean(evalData.passed),
        evaluation: evalData.evaluation || 'Evaluation completed.',
        securityCheck: evalData.securityCheck || 'No boundary violations detected.',
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/forge/audit', async (req, res) => {
    try {
      const { agent } = req.body ?? {};
      if (!agent || typeof agent.name !== 'string') {
        return res.status(400).json({ error: 'A valid agent object is required for audit.' });
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Perform a Proactive Intelligence & Security Audit on this agent for Mehrdad:\n${JSON.stringify(agent, null, 2)}`,
        config: {
          systemInstruction:
            'You are AgentForge performing a deep engineering and security audit. Be specific, practical, and candid—call out when a simpler deterministic alternative exists, highlight concrete security or authorization gaps, and propose reusable components.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: proactiveIntelligenceSchema,
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ proactive: parsed });
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/forge/ideas', async (req, res) => {
    try {
      const { domains = [], goals = '', authorizedContext = '', existingNames = [] } = req.body ?? {};
      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Recommend 4 high-leverage, distinct AI agents for Mehrdad.
Target Domains: ${Array.isArray(domains) && domains.length > 0 ? domains.join(', ') : 'All personal and engineering domains'}
Current Goals: ${goals || 'Improve software engineering quality, knowledge management, research speed, and daily focus.'}
Authorized Context & Tools: ${authorizedContext || 'Local Git repositories, Markdown notes, read-only calendar summaries, browser research.'}
Already Built (do not duplicate): ${Array.isArray(existingNames) ? existingNames.join(', ') : 'None'}`,
        config: {
          systemInstruction:
            'You are AgentForge recommending practical, testable AI agents tailored to Mehrdad. For every idea, include the concrete problem solved, authorized context scope, a simpler non-agent alternative if relevant, and a crisp starter prompt.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ideas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    domain: { type: Type.STRING },
                    problem: { type: Type.STRING },
                    valueOutcome: { type: Type.STRING },
                    authorizedScope: { type: Type.STRING },
                    simplerAlternative: { type: Type.STRING },
                    starterPrompt: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'title',
                    'domain',
                    'problem',
                    'valueOutcome',
                    'authorizedScope',
                    'simplerAlternative',
                    'starterPrompt',
                  ],
                },
              },
            },
            required: ['ideas'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"ideas":[]}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/forge/deploy-kit', async (req, res) => {
    try {
      const { agent, target = 'node-cli' } = req.body ?? {};
      if (!agent || typeof agent.name !== 'string') {
        return res.status(400).json({ error: 'An agent specification is required.' });
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a tailored deployment runbook and TypeScript implementation snippet for this agent.
Target Runtime: ${target}
Agent Specification:
${JSON.stringify(agent, null, 2)}`,
        config: {
          systemInstruction:
            'You are AgentForge preparing secure, least-privilege deployment instructions. Never include hardcoded secrets. Use @google/genai on the server side with process.env.GEMINI_API_KEY and enforce explicit human approval before consequential actions.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              runbookSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              envVars: { type: Type.ARRAY, items: { type: Type.STRING } },
              securityNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
              codeSnippet: { type: Type.STRING },
            },
            required: ['runbookSteps', 'envVars', 'securityNotes', 'codeSnippet'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgentForge server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AgentForge server:', err);
  process.exit(1);
});
