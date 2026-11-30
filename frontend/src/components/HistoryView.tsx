import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { formatBRL, formatDateTime } from '../api';
import type { OrcamentoHistorico } from '../types';

interface HistoryViewProps {
  orcamentos: OrcamentoHistorico[];
  loading: boolean;
  onRefresh: () => void;
}

export function HistoryView({ orcamentos, loading, onRefresh }: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
        <div className="flex items-center gap-2.5">
          <Clock className="h-5 w-5 text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Histórico de Orçamentos ({orcamentos.length})
            </h2>
            <p className="text-xs text-slate-400">
              Últimos 20 orçamentos gravados no PostgreSQL com trilha auditável do agente
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {orcamentos.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-slate-400">
          Nenhum orçamento registrado ainda.
        </div>
      ) : (
        <div className="divide-y divide-slate-800">
          {orcamentos.map((orc) => {
            const isOpen = expandedId === orc.id;
            const isAlert = orc.status === 'alerta_estoque';

            return (
              <div key={orc.id} className="transition hover:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : orc.id)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                      #{orc.id}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-100">
                          {orc.cliente_nome}
                        </span>
                        <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                          {orc.destino_uf}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isAlert
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {isAlert ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {orc.status}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {orc.mensagem_original}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-5 text-right">
                    <div className="hidden whitespace-nowrap text-xs text-slate-400 md:block">
                      {formatDateTime(orc.criado_em)}
                    </div>
                    <div className="whitespace-nowrap">
                      <div className="font-mono text-sm font-bold tabular-nums text-amber-300">
                        {formatBRL(orc.total_final)}
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-slate-500">
                        Desc: {formatBRL(orc.desconto_aplicado)} • Frete:{' '}
                        {formatBRL(orc.valor_frete)}
                      </div>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-slate-800/80 bg-slate-950/70 px-6 py-4">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Mensagem Original
                      </span>
                      <p className="mt-1 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs text-slate-200">
                        {orc.mensagem_original}
                      </p>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Itens Cotados ({orc.itens_json?.length ?? 0})
                        </span>
                        <div className="mt-1.5 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900/70">
                          {(orc.itens_json ?? []).map((item, idx) => (
                            <div
                              key={`${item.sku}-${idx}`}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="mr-2 font-mono text-amber-300">
                                  {item.sku}
                                </span>
                                <span className="text-slate-200">{item.nome}</span>
                                <span className="ml-2 text-slate-400">
                                  × {item.quantidade}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-slate-200">
                                {formatBRL(item.subtotal_item)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Raciocínio do Agente ({orc.raciocinio_agente?.length ?? 0} passos)
                        </span>
                        <pre className="mt-1.5 max-h-64 overflow-auto rounded-lg border border-slate-800 bg-slate-900/70 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                          {JSON.stringify(orc.raciocinio_agente ?? [], null, 2)}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
