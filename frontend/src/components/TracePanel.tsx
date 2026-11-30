import { useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  Search,
  Terminal,
} from 'lucide-react';
import { formatBRL, formatDateTime, formatKg } from '../api';
import type {
  FreteDescontoResult,
  ItemOrcamento,
  ToolTraceEntry,
} from '../types';

interface TracePanelProps {
  trace: ToolTraceEntry[];
  modeloUtilizado?: string;
  orcamentoId?: number | null;
  loading?: boolean;
}

const TOOL_META: Record<
  string,
  { label: string; badgeClass: string; Icon: typeof Search }
> = {
  consultar_catalogo_estoque: {
    label: 'Catálogo & Estoque',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Icon: Search,
  },
  calcular_frete_e_desconto: {
    label: 'Frete & Desconto',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Icon: Calculator,
  },
  salvar_orcamento: {
    label: 'Persistência DB',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Icon: Database,
  },
};

function extractSummary(trace: ToolTraceEntry[]): {
  frete: FreteDescontoResult | null;
  itens: ItemOrcamento[];
  status: string | null;
} {
  let frete: FreteDescontoResult | null = null;
  let itens: ItemOrcamento[] = [];
  let status: string | null = null;

  for (const entry of trace) {
    if (
      entry.ferramenta === 'calcular_frete_e_desconto' &&
      entry.resultado &&
      typeof entry.resultado === 'object' &&
      !('error' in entry.resultado)
    ) {
      frete = entry.resultado as FreteDescontoResult;
    }
    if (entry.ferramenta === 'salvar_orcamento') {
      const args = entry.argumentos as { itens?: ItemOrcamento[]; status?: string };
      if (Array.isArray(args.itens)) {
        itens = args.itens;
      }
      if (typeof args.status === 'string') {
        status = args.status;
      }
    }
  }

  return { frete, itens, status };
}

export function TracePanel({
  trace,
  modeloUtilizado,
  orcamentoId,
  loading,
}: TracePanelProps) {
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({});
  const { frete, itens, status } = extractSummary(trace);

  const toggleStep = (ordem: number) => {
    setExpandedSteps((prev) => ({ ...prev, [ordem]: !prev[ordem] }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Painel Técnico — Raciocínio do Agente
              </h2>
              <p className="text-xs text-slate-400">
                Auditoria cronológica de Function Calling e regras de negócio
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {modeloUtilizado && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-xs text-slate-300">
                <Cpu className="h-3.5 w-3.5 text-amber-400" />
                {modeloUtilizado}
              </span>
            )}
            {orcamentoId != null && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
                ID #{orcamentoId}
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-200">
                Executando loop agêntico no Gemini...
              </p>
              <p className="text-xs text-slate-400">
                Consultando PostgreSQL, calculando frete/desconto e salvando orçamento
              </p>
            </div>
          </div>
        ) : trace.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/60 px-4 py-10 text-center">
            <p className="text-sm text-slate-400">
              Envie uma solicitação de cotação ao lado para inspecionar cada ferramenta acionada pelo agente em tempo real.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {frete && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    Peso Total
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-100">
                    {formatKg(frete.peso_total_kg)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    Desconto ({frete.desconto_percentual}%)
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-400">
                    - {formatBRL(frete.desconto_aplicado)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    Frete ({frete.destino_uf})
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-sky-300">
                    {frete.frete_gratis ? 'GRÁTIS' : formatBRL(frete.valor_frete)}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                  <span className="text-[11px] uppercase tracking-wider text-amber-300/90">
                    Total Final
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-amber-300">
                    {formatBRL(frete.total_final)}
                  </p>
                </div>
              </div>
            )}

            {itens.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">
                    Itens estruturados ({itens.length})
                  </span>
                  {status && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        status === 'alerta_estoque'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {status === 'alerta_estoque' ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {status}
                    </span>
                  )}
                </div>
                <div className="divide-y divide-slate-800/80 text-xs">
                  {itens.map((item, idx) => (
                    <div
                      key={`${item.sku}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                          {item.sku}
                        </span>
                        <span className="font-medium text-slate-200">{item.nome}</span>
                        <span className="text-slate-400">× {item.quantidade}</span>
                        {item.estoque_suficiente === false && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                            Estoque: {item.estoque_disponivel ?? 0}
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-slate-200">
                        {formatBRL(item.subtotal_item)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {trace.map((step) => {
                const meta = TOOL_META[step.ferramenta] ?? {
                  label: 'Tool',
                  badgeClass: 'bg-slate-700/40 text-slate-300 border-slate-700',
                  Icon: Terminal,
                };
                const Icon = meta.Icon;
                const isOpen = expandedSteps[step.ordem] ?? step.ordem >= trace.length - 1;

                return (
                  <div
                    key={`${step.ordem}-${step.ferramenta}`}
                    className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950/75"
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(step.ordem)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-slate-900/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-800 font-mono text-[11px] font-semibold text-slate-300">
                          {step.ordem}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${meta.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {step.ferramenta}
                        </span>
                        <span className="hidden text-xs text-slate-500 sm:inline">
                          {meta.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                        <span className="hidden font-mono text-[11px] sm:inline">
                          {formatDateTime(step.executado_em).split(' ')[1]}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="grid gap-2 border-t border-slate-800/90 bg-slate-950 p-3 text-xs md:grid-cols-2">
                        <div>
                          <div className="mb-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                            Argumentos
                          </div>
                          <pre className="max-h-52 overflow-auto rounded border border-slate-800/80 bg-slate-900/70 p-2.5 font-mono text-[11px] leading-relaxed text-sky-200">
                            {JSON.stringify(step.argumentos, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                            Resultado
                          </div>
                          <pre className="max-h-52 overflow-auto rounded border border-slate-800/80 bg-slate-900/70 p-2.5 font-mono text-[11px] leading-relaxed text-emerald-200">
                            {JSON.stringify(step.resultado, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
