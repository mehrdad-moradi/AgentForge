import { useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { ALL_DOMAINS } from '../data/seedAgents';
import { requestAgentIdeas } from '../services/forgeApi';
import type { AgentDomain, AgentIdea, AgentSpec } from '../types/agent';
import { normalizeDomain } from '../utils/agentLogic';

interface IdeasViewProps {
  ideas: AgentIdea[];
  onIdeasChange: (ideas: AgentIdea[]) => void;
  existingAgents: AgentSpec[];
  onBuildIdea: (idea: AgentIdea) => void;
}

export function IdeasView({
  ideas,
  onIdeasChange,
  existingAgents,
  onBuildIdea,
}: IdeasViewProps) {
  const [selectedDomains, setSelectedDomains] = useState<AgentDomain[]>([
    'Software engineering',
    'Technical problem solving',
    'Knowledge management',
  ]);
  const [goals, setGoals] = useState(
    'Ship more reliable systems faster, maintain a clean personal knowledge base, and protect deep-work time.'
  );
  const [authorizedContext, setAuthorizedContext] = useState(
    'Local Git repositories (read-only), Markdown notes folder, manually pasted specs and calendar summaries.'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDomain = (domain: AgentDomain) => {
    setSelectedDomains((prev) =>
      prev.includes(domain)
        ? prev.filter((d) => d !== domain)
        : [...prev, domain]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setError(null);
    try {
      const response = await requestAgentIdeas({
        domains: selectedDomains,
        goals,
        authorizedContext,
        existingNames: existingAgents.map((a) => a.name),
      });

      const normalizedIdeas: AgentIdea[] = (response.ideas ?? []).map(
        (item, index) => ({
          ...item,
          id: item.id || `idea-gen-${Date.now()}-${index}`,
          domain: normalizeDomain(String(item.domain)),
        })
      );

      if (normalizedIdeas.length > 0) {
        onIdeasChange([...normalizedIdeas, ...ideas]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate tailored agent ideas.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const visibleIdeas =
    selectedDomains.length === 0
      ? ideas
      : ideas.filter(
          (idea) =>
            selectedDomains.includes(idea.domain) ||
            idea.id.startsWith('idea-gen-')
        );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Agent Ideas
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          High-leverage agent recommendations calibrated to Mehrdad’s goals, authorized context, and simpler non-agent alternatives.
        </p>
      </div>

      {/* Goal & Authorized Context Configurator */}
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-5"
      >
        <div>
          <span className="block text-sm font-semibold text-slate-900">
            Focus Ecosystem Domains
          </span>
          <p className="mt-0.5 text-xs text-slate-600">
            Select domains to filter recommendations or generate new ideas tailored to those areas.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ALL_DOMAINS.map((domain) => {
              const active = selectedDomains.includes(domain);
              return (
                <button
                  key={domain}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDomain(domain)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900'
                  }`}
                >
                  {domain}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="ideas-goals"
              className="block text-xs font-medium text-slate-700"
            >
              Current Goals & Bottlenecks
            </label>
            <textarea
              id="ideas-goals"
              rows={2}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="ideas-context"
              className="block text-xs font-medium text-slate-700"
            >
              Authorized Context & Data Boundaries
            </label>
            <textarea
              id="ideas-context"
              rows={2}
              value={authorizedContext}
              onChange={(e) => setAuthorizedContext(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            Showing {visibleIdeas.length} of {ideas.length} recommendations
          </p>
          <button
            type="submit"
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isGenerating ? 'Generating Recommendations...' : 'Generate Tailored Ideas'}
          </button>
        </div>
      </form>

      {/* Recommendations Grid */}
      {isGenerating && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-label="Loading new ideas">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 animate-pulse"
            >
              <div className="h-4 w-1/3 rounded bg-slate-200" />
              <div className="h-5 w-3/4 rounded bg-slate-200" />
              <div className="h-3.5 w-full rounded bg-slate-100" />
              <div className="h-3.5 w-5/6 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {visibleIdeas.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No curated ideas match the selected domains yet.
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Click Generate Tailored Ideas above or toggle additional domains to see more options.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleIdeas.map((idea) => (
            <article
              key={idea.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-5"
            >
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{idea.domain}</span>
                </p>
                <h2 className="text-base font-semibold text-slate-900">
                  {idea.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  {idea.problem}
                </p>

                <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-xs leading-relaxed">
                  <div>
                    <dt className="font-semibold text-slate-800">Expected Outcome</dt>
                    <dd className="mt-0.5 text-slate-600">{idea.valueOutcome}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-800">Authorized Context Scope</dt>
                    <dd className="mt-0.5 text-slate-600">{idea.authorizedScope}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-amber-800">Simpler Non-Agent Alternative</dt>
                    <dd className="mt-0.5 text-slate-600">{idea.simplerAlternative}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-center justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => onBuildIdea(idea)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Design This Agent
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
