import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_AGENTS } from '../data/seedAgents';
import {
  computeEcosystemCoverage,
  createCatalogExportJson,
  createEmptyBlueprint,
  evaluateDeploymentReadiness,
  filterAndSortAgents,
  generateBaselineDeploymentBundle,
  normalizeDomain,
  parseCatalogImportJson,
  validateAgentBlueprint,
} from './agentLogic';

test('filterAndSortAgents filters by domain, status, and search query', () => {
  const byDomain = filterAndSortAgents(SEED_AGENTS, {
    query: '',
    domain: 'Software engineering',
    status: 'All',
    sortBy: 'updated',
  });
  assert.equal(byDomain.length, 1);
  assert.equal(byDomain[0].id, 'agent-pr-architect');

  const byStatus = filterAndSortAgents(SEED_AGENTS, {
    query: '',
    domain: 'All',
    status: 'Draft',
    sortBy: 'name',
  });
  assert.equal(byStatus.length, 2);
  assert.equal(byStatus[0].name, 'Decision Matrix & Trade-off Analyst');

  const byQuery = filterAndSortAgents(SEED_AGENTS, {
    query: 'deep-work',
    domain: 'All',
    status: 'All',
    sortBy: 'updated',
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, 'agent-focus-planner');
});

test('validateAgentBlueprint rejects empty drafts and accepts complete specs', () => {
  const empty = createEmptyBlueprint();
  const emptyResult = validateAgentBlueprint(empty);
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.length >= 3);

  const validResult = validateAgentBlueprint(SEED_AGENTS[0]);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.errors.length, 0);
});

test('evaluateDeploymentReadiness blocks until all explicit approval gates are checked', () => {
  const prAgent = SEED_AGENTS[0];
  const noneApproved = evaluateDeploymentReadiness(prAgent, []);
  assert.equal(noneApproved.ready, false);
  assert.equal(noneApproved.requiredCount, 2);
  assert.equal(noneApproved.approvedCount, 0);
  assert.equal(noneApproved.missingGateIds.length, 2);

  const partial = evaluateDeploymentReadiness(prAgent, ['gate-pr-comment']);
  assert.equal(partial.ready, false);
  assert.equal(partial.approvedCount, 1);

  const allApproved = evaluateDeploymentReadiness(prAgent, [
    'gate-pr-comment',
    'gate-pr-secret-scan',
  ]);
  assert.equal(allApproved.ready, true);
  assert.equal(allApproved.approvedCount, 2);
  assert.equal(allApproved.hasPassingTest, true);
});

test('computeEcosystemCoverage reports accurate domain and lifecycle counts', () => {
  const coverage = computeEcosystemCoverage(SEED_AGENTS);
  assert.equal(coverage.totalAgents, 5);
  assert.equal(coverage.deployedCount, 1);
  assert.equal(coverage.testedCount, 2);
  assert.equal(coverage.draftCount, 2);
  assert.equal(coverage.coveredDomains, 5);
  assert.equal(coverage.totalDomains, 10);
});

test('generateBaselineDeploymentBundle produces runtime-specific secure code without hardcoded keys', () => {
  const bundle = generateBaselineDeploymentBundle(SEED_AGENTS[0], 'express-webhook');
  assert.equal(bundle.target, 'express-webhook');
  assert.ok(bundle.codeSnippet.includes('process.env.GEMINI_API_KEY'));
  assert.ok(bundle.codeSnippet.includes('requiresApproval: true'));
  assert.ok(bundle.runbookSteps.length >= 3);
});

test('catalog export and import round-trip preserves agents and rejects malformed JSON', () => {
  const raw = createCatalogExportJson(SEED_AGENTS);
  const parsed = parseCatalogImportJson(raw);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.agents.length, SEED_AGENTS.length);

  const bad = parseCatalogImportJson('{not valid json');
  assert.ok(bad.error);
  assert.equal(bad.agents.length, 0);
});

test('normalizeDomain maps partial and unknown inputs cleanly', () => {
  assert.equal(normalizeDomain('decision making'), 'Decision making');
  assert.equal(normalizeDomain('Research'), 'Research and learning');
  assert.equal(normalizeDomain('unlisted'), 'Software engineering');
});
