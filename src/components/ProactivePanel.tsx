import { RefreshCw } from 'lucide-react';
import type { ProactiveIntelligence } from '../types/agent';

interface ProactivePanelProps {
  proactive: ProactiveIntelligence;
  onRunAudit?: () => void;
  isAuditing?: boolean;
  auditError?: string | null;
}

const SECTIONS: Array<{
  key: keyof ProactiveIntelligence;
  title: string;
  tone?: 'warning' | 'default';
}> = [
  { key: 'securityConcerns', title: 'Security & Authorization Concerns', tone: 'warning' },
  { key: 'missingRequirements', title: 'Missing Requirements' },
  { key: 'simplerAlternatives', title: 'Simpler Non-Agent Alternatives' },
  { key: 'suggestedCapabilities', title: 'Suggested Capabilities' },
  { key: 'potentialIntegrations', title: 'Potential Integrations' },
  { key: 'reusableComponents', title: 'Reusable Components' },
  { key: 'automationOpportunities', title: 'Automation Opportunities' },
  { key: 'improvementRecommendations', title: 'Improvement Recommendations' },
];

export function ProactivePanel({
  proactive,
  onRunAudit,
  isAuditing = false,
  auditError = null,
}: ProactivePanelProps) {
  const totalInsights = SECTIONS.reduce(
    (sum, s) => sum + (proactive[s.key]?.length ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Proactive Intelligence Audit
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Security boundaries, missing specs, simpler alternatives, and architectural leverage.
          </p>
        </div>
        {onRunAudit && (
          <button
            type="button"
            onClick={onRunAudit}
            disabled={isAuditing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${isAuditing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isAuditing ? 'Auditing...' : 'Run Fresh Audit'}
          </button>
        )}
      </div>

      {auditError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {auditError}
        </div>
      )}

      {totalInsights === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            No proactive audit notes recorded yet.
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Run an audit to surface security boundaries, missing requirements, and simpler alternatives.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
          {SECTIONS.map(({ key, title, tone }) => {
            const items = proactive[key] ?? [];
            return (
              <section key={key} className="border-t border-slate-200 pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h4
                    className={`text-sm font-semibold ${
                      tone === 'warning' ? 'text-amber-800' : 'text-slate-900'
                    }`}
                  >
                    {title}
                  </h4>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">None identified.</p>
                ) : (
                  <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-slate-700">
                    {items.map((item, idx) => (
                      <li key={idx} className="flex gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`mt-2 h-1 w-1 shrink-0 rounded-full ${
                            tone === 'warning' ? 'bg-amber-600' : 'bg-slate-400'
                          }`}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
