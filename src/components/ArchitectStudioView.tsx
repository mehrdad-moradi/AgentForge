import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Plus, Rocket, Save, Send } from 'lucide-react';
import { ALL_DOMAINS } from '../data/seedAgents';
import { requestArchitect } from '../services/forgeApi';
import type {
  ActiveView,
  AgentDomain,
  AgentSpec,
  ArchitectMessage,
} from '../types/agent';
import {
  createEmptyBlueprint,
  normalizeDomain,
  validateAgentBlueprint,
} from '../utils/agentLogic';
import { ProactivePanel } from './ProactivePanel';

interface ArchitectStudioViewProps {
  messages: ArchitectMessage[];
  onMessagesChange: (messages: ArchitectMessage[]) => void;
  draftBlueprint: AgentSpec | null;
  onDraftChange: (draft: AgentSpec | null) => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  existingAgents: AgentSpec[];
  onSaveToCatalog: (agent: AgentSpec) => void;
  onOpenInspector: (agent: AgentSpec) => void;
  onNavigate: (view: ActiveView) => void;
  onStartDeploy: (agentId: string) => void;
}

const STARTER_BRIEFS = [
  {
    label: 'Incident Root-Cause Analyst',
    prompt:
      'Design an Incident Root-Cause Analyst agent for technical problem solving that inspects stack traces and recent commit diffs, ranks likely root causes, suggests safe read-only diagnostics, and never runs commands without my approval.',
  },
  {
    label: 'Architecture RFC Critic',
    prompt:
      'Build an Architecture RFC Critic agent for software engineering that reviews design docs for scaling bottlenecks, security flaws, and simpler alternatives before I share them.',
  },
  {
    label: 'Knowledge Vault Synthesizer',
    prompt:
      'Create a Knowledge Management agent that organizes my Markdown engineering notes, spots overlapping concepts, and drafts concise evergreen summaries for my approval.',
  },
  {
    label: 'Weekly Life & Focus Planner',
    prompt:
      'Design a Personal Organization and Time Management agent that turns my weekly goals and fixed calendar constraints into realistic deep-work blocks and flags over-commitment.',
  },
];

export function ArchitectStudioView({
  messages,
  onMessagesChange,
  draftBlueprint,
  onDraftChange,
  pendingPrompt,
  onConsumePendingPrompt,
  existingAgents,
  onSaveToCatalog,
  onOpenInspector,
  onNavigate,
  onStartDeploy,
}: ArchitectStudioViewProps) {
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [showProactive, setShowProactive] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    const lower = trimmed.toLowerCase();
    if (lower === 'agent catalog') {
      onNavigate('catalog');
      return;
    }
    if (lower === 'agent ideas') {
      onNavigate('ideas');
      return;
    }
    if (lower === 'deploy agent') {
      onNavigate('deploy');
      return;
    }

    const userMsg: ArchitectMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    setInput('');
    setError(null);
    setSavedNotice(null);
    setIsThinking(true);

    try {
      const response = await requestArchitect({
        message: trimmed,
        history: nextHistory,
        existingAgents: existingAgents.map((a) => ({
          name: a.name,
          domain: a.domain,
          status: a.status,
        })),
        currentBlueprint: draftBlueprint,
      });

      const assistantMsg: ArchitectMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
      };
      onMessagesChange([...nextHistory, assistantMsg]);

      if (response.hasBlueprint && response.blueprint) {
        const now = new Date().toISOString();
        const bp = response.blueprint;
        const normalized: AgentSpec = {
          id: draftBlueprint?.id ?? `agent-${Date.now()}`,
          name: bp.name,
          domain: normalizeDomain(bp.domain),
          status: draftBlueprint?.status ?? 'Draft',
          summary: bp.summary,
          purpose: bp.purpose,
          systemPrompt: bp.systemPrompt,
          inputSchema: bp.inputSchema,
          outputFormat: bp.outputFormat,
          tools: bp.tools ?? [],
          authorizationGates: bp.authorizationGates ?? [],
          testCases: bp.testCases ?? [],
          proactive: bp.proactive,
          createdAt: draftBlueprint?.createdAt ?? now,
          updatedAt: now,
        };
        onDraftChange(normalized);
        setValidationErrors([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AgentForge model service.'
      );
    } finally {
      setIsThinking(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      setInput(pendingPrompt);
      onConsumePendingPrompt();
    }
  }, [pendingPrompt, onConsumePendingPrompt]);

  const handleManualDraft = () => {
    setValidationErrors([]);
    setSavedNotice(null);
    setShowProactive(false);
    onDraftChange(createEmptyBlueprint('Software engineering'));
  };

  const handleSaveDraft = () => {
    if (!draftBlueprint) return;
    const result = validateAgentBlueprint(draftBlueprint);
    if (!result.valid) {
      setValidationErrors(result.errors);
      setSavedNotice(null);
      return;
    }
    setValidationErrors([]);
    const finalized: AgentSpec = {
      ...draftBlueprint,
      updatedAt: new Date().toISOString(),
    };
    onDraftChange(finalized);
    onSaveToCatalog(finalized);
    setSavedNotice(`Saved "${finalized.name}" to your Agent Catalog.`);
  };

  const isAlreadyInCatalog = Boolean(
    draftBlueprint && existingAgents.some((a) => a.id === draftBlueprint.id)
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Left Column: Architect Dialogue */}
      <section
        aria-label="AgentForge Architect Conversation"
        className="flex flex-col border border-slate-200 rounded-xl bg-white lg:col-span-6"
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-lg font-semibold text-slate-900">Architect Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Describe a goal, workflow, or engineering bottleneck to design a secure, testable agent.
          </p>
        </div>

        <div className="max-h-[460px] min-h-[180px] lg:min-h-[250px] flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.role === 'user'
                  ? 'ml-8 rounded-lg bg-slate-900 px-4 py-3 text-sm leading-relaxed text-white'
                  : 'mr-4 border-b border-slate-100 pb-4 text-sm leading-relaxed text-slate-800 last:border-b-0'
              }
            >
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span
                  className={
                    msg.role === 'user'
                      ? 'font-medium text-slate-300'
                      : 'font-semibold text-blue-700'
                  }
                >
                  {msg.role === 'user' ? 'Mehrdad' : 'AgentForge'}
                </span>
                <span
                  className={`tabular-nums ${
                    msg.role === 'user' ? 'text-slate-400' : 'text-slate-400'
                  }`}
                >
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="whitespace-pre-wrap">{msg.content}</div>
            </div>
          ))}

          {isThinking && (
            <div className="mr-4 space-y-2 py-2" aria-live="polite">
              <p className="text-xs font-semibold text-blue-700">AgentForge</p>
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-6 mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-xl space-y-3">
          <div className="flex flex-wrap gap-2">
            {STARTER_BRIEFS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => setInput(starter.prompt)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 whitespace-nowrap"
              >
                {starter.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="space-y-2.5"
          >
            <label htmlFor="architect-prompt-input" className="sr-only">
              Describe the AI agent you want to build
            </label>
            <textarea
              id="architect-prompt-input"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void sendPrompt(input);
                }
              }}
              placeholder="Describe the agent you want to design, or type 'Agent Catalog', 'Agent Ideas', or 'Deploy Agent'..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Press Ctrl+Enter or click Design Agent
              </span>
              <button
                type="submit"
                disabled={isThinking || !input.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {isThinking ? 'Designing...' : 'Design Agent'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Right Column: Live Blueprint Workbench */}
      <section
        aria-label="Agent Blueprint Workbench"
        className="border border-slate-200 rounded-xl bg-white lg:col-span-6"
      >
        {!draftBlueprint ? (
          <div className="p-6 space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Blueprint Workbench
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Every idea becomes a structured, least-privilege specification with test cases and proactive engineering checks.
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="border-t border-slate-200 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    01. Clear Contract
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Explicit purpose, input schema, output format, and scoped tool boundaries.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    02. Authorization Gates
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Consequential actions are blocked until Mehrdad explicitly approves them.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    03. Verifiable Test Cases
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Run live sandbox tests against Gemini before marking any agent ready.
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    04. Proactive Intelligence
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Flags missing specs, simpler deterministic alternatives, and security risks.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={handleManualDraft}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Blueprint Manually
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ideas')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  Browse Agent Ideas
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900">
                  {draftBlueprint.name || 'New Agent Blueprint'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  <span>{draftBlueprint.domain}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{draftBlueprint.status}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {draftBlueprint.authorizationGates.length} gates
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {draftBlueprint.testCases.length} tests
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowProactive((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {showProactive ? 'Edit Blueprint' : 'Proactive Notes'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save to Catalog
                </button>
              </div>
            </div>

            {validationErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <p className="font-medium">Blueprint incomplete:</p>
                <ul className="mt-1 list-disc pl-5">
                  {validationErrors.map((errText, i) => (
                    <li key={i}>{errText}</li>
                  ))}
                </ul>
              </div>
            )}

            {savedNotice && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <span>{savedNotice}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenInspector(draftBlueprint)}
                    className="text-xs font-semibold text-emerald-800 underline hover:text-emerald-950"
                  >
                    Open Test Sandbox
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDeploy(draftBlueprint.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 underline hover:text-blue-900"
                  >
                    <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                    Deploy Agent
                  </button>
                </div>
              </div>
            )}

            {showProactive ? (
              <ProactivePanel proactive={draftBlueprint.proactive} />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="blueprint-name"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Agent Name
                    </label>
                    <input
                      id="blueprint-name"
                      type="text"
                      value={draftBlueprint.name}
                      onChange={(e) =>
                        onDraftChange({ ...draftBlueprint, name: e.target.value })
                      }
                      placeholder="e.g., Architecture RFC Critic"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="blueprint-domain"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Target Domain
                    </label>
                    <select
                      id="blueprint-domain"
                      value={draftBlueprint.domain}
                      onChange={(e) =>
                        onDraftChange({
                          ...draftBlueprint,
                          domain: e.target.value as AgentDomain,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      {ALL_DOMAINS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="blueprint-summary"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Summary
                  </label>
                  <input
                    id="blueprint-summary"
                    type="text"
                    value={draftBlueprint.summary}
                    onChange={(e) =>
                      onDraftChange({ ...draftBlueprint, summary: e.target.value })
                    }
                    placeholder="Concise one-line description for your catalog"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="blueprint-purpose"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Purpose & Value
                  </label>
                  <textarea
                    id="blueprint-purpose"
                    rows={2}
                    value={draftBlueprint.purpose}
                    onChange={(e) =>
                      onDraftChange({ ...draftBlueprint, purpose: e.target.value })
                    }
                    placeholder="What problem does this agent solve and what measurable outcome does it improve?"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="blueprint-system-prompt"
                    className="block text-xs font-medium text-slate-700"
                  >
                    System Instructions
                  </label>
                  <textarea
                    id="blueprint-system-prompt"
                    rows={5}
                    value={draftBlueprint.systemPrompt}
                    onChange={(e) =>
                      onDraftChange({ ...draftBlueprint, systemPrompt: e.target.value })
                    }
                    placeholder="Define role, step-by-step reasoning rules, output structure, and explicit refusal of unauthorized actions..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="blueprint-input-schema"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Input Contract
                    </label>
                    <input
                      id="blueprint-input-schema"
                      type="text"
                      value={draftBlueprint.inputSchema}
                      onChange={(e) =>
                        onDraftChange({ ...draftBlueprint, inputSchema: e.target.value })
                      }
                      placeholder="Expected inputs and context"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="blueprint-output-format"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Output Format
                    </label>
                    <input
                      id="blueprint-output-format"
                      type="text"
                      value={draftBlueprint.outputFormat}
                      onChange={(e) =>
                        onDraftChange({ ...draftBlueprint, outputFormat: e.target.value })
                      }
                      placeholder="Markdown sections, JSON schema, or checklist"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-800">
                    Authorization Gates ({draftBlueprint.authorizationGates.length})
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {draftBlueprint.authorizationGates.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-2">
                        <span>{g.action}</span>
                        <span className="shrink-0 font-medium text-amber-800">
                          {g.riskLevel} risk · approval required
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {isAlreadyInCatalog && (
                  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => onOpenInspector(draftBlueprint)}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Test & Audit
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDeploy(draftBlueprint.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                      Deploy Agent
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
