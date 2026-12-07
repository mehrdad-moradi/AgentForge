import { useEffect, useState } from 'react';
import {
  FolderKanban,
  Hammer,
  Lightbulb,
  Menu,
  Plus,
  Rocket,
  X,
} from 'lucide-react';
import { AgentDetailModal } from './components/AgentDetailModal';
import { ArchitectStudioView } from './components/ArchitectStudioView';
import { CatalogView } from './components/CatalogView';
import { DeployView } from './components/DeployView';
import { IdeasView } from './components/IdeasView';
import {
  INITIAL_AGENTFORGE_GREETING,
  SEED_AGENTS,
  SEED_IDEAS,
} from './data/seedAgents';
import type {
  ActiveView,
  AgentIdea,
  AgentSpec,
  ArchitectMessage,
  DeploymentTarget,
} from './types/agent';
import { createEmptyBlueprint } from './utils/agentLogic';

const STORAGE_KEY = 'agentforge_catalog_v1';

function loadInitialAgents(): AgentSpec[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_AGENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_AGENTS;
  } catch {
    return SEED_AGENTS;
  }
}

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: typeof Hammer;
}> = [
  { id: 'studio', label: 'Architect Studio', icon: Hammer },
  { id: 'catalog', label: 'Agent Catalog', icon: FolderKanban },
  { id: 'ideas', label: 'Agent Ideas', icon: Lightbulb },
  { id: 'deploy', label: 'Deploy Agent', icon: Rocket },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('studio');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [agents, setAgents] = useState<AgentSpec[]>(loadInitialAgents);
  const [ideas, setIdeas] = useState<AgentIdea[]>(SEED_IDEAS);

  const [messages, setMessages] = useState<ArchitectMessage[]>([
    {
      id: 'msg-welcome',
      role: 'assistant',
      content: INITIAL_AGENTFORGE_GREETING,
      timestamp: new Date().toISOString(),
    },
  ]);

  const [draftBlueprint, setDraftBlueprint] = useState<AgentSpec | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [inspectedAgentId, setInspectedAgentId] = useState<string | null>(null);
  const [deployAgentId, setDeployAgentId] = useState<string | null>(
    SEED_AGENTS[0]?.id ?? null
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [agents]);

  const upsertAgent = (updated: AgentSpec) => {
    setAgents((prev) => {
      const exists = prev.some((a) => a.id === updated.id);
      if (exists) {
        return prev.map((a) => (a.id === updated.id ? updated : a));
      }
      return [updated, ...prev];
    });
  };

  const handleCloneAgent = (agent: AgentSpec) => {
    const now = new Date().toISOString();
    const copy: AgentSpec = {
      ...agent,
      id: `agent-${Date.now()}`,
      name: `${agent.name} (Copy)`,
      status: 'Draft',
      deploymentRecord: undefined,
      createdAt: now,
      updatedAt: now,
    };
    setAgents((prev) => [copy, ...prev]);
  };

  const handleDeleteAgent = (agentId: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== agentId));
    if (inspectedAgentId === agentId) setInspectedAgentId(null);
    if (deployAgentId === agentId) setDeployAgentId(null);
  };

  const handleImportAgents = (incoming: AgentSpec[]) => {
    setAgents((prev) => {
      const existingIds = new Set(prev.map((a) => a.id));
      const merged = [...prev];
      for (const item of incoming) {
        if (existingIds.has(item.id)) {
          const idx = merged.findIndex((a) => a.id === item.id);
          if (idx >= 0) merged[idx] = item;
        } else {
          merged.unshift(item);
        }
      }
      return merged;
    });
  };

  const handleStartNewAgent = () => {
    setDraftBlueprint(createEmptyBlueprint('Software engineering'));
    setActiveView('studio');
    setMobileNavOpen(false);
  };

  const handleBuildIdea = (idea: AgentIdea) => {
    setPendingPrompt(idea.starterPrompt);
    setDraftBlueprint(null);
    setActiveView('studio');
    setMobileNavOpen(false);
  };

  const handleStartDeploy = (agentId: string) => {
    setInspectedAgentId(null);
    setDeployAgentId(agentId);
    setActiveView('deploy');
    setMobileNavOpen(false);
  };

  const handleAuthorizeDeploy = (
    agentId: string,
    target: DeploymentTarget,
    approvedGateIds: string[]
  ) => {
    const now = new Date().toISOString();
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? {
              ...a,
              status: 'Deployed',
              updatedAt: now,
              deploymentRecord: {
                target,
                authorizedBy: 'Mehrdad',
                authorizedAt: now,
                approvedGateIds,
              },
            }
          : a
      )
    );
  };

  const inspectedAgent =
    agents.find((a) => a.id === inspectedAgentId) ?? null;

  const activeNavLabel =
    NAV_ITEMS.find((item) => item.id === activeView)?.label ?? 'Architect Studio';

  return (
    <div className="flex min-h-screen bg-white text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-slate-50/70 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-blue-700 shrink-0"
          >
            <rect x="3" y="3" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="2" />
            <rect x="13" y="3" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="2" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="2" />
            <path d="M13 17H21M17 13V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="font-[family-name:var(--font-display)] text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AgentForge
          </span>
        </div>

        <nav aria-label="Primary workspace navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-blue-700 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {id === 'catalog' && (
                  <span className="text-xs text-slate-500 tabular-nums">
                    {agents.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-6 py-4 text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-800">Mehrdad’s Ecosystem</p>
          <p className="tabular-nums">
            {agents.filter((a) => a.status === 'Deployed').length} deployed ·{' '}
            {agents.length} total
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="flex w-64 flex-col border-r border-slate-200 bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-[family-name:var(--font-display)] text-base font-bold text-slate-900">
                AgentForge
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveView(id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    {id === 'catalog' && (
                      <span className="text-xs text-slate-500 tabular-nums">
                        {agents.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-900/30"
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-500 whitespace-nowrap sm:inline">AgentForge</span>
              <span aria-hidden="true" className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-semibold text-slate-900">
                {activeNavLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">
              Mehrdad
            </span>
            <button
              type="button"
              onClick={handleStartNewAgent}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Agent
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {activeView === 'studio' && (
            <ArchitectStudioView
              messages={messages}
              onMessagesChange={setMessages}
              draftBlueprint={draftBlueprint}
              onDraftChange={setDraftBlueprint}
              pendingPrompt={pendingPrompt}
              onConsumePendingPrompt={() => setPendingPrompt(null)}
              existingAgents={agents}
              onSaveToCatalog={upsertAgent}
              onOpenInspector={(agent) => {
                upsertAgent(agent);
                setInspectedAgentId(agent.id);
              }}
              onNavigate={setActiveView}
              onStartDeploy={handleStartDeploy}
            />
          )}

          {activeView === 'catalog' && (
            <CatalogView
              agents={agents}
              onInspect={(agent) => setInspectedAgentId(agent.id)}
              onDeploy={handleStartDeploy}
              onClone={handleCloneAgent}
              onDelete={handleDeleteAgent}
              onCreateNew={handleStartNewAgent}
              onImportAgents={handleImportAgents}
            />
          )}

          {activeView === 'ideas' && (
            <IdeasView
              ideas={ideas}
              onIdeasChange={setIdeas}
              existingAgents={agents}
              onBuildIdea={handleBuildIdea}
            />
          )}

          {activeView === 'deploy' && (
            <DeployView
              agents={agents}
              selectedAgentId={deployAgentId}
              onSelectAgent={setDeployAgentId}
              onAuthorizeDeploy={handleAuthorizeDeploy}
            />
          )}
        </main>
      </div>

      {inspectedAgent && (
        <AgentDetailModal
          key={inspectedAgent.id}
          agent={inspectedAgent}
          onClose={() => setInspectedAgentId(null)}
          onSave={upsertAgent}
          onDeploy={handleStartDeploy}
        />
      )}
    </div>
  );
}
