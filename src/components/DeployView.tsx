import { useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { requestDeployKit } from '../services/forgeApi';
import type { AgentSpec, DeploymentBundle, DeploymentTarget } from '../types/agent';
import {
  evaluateDeploymentReadiness,
  generateBaselineDeploymentBundle,
  getDeploymentTargetLabel,
} from '../utils/agentLogic';

interface DeployViewProps {
  agents: AgentSpec[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onAuthorizeDeploy: (
    agentId: string,
    target: DeploymentTarget,
    approvedGateIds: string[]
  ) => void;
}

const TARGET_OPTIONS: Array<{
  id: DeploymentTarget;
  label: string;
  description: string;
}> = [
  {
    id: 'node-cli',
    label: 'Node.js / TypeScript CLI',
    description: 'Run on-demand from your terminal with explicit stdout review.',
  },
  {
    id: 'express-webhook',
    label: 'Express Webhook Service',
    description: 'HTTP endpoint that returns proposed actions for approval.',
  },
  {
    id: 'cron-worker',
    label: 'Scheduled Cron Worker',
    description: 'Writes reviewable Markdown drafts on a recurring schedule.',
  },
  {
    id: 'mcp-server',
    label: 'MCP Tool Server',
    description: 'Scoped tool handler for local IDE or desktop MCP clients.',
  },
];

export function DeployView({
  agents,
  selectedAgentId,
  onSelectAgent,
  onAuthorizeDeploy,
}: DeployViewProps) {
  const activeAgent =
    agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? null;

  const [target, setTarget] = useState<DeploymentTarget>('node-cli');
  const [approvedGateIds, setApprovedGateIds] = useState<string[]>([]);
  const [customBundle, setCustomBundle] = useState<DeploymentBundle | null>(null);
  const [isGeneratingKit, setIsGeneratingKit] = useState(false);
  const [kitError, setKitError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCustomBundle(null);
    setKitError(null);
    if (activeAgent?.deploymentRecord) {
      setTarget(activeAgent.deploymentRecord.target);
      setApprovedGateIds(activeAgent.deploymentRecord.approvedGateIds);
    } else {
      setApprovedGateIds([]);
    }
  }, [activeAgent?.id]);

  if (!activeAgent) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-12 text-center">
        <h1 className="text-lg font-semibold text-slate-900">No agents available to deploy</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create and save an agent blueprint first, then return here to prepare its deployment kit.
        </p>
      </div>
    );
  }

  const baselineBundle = generateBaselineDeploymentBundle(activeAgent, target);
  const activeBundle = customBundle ?? baselineBundle;
  const readiness = evaluateDeploymentReadiness(activeAgent, approvedGateIds);

  const toggleGate = (gateId: string) => {
    setApprovedGateIds((prev) =>
      prev.includes(gateId)
        ? prev.filter((id) => id !== gateId)
        : [...prev, gateId]
    );
  };

  const handleGenerateAiKit = async () => {
    setIsGeneratingKit(true);
    setKitError(null);
    try {
      const response = await requestDeployKit({ agent: activeAgent, target });
      setCustomBundle({
        target,
        targetLabel: baselineBundle.targetLabel,
        runbookSteps: response.runbookSteps,
        envVars: response.envVars,
        securityNotes: response.securityNotes,
        codeSnippet: response.codeSnippet,
      });
    } catch (err) {
      setKitError(
        err instanceof Error ? err.message : 'Failed to generate AI-tailored deployment kit.'
      );
    } finally {
      setIsGeneratingKit(false);
    }
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(activeBundle.codeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadRunbook = () => {
    const markdown = [
      `# Deployment Kit: ${activeAgent.name}`,
      `Target Runtime: ${activeBundle.targetLabel}`,
      `Domain: ${activeAgent.domain}`,
      '',
      '## Runbook Steps',
      ...activeBundle.runbookSteps.map((s, i) => `${i + 1}. ${s}`),
      '',
      '## Required Environment Variables',
      ...activeBundle.envVars.map((v) => `- ${v}`),
      '',
      '## Security & Authorization Notes',
      ...activeBundle.securityNotes.map((n) => `- ${n}`),
      '',
      '## Implementation Starter',
      '```ts',
      activeBundle.codeSnippet,
      '```',
    ].join('\n');

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeAgent.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-deploy-kit.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Deploy Agent
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Prepare least-privilege deployment kits and authorize consequential permissions before rollout.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Pane: Agent Selection, Runtime, & Authorization Gates */}
        <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <label
              htmlFor="deploy-agent-select"
              className="block text-xs font-semibold text-slate-700"
            >
              Select Agent from Catalog
            </label>
            <select
              id="deploy-agent-select"
              value={activeAgent.id}
              onChange={(e) => onSelectAgent(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.status})
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500">
              <span>{activeAgent.domain}</span>
              <span aria-hidden="true"> · </span>
              <span
                className={
                  activeAgent.status === 'Deployed'
                    ? 'font-semibold text-emerald-700'
                    : activeAgent.status === 'Tested'
                      ? 'font-semibold text-blue-700'
                      : 'font-semibold text-amber-700'
                }
              >
                {activeAgent.status}
              </span>
            </p>
          </div>

          <fieldset className="border-t border-slate-200 pt-5">
            <legend className="text-xs font-semibold text-slate-700">
              Target Runtime
            </legend>
            <div className="mt-3 space-y-2">
              {TARGET_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                    target === opt.id
                      ? 'border-blue-700 bg-blue-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="deployment-target"
                    value={opt.id}
                    checked={target === opt.id}
                    onChange={() => {
                      setTarget(opt.id);
                      setCustomBundle(null);
                    }}
                    className="mt-1 h-4 w-4 accent-blue-700"
                  />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">
                      {opt.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Explicit Authorization Gate */}
          <div className="border-t border-slate-200 pt-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Required Authorization Gates
              </h2>
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                {readiness.approvedCount} of {readiness.requiredCount} approved
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Consequential actions require Mehrdad’s explicit authorization before deployment is approved.
            </p>

            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {activeAgent.authorizationGates.map((gate) => {
                const checked = approvedGateIds.includes(gate.id);
                return (
                  <label
                    key={gate.id}
                    className="flex cursor-pointer items-start gap-3 py-3 transition-colors hover:bg-slate-50/70"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleGate(gate.id)}
                      className="mt-0.5 h-4 w-4 rounded accent-blue-700"
                    />
                    <span className="text-xs leading-relaxed">
                      <span className="block font-medium text-slate-900">
                        {gate.action}
                      </span>
                      <span
                        className={`mt-0.5 block ${
                          gate.riskLevel === 'high'
                            ? 'text-red-700'
                            : gate.riskLevel === 'medium'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {gate.riskLevel} risk · explicit human confirmation gate
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            {readiness.warnings.length > 0 && (
              <div className="border-t border-amber-200 pt-3 text-xs text-amber-800 space-y-1">
                {readiness.warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={!readiness.ready}
              onClick={() =>
                onAuthorizeDeploy(activeAgent.id, target, approvedGateIds)
              }
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Authorize & Mark Deployed
            </button>

            {activeAgent.deploymentRecord && (
              <div className="border-t border-emerald-200 pt-3 text-xs text-emerald-800">
                <p className="font-semibold">Deployment Authorized</p>
                <p className="mt-0.5 tabular-nums">
                  Approved by {activeAgent.deploymentRecord.authorizedBy} on{' '}
                  {new Date(activeAgent.deploymentRecord.authorizedAt).toLocaleString()} for{' '}
                  {getDeploymentTargetLabel(activeAgent.deploymentRecord.target)}.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Deployment Kit & Runbook */}
        <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {activeBundle.targetLabel} Kit
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Server-side @google/genai setup with strict approval boundaries.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isGeneratingKit}
                onClick={handleGenerateAiKit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isGeneratingKit ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {isGeneratingKit ? 'Tailoring...' : 'Tailor Kit with AI'}
              </button>
              <button
                type="button"
                onClick={handleDownloadRunbook}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Kit (.md)
              </button>
            </div>
          </div>

          {kitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {kitError}
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              01. Deployment Steps
            </h3>
            <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              {activeBundle.runbookSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                02. Environment Variables
              </h3>
              <ul className="mt-2 space-y-1.5 font-mono text-xs text-slate-700">
                {activeBundle.envVars.map((env, idx) => (
                  <li key={idx}>{env}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-amber-800">
                03. Security Hardening
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                {activeBundle.securityNotes.map((note, idx) => (
                  <li key={idx}>• {note}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                04. Runnable Starter Implementation
              </h3>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2.5 max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{activeBundle.codeSnippet}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
