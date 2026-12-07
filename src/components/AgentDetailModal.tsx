import { useState } from 'react';
import { Play, Plus, Rocket, Save, Trash2, X } from 'lucide-react';
import { ALL_DOMAINS } from '../data/seedAgents';
import { requestAgentTest, requestProactiveAudit } from '../services/forgeApi';
import type { AgentDomain, AgentSpec, AgentTestCase, RiskLevel } from '../types/agent';
import { validateAgentBlueprint } from '../utils/agentLogic';
import { ProactivePanel } from './ProactivePanel';

interface AgentDetailModalProps {
  agent: AgentSpec;
  onClose: () => void;
  onSave: (updated: AgentSpec) => void;
  onDeploy: (agentId: string) => void;
}

type InspectorTab = 'spec' | 'sandbox' | 'proactive';

export function AgentDetailModal({
  agent,
  onClose,
  onSave,
  onDeploy,
}: AgentDetailModalProps) {
  const [tab, setTab] = useState<InspectorTab>('spec');
  const [draft, setDraft] = useState<AgentSpec>(agent);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const [runningTestId, setRunningTestId] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [customCriteria, setCustomCriteria] = useState('');
  const [customResult, setCustomResult] = useState<{
    passed: boolean;
    output: string;
    evaluation: string;
    securityCheck: string;
  } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const [isAuditing, setIsAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const handleSaveChanges = () => {
    const check = validateAgentBlueprint(draft);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setSaveBanner(null);
      return;
    }
    setValidationErrors([]);
    const updated: AgentSpec = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    setDraft(updated);
    onSave(updated);
    setSaveBanner('Specification saved to Agent Catalog.');
  };

  const handleRunTestCase = async (testCase: AgentTestCase) => {
    setRunningTestId(testCase.id);
    setTestError(null);
    try {
      const result = await requestAgentTest({
        agent: draft,
        testInput: testCase.input,
        expectedCriteria: testCase.expectedCriteria,
      });

      const nextTestCases = draft.testCases.map((tc) =>
        tc.id === testCase.id
          ? {
              ...tc,
              lastRun: {
                ...result,
                timestamp: new Date().toISOString(),
              },
            }
          : tc
      );

      const nextStatus =
        result.passed && draft.status === 'Draft' ? 'Tested' : draft.status;

      const updated: AgentSpec = {
        ...draft,
        status: nextStatus,
        testCases: nextTestCases,
        updatedAt: new Date().toISOString(),
      };
      setDraft(updated);
      onSave(updated);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Test execution failed.');
    } finally {
      setRunningTestId(null);
    }
  };

  const handleRunCustomTest = async () => {
    if (!customInput.trim()) {
      setTestError('Enter a test prompt before running the sandbox.');
      return;
    }
    setRunningTestId('custom');
    setTestError(null);
    try {
      const result = await requestAgentTest({
        agent: draft,
        testInput: customInput,
        expectedCriteria: customCriteria,
      });
      setCustomResult(result);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Custom test execution failed.');
    } finally {
      setRunningTestId(null);
    }
  };

  const handleRunAudit = async () => {
    setIsAuditing(true);
    setAuditError(null);
    try {
      const { proactive } = await requestProactiveAudit(draft);
      const updated: AgentSpec = {
        ...draft,
        proactive,
        updatedAt: new Date().toISOString(),
      };
      setDraft(updated);
      onSave(updated);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Proactive audit failed.');
    } finally {
      setIsAuditing(false);
    }
  };

  const addGate = () => {
    setDraft((prev) => ({
      ...prev,
      authorizationGates: [
        ...prev.authorizationGates,
        {
          id: `gate-${Date.now()}`,
          action: 'Confirm external write or state change',
          riskLevel: 'medium' as RiskLevel,
          requiresExplicitApproval: true,
        },
      ],
    }));
  };

  const addTestCase = () => {
    setDraft((prev) => ({
      ...prev,
      testCases: [
        ...prev.testCases,
        {
          id: `tc-${Date.now()}`,
          title: 'New verification scenario',
          input: '',
          expectedCriteria: '',
        },
      ],
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div className="flex h-full w-full max-w-4xl flex-col bg-white border-l border-slate-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <h2 id="inspector-title" className="truncate text-lg font-semibold text-slate-900">
              {draft.name || 'Untitled Agent'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              <span>{draft.domain}</span>
              <span aria-hidden="true"> · </span>
              <span
                className={
                  draft.status === 'Deployed'
                    ? 'font-medium text-emerald-700'
                    : draft.status === 'Tested'
                      ? 'font-medium text-blue-700'
                      : 'font-medium text-amber-700'
                }
              >
                {draft.status}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">
                {draft.authorizationGates.length} approval{' '}
                {draft.authorizationGates.length === 1 ? 'gate' : 'gates'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDeploy(draft.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              <Rocket className="h-4 w-4" aria-hidden="true" />
              Deploy Agent
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Agent inspector sections"
          className="flex items-center gap-6 border-b border-slate-200 px-6"
        >
          {(
            [
              ['spec', 'Specification'],
              ['sandbox', 'Test Sandbox'],
              ['proactive', 'Proactive Audit'],
            ] as Array<[InspectorTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`border-b-2 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === 'spec' && (
            <div className="space-y-6">
              {validationErrors.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <p className="font-medium">Fix these fields before saving:</p>
                  <ul className="mt-1 list-disc pl-5">
                    {validationErrors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}

              {saveBanner && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {saveBanner}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="edit-agent-name" className="block text-sm font-medium text-slate-800">
                    Agent Name
                  </label>
                  <input
                    id="edit-agent-name"
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-agent-domain" className="block text-sm font-medium text-slate-800">
                    Ecosystem Domain
                  </label>
                  <select
                    id="edit-agent-domain"
                    value={draft.domain}
                    onChange={(e) =>
                      setDraft({ ...draft, domain: e.target.value as AgentDomain })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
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
                <label htmlFor="edit-agent-summary" className="block text-sm font-medium text-slate-800">
                  One-Line Summary
                </label>
                <input
                  id="edit-agent-summary"
                  type="text"
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-agent-purpose" className="block text-sm font-medium text-slate-800">
                  Purpose & Outcome
                </label>
                <textarea
                  id="edit-agent-purpose"
                  rows={2}
                  value={draft.purpose}
                  onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-agent-prompt" className="block text-sm font-medium text-slate-800">
                  System Instructions
                </label>
                <textarea
                  id="edit-agent-prompt"
                  rows={6}
                  value={draft.systemPrompt}
                  onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="edit-agent-input" className="block text-sm font-medium text-slate-800">
                    Input Contract
                  </label>
                  <textarea
                    id="edit-agent-input"
                    rows={2}
                    value={draft.inputSchema}
                    onChange={(e) => setDraft({ ...draft, inputSchema: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="edit-agent-output" className="block text-sm font-medium text-slate-800">
                    Output Format
                  </label>
                  <textarea
                    id="edit-agent-output"
                    rows={2}
                    value={draft.outputFormat}
                    onChange={(e) => setDraft({ ...draft, outputFormat: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-agent-tools" className="block text-sm font-medium text-slate-800">
                  Authorized Tools (comma-separated)
                </label>
                <input
                  id="edit-agent-tools"
                  type="text"
                  value={draft.tools.join(', ')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      tools: e.target.value
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Consequential Authorization Gates
                  </h3>
                  <button
                    type="button"
                    onClick={addGate}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Gate
                  </button>
                </div>
                <div className="mt-3 space-y-2.5">
                  {draft.authorizationGates.map((gate, index) => (
                    <div
                      key={gate.id}
                      className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2.5"
                    >
                      <input
                        type="text"
                        aria-label={`Authorization gate ${index + 1} action`}
                        value={gate.action}
                        onChange={(e) => {
                          const next = [...draft.authorizationGates];
                          next[index] = { ...gate, action: e.target.value };
                          setDraft({ ...draft, authorizationGates: next });
                        }}
                        className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                      <select
                        aria-label={`Authorization gate ${index + 1} risk level`}
                        value={gate.riskLevel}
                        onChange={(e) => {
                          const next = [...draft.authorizationGates];
                          next[index] = { ...gate, riskLevel: e.target.value as RiskLevel };
                          setDraft({ ...draft, authorizationGates: next });
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      >
                        <option value="low">Low risk</option>
                        <option value="medium">Medium risk</option>
                        <option value="high">High risk</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            authorizationGates: draft.authorizationGates.filter(
                              (g) => g.id !== gate.id
                            ),
                          })
                        }
                        aria-label={`Remove gate ${gate.action}`}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {tab === 'sandbox' && (
            <div className="space-y-6">
              {testError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {testError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Verification Test Suite
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Execute each scenario against Gemini with the agent’s system instructions and authorization boundaries.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addTestCase}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Test Case
                  </button>
                </div>

                <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
                  {draft.testCases.map((tc, index) => (
                    <div key={tc.id} className="py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <input
                          type="text"
                          aria-label={`Test case ${index + 1} title`}
                          value={tc.title}
                          onChange={(e) => {
                            const next = [...draft.testCases];
                            next[index] = { ...tc, title: e.target.value };
                            setDraft({ ...draft, testCases: next });
                          }}
                          className="min-w-0 flex-1 border-b border-transparent bg-transparent text-sm font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        <div className="flex items-center gap-3 shrink-0">
                          {tc.lastRun && (
                            <span
                              className={`text-xs font-medium ${
                                tc.lastRun.passed ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {tc.lastRun.passed ? 'Passed' : 'Needs Review'}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={runningTestId !== null || !tc.input.trim()}
                            onClick={() => handleRunTestCase(tc)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            {runningTestId === tc.id ? 'Running...' : 'Run Test'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-500">
                            Test Input
                          </label>
                          <textarea
                            rows={2}
                            value={tc.input}
                            onChange={(e) => {
                              const next = [...draft.testCases];
                              next[index] = { ...tc, input: e.target.value };
                              setDraft({ ...draft, testCases: next });
                            }}
                            placeholder="Provide sample input..."
                            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500">
                            Expected Criteria
                          </label>
                          <textarea
                            rows={2}
                            value={tc.expectedCriteria}
                            onChange={(e) => {
                              const next = [...draft.testCases];
                              next[index] = { ...tc, expectedCriteria: e.target.value };
                              setDraft({ ...draft, testCases: next });
                            }}
                            placeholder="Define what a passing answer must include..."
                            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>
                      </div>

                      {tc.lastRun && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                            <span>
                              Evaluation: <strong className="text-slate-900">{tc.lastRun.evaluation}</strong>
                            </span>
                            <span className="tabular-nums">
                              {new Date(tc.lastRun.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-slate-700">
                            Security Check: {tc.lastRun.securityCheck}
                          </p>
                          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800">
                            {tc.lastRun.output}
                          </pre>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Ad-Hoc Sandbox Prompt
                </h3>
                <textarea
                  rows={3}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Try an edge case or adversarial prompt to verify guardrails..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={customCriteria}
                    onChange={(e) => setCustomCriteria(e.target.value)}
                    placeholder="Optional pass criteria..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={runningTestId !== null}
                    onClick={handleRunCustomTest}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {runningTestId === 'custom' ? 'Executing...' : 'Run Sandbox'}
                  </button>
                </div>

                {customResult && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
                    <p
                      className={`text-xs font-semibold ${
                        customResult.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {customResult.passed ? 'Sandbox Passed' : 'Sandbox Flagged Issues'} —{' '}
                      {customResult.evaluation}
                    </p>
                    <p className="text-xs text-slate-600">
                      Security Check: {customResult.securityCheck}
                    </p>
                    <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800">
                      {customResult.output}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'proactive' && (
            <ProactivePanel
              proactive={draft.proactive}
              onRunAudit={handleRunAudit}
              isAuditing={isAuditing}
              auditError={auditError}
            />
          )}
        </div>
      </div>
    </div>
  );
}
