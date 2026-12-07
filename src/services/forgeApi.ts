import type {
  AgentDomain,
  AgentIdea,
  AgentSpec,
  ArchitectMessage,
  DeploymentTarget,
  ProactiveIntelligence,
} from '../types/agent';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error.trim()
        ? data.error
        : `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export interface ArchitectResponse {
  reply: string;
  hasBlueprint: boolean;
  blueprint?: Omit<AgentSpec, 'id' | 'status' | 'createdAt' | 'updatedAt'>;
}

export interface TestRunResponse {
  output: string;
  passed: boolean;
  evaluation: string;
  securityCheck: string;
}

export interface AuditResponse {
  proactive: ProactiveIntelligence;
}

export interface IdeasResponse {
  ideas: AgentIdea[];
}

export interface DeployKitResponse {
  runbookSteps: string[];
  envVars: string[];
  securityNotes: string[];
  codeSnippet: string;
}

export function requestArchitect(params: {
  message: string;
  history: ArchitectMessage[];
  existingAgents: Array<{ name: string; domain: string; status: string }>;
  currentBlueprint: AgentSpec | null;
}): Promise<ArchitectResponse> {
  return postJson<ArchitectResponse>('/api/forge/architect', params);
}

export function requestAgentTest(params: {
  agent: AgentSpec;
  testInput: string;
  expectedCriteria?: string;
}): Promise<TestRunResponse> {
  return postJson<TestRunResponse>('/api/forge/test', params);
}

export function requestProactiveAudit(agent: AgentSpec): Promise<AuditResponse> {
  return postJson<AuditResponse>('/api/forge/audit', { agent });
}

export function requestAgentIdeas(params: {
  domains: AgentDomain[];
  goals: string;
  authorizedContext: string;
  existingNames: string[];
}): Promise<IdeasResponse> {
  return postJson<IdeasResponse>('/api/forge/ideas', params);
}

export function requestDeployKit(params: {
  agent: AgentSpec;
  target: DeploymentTarget;
}): Promise<DeployKitResponse> {
  return postJson<DeployKitResponse>('/api/forge/deploy-kit', params);
}
