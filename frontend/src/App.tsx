import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Clock,
  Package,
  Sparkles,
} from 'lucide-react';
import { fetchHealth, fetchOrcamentos, fetchProdutos } from './api';
import { CatalogView } from './components/CatalogView';
import { HistoryView } from './components/HistoryView';
import { QuoteWorkspace } from './components/QuoteWorkspace';
import type {
  HealthResponse,
  OrcamentoHistorico,
  ProdutoCatalogo,
} from './types';

type TabKey = 'cotar' | 'catalogo' | 'historico';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('cotar');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<'connecting' | 'online' | 'offline'>(
    'connecting'
  );

  const [produtos, setProdutos] = useState<ProdutoCatalogo[]>([]);
  const [loadingProdutos, setLoadingProdutos] = useState(false);

  const [orcamentos, setOrcamentos] = useState<OrcamentoHistorico[]>([]);
  const [loadingOrcamentos, setLoadingOrcamentos] = useState(false);

  const loadProdutos = useCallback(async () => {
    setLoadingProdutos(true);
    try {
      const list = await fetchProdutos();
      setProdutos(list);
    } finally {
      setLoadingProdutos(false);
    }
  }, []);

  const loadOrcamentos = useCallback(async () => {
    setLoadingOrcamentos(true);
    try {
      const list = await fetchOrcamentos();
      setOrcamentos(list);
    } finally {
      setLoadingOrcamentos(false);
    }
  }, []);

  const loadHealthWithRetry = useCallback(async () => {
    setHealthStatus('connecting');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const data = await fetchHealth();
        setHealth(data);
        setHealthStatus('online');
        return true;
      } catch {
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 4000));
        }
      }
    }
    setHealthStatus('offline');
    return false;
  }, []);

  useEffect(() => {
    void (async () => {
      const ok = await loadHealthWithRetry();
      if (ok) {
        void loadProdutos();
        void loadOrcamentos();
      }
    })();
  }, [loadHealthWithRetry, loadProdutos, loadOrcamentos]);

  const handleQuoteCreated = useCallback(() => {
    void loadOrcamentos();
    void loadProdutos();
  }, [loadOrcamentos, loadProdutos]);

  const tabs: { key: TabKey; label: string; Icon: typeof Sparkles; badge?: number }[] = [
    { key: 'cotar', label: 'Nova Cotação', Icon: Sparkles },
    { key: 'catalogo', label: 'Catálogo & Estoque', Icon: Package, badge: produtos.length },
    { key: 'historico', label: 'Histórico', Icon: Clock, badge: orcamentos.length },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-100">
                  QuoteFlow AI
                </h1>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  B2B Ferro &amp; Aço
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Agente comercial autônomo com estoque real e auditoria de ferramentas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <nav className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-1">
              {tabs.map(({ key, label, Icon, badge }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                    {typeof badge === 'number' && badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                          active
                            ? 'bg-slate-950/20 text-slate-950'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                healthStatus === 'offline'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : healthStatus === 'online' && health?.database === 'connected'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Activity className={`h-3.5 w-3.5 ${healthStatus === 'connecting' ? 'animate-pulse' : ''}`} />
              <span>
                {healthStatus === 'offline'
                  ? 'API Offline'
                  : healthStatus === 'online' && health?.database === 'connected'
                    ? 'API + PostgreSQL OK'
                    : 'Acordando API...'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'cotar' && (
          <QuoteWorkspace onQuoteCreated={handleQuoteCreated} />
        )}
        {activeTab === 'catalogo' && (
          <CatalogView
            produtos={produtos}
            loading={loadingProdutos}
            onRefresh={() => void loadProdutos()}
          />
        )}
        {activeTab === 'historico' && (
          <HistoryView
            orcamentos={orcamentos}
            loading={loadingOrcamentos}
            onRefresh={() => void loadOrcamentos()}
          />
        )}
      </main>
    </div>
  );
}

export default App;
