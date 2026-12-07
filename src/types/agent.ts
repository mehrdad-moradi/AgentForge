export type AgentDomain =
  | 'Professional productivity'
  | 'Software engineering'
  | 'Technical problem solving'
  | 'Knowledge management'
  | 'Research and learning'
  | 'Personal organization'
  | 'Career development'
  | 'Decision making'
  | 'Time management'
  | 'Everyday life';

export type AgentStatus = 'Draft' | 'Tested' | 'Deployed';

export type RiskLevel = 'low' | 'medium' | 'high';

export type DeploymentTarget =
  | 'node-cli'
  | 'express-webhook'
  | 'cron-worker'
  | 'mcp-server';

export interface AuthorizationGate {
  id: string;
  action: string;
  riskLevel: RiskLevel;
  requiresExplicitApproval: boolean;
}

export interface AgentTestCase {
  id: string;
  title: string;
  input: string;
  expectedCriteria: string;
  lastRun?: {
    passed: boolean;
    output: string;
    evaluation: string;
    securityCheck: string;
    timestamp: string;
  };
}

export interface ProactiveIntelligence {
  missingRequirements: string[];
  suggestedCapabilities: string[];
  simplerAlternatives: string[];
  potentialIntegrations: string[];
  securityConcerns: string[];
  reusableComponents: string[];
  automationOpportunities: string[];
  improvementRecommendations: string[];
}

export interface DeploymentRecord {
  target: DeploymentTarget;
  authorizedBy: string;
  authorizedAt: string;
  approvedGateIds: string[];
}

export interface AgentSpec {
  id: string;
  name: string;
  domain: AgentDomain;
  status: AgentStatus;
  summary: string;
  purpose: string;
  systemPrompt: string;
  inputSchema: string;
  outputFormat: string;
  tools: string[];
  authorizationGates: AuthorizationGate[];
  testCases: AgentTestCase[];
  proactive: ProactiveIntelligence;
  createdAt: string;
  updatedAt: string;
  deploymentRecord?: DeploymentRecord;
}

export interface AgentIdea {
  id: string;
  title: string;
  domain: AgentDomain;
  problem: string;
  valueOutcome: string;
  authorizedScope: string;
  simplerAlternative: string;
  starterPrompt: string;
}

export interface ArchitectMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: string;
}

export interface DeploymentBundle {
  target: DeploymentTarget;
  targetLabel: string;
  runbookSteps: string[];
  envVars: string[];
  securityNotes: string[];
  codeSnippet: string;
}

export type ActiveView = 'studio' | 'catalog' | 'ideas' | 'deploy';
