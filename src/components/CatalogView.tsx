import { useRef, useState } from 'react';
import { Copy, Download, Plus, Rocket, Search, Trash2, Upload } from 'lucide-react';
import { ALL_DOMAINS } from '../data/seedAgents';
import type { AgentDomain, AgentSpec, AgentStatus } from '../types/agent';
import {
  computeEcosystemCoverage,
  createCatalogExportJson,
  filterAndSortAgents,
  parseCatalogImportJson,
} from '../utils/agentLogic';

interface CatalogViewProps {
  agents: AgentSpec[];
  onInspect: (agent: AgentSpec) => void;
  onDeploy: (agentId: string) => void;
  onClone: (agent: AgentSpec) => void;
  onDelete: (agentId: string) => void;
  onCreateNew: () => void;
  onImportAgents: (incoming: AgentSpec[]) => void;
}

const STATUS_TABS: Array<AgentStatus | 'All'> = ['All', 'Deployed', 'Tested', 'Draft'];

export function CatalogView({
  agents,
  onInspect,
  onDeploy,
  onClone,
  onDelete,
  onCreateNew,
  onImportAgents,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<AgentDomain | 'All'>('All');
  const [status, setStatus] = useState<AgentStatus | 'All'>('All');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'status'>('updated');
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const coverage = computeEcosystemCoverage(agents);
  const visibleAgents = filterAndSortAgents(agents, {
    query,
    domain,
    status,
    sortBy,
  });

  const handleExport = () => {
    const json = createCatalogExportJson(agents);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `agentforge-catalog-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { agents: imported, error } = parseCatalogImportJson(text);
    if (error) {
      setImportFeedback({ type: 'error', message: error });
    } else {
      onImportAgents(imported);
      setImportFeedback({
        type: 'success',
        message: `Imported ${imported.length} agent ${imported.length === 1 ? 'blueprint' : 'blueprints'}.`,
      });
    }
    e.target.value = '';
  };

  const clearFilters = () => {
    setQuery('');
    setDomain('All');
    setStatus('All');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Agent Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Organize, test, audit, and govern Mehrdad’s personal ecosystem of AI agents.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Factual Ecosystem Summary Strip */}
      <dl
        data-testid="catalog-metrics"
        className="grid grid-cols-2 gap-4 border-y border-slate-200 py-4 sm:grid-cols-5"
      >
        <div>
          <dt className="text-xs font-medium text-slate-500">Total Agents</dt>
          <dd className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {coverage.totalAgents}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Deployed</dt>
          <dd className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {coverage.deployedCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Tested</dt>
          <dd className="mt-1 text-2xl font-semibold text-blue-700 tabular-nums">
            {coverage.testedCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Drafts</dt>
          <dd className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            {coverage.draftCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Domains Covered</dt>
          <dd className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {coverage.coveredDomains} / {coverage.totalDomains}
          </dd>
        </div>
      </dl>

      {importFeedback && (
        <div
          role={importFeedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-sm ${
            importFeedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {importFeedback.message}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Search agents
            </label>
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by agent name, purpose, or tool..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <label htmlFor="catalog-domain-filter" className="sr-only">
            Filter by domain
          </label>
          <select
            id="catalog-domain-filter"
            value={domain}
            onChange={(e) => setDomain(e.target.value as AgentDomain | 'All')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-700 focus:outline-none"
          >
            <option value="All">All Domains</option>
            {ALL_DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <label htmlFor="catalog-sort" className="sr-only">
            Sort catalog
          </label>
          <select
            id="catalog-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'status')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-700 focus:outline-none"
          >
            <option value="updated">Sort: Recently Updated</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="status">Sort: Lifecycle Stage</option>
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter by lifecycle status"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          {STATUS_TABS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(item)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                status === item
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Data Table */}
      {agents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Your Agent Catalog is empty
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Design your first agent in Architect Studio or start from an Agent Ideas recommendation.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create First Agent
          </button>
        </div>
      ) : visibleAgents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No agents match your current filter
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search term, domain, or lifecycle filter.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th scope="col" className="px-4 py-3">
                  Agent
                </th>
                <th scope="col" className="px-4 py-3">
                  Domain
                </th>
                <th scope="col" className="px-4 py-3">
                  Lifecycle
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Gates
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Tests
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Updated
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {visibleAgents.map((agent) => {
                const passingTests = agent.testCases.filter(
                  (tc) => tc.lastRun?.passed
                ).length;

                return (
                  <tr
                    key={agent.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3.5 max-w-sm">
                      <button
                        type="button"
                        onClick={() => onInspect(agent)}
                        className="text-left font-semibold text-slate-900 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        {agent.name}
                      </button>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                        {agent.summary}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {agent.domain}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          agent.status === 'Deployed'
                            ? 'text-emerald-700'
                            : agent.status === 'Tested'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {agent.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-slate-700 tabular-nums">
                      {agent.authorizationGates.length}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-slate-700 tabular-nums">
                      {passingTests}/{agent.testCases.length}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(agent.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onInspect(agent)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeploy(agent.id)}
                          aria-label={`Deploy ${agent.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                        >
                          <Rocket className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onClone(agent)}
                          aria-label={`Duplicate ${agent.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(agent.id)}
                          aria-label={`Delete ${agent.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
