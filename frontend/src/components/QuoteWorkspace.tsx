import { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Send,
  Sparkles,
} from 'lucide-react';
import { criarCotacao } from '../api';
import type { CotacaoResponse } from '../types';
import { TracePanel } from './TracePanel';

interface QuoteWorkspaceProps {
  onQuoteCreated: () => void;
}

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const PRESETS = [
  {
    label: 'Pedido Padrão (RJ)',
    cliente_nome: 'Construtora Horizonte',
    destino_uf: 'RJ',
    mensagem:
      'Olá, preciso de 40 barras de vergalhão 10mm, 15 chapas galvanizadas e 10 tubos metalon 50x30 para entregar em RJ. Cliente: Construtora Horizonte.',
  },
  {
    label: 'Alerta de Estoque (SP)',
    cliente_nome: 'Metalúrgica Alfa Ltda',
    destino_uf: 'SP',
    mensagem:
      'Bom dia! Conseguem cotar 120 barras de perfil estrutural W 150x13 e 20 tubos metalon 50x30 para entrega em São Paulo (SP)?',
  },
  {
    label: 'Frete Grátis Sudeste (MG)',
    cliente_nome: 'Engenharia Minas Gerais',
    destino_uf: 'MG',
    mensagem:
      'Solicito orçamento urgente de 80 painéis de tela soldada Q138 e 20 perfis estruturais W 150x13 para entrega em Belo Horizonte - MG.',
  },
];

export function QuoteWorkspace({ onQuoteCreated }: QuoteWorkspaceProps) {
  const [clienteNome, setClienteNome] = useState(PRESETS[0]!.cliente_nome);
  const [destinoUf, setDestinoUf] = useState(PRESETS[0]!.destino_uf);
  const [mensagem, setMensagem] = useState(PRESETS[0]!.mensagem);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CotacaoResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setClienteNome(preset.cliente_nome);
    setDestinoUf(preset.destino_uf);
    setMensagem(preset.mensagem);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    setCopied(false);

    try {
      const response = await criarCotacao({
        cliente_nome: clienteNome.trim(),
        destino_uf: destinoUf,
        mensagem: mensagem.trim(),
      });
      setResult(response);
      onQuoteCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar cotação.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.resposta_comercial) return;
    await navigator.clipboard.writeText(result.resposta_comercial);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left column: Form + Commercial Proposal */}
      <div className="flex flex-col gap-5 lg:col-span-5">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Novo Pedido de Cotação
                </h2>
                <p className="text-xs text-slate-400">
                  Interpretação em linguagem natural via Gemini
                </p>
              </div>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-200"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Cliente / Empresa
                </label>
                <input
                  type="text"
                  required
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex: Construtora Horizonte"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  UF Destino
                </label>
                <select
                  value={destinoUf}
                  onChange={(e) => setDestinoUf(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Mensagem do Pedido
              </label>
              <textarea
                required
                rows={4}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Descreva os materiais, quantidades e destino..."
                className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {loading ? 'Processando cotação...' : 'Gerar Cotação com IA'}
            </button>
          </div>
        </form>

        {/* Commercial Proposal Output */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Proposta Comercial para o Cliente
              </h3>
            </div>
            {result?.resposta_comercial && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              <div className="h-3 w-3/4 animate-pulse rounded bg-slate-800" />
              <div className="h-3 w-full animate-pulse rounded bg-slate-800" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-slate-800" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-slate-800" />
            </div>
          ) : result?.resposta_comercial ? (
            <div className="max-h-[460px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-800/80 bg-slate-950/70 p-4 text-sm leading-relaxed text-slate-200">
              {result.resposta_comercial}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-slate-400">
              O texto comercial formatado pronto para envio ao cliente aparecerá aqui.
            </p>
          )}
        </div>
      </div>

      {/* Right column: Technical Agent Reasoning Trace */}
      <div className="lg:col-span-7">
        <TracePanel
          trace={result?.trace_ferramentas ?? []}
          modeloUtilizado={result?.modelo_utilizado}
          orcamentoId={result?.orcamento_id}
          loading={loading}
        />
      </div>
    </div>
  );
}
