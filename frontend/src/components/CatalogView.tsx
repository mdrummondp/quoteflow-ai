import { useMemo, useState } from 'react';
import { Package, Percent, RefreshCw, Search, Truck } from 'lucide-react';
import { formatBRL, formatKg } from '../api';
import type { ProdutoCatalogo } from '../types';

interface CatalogViewProps {
  produtos: ProdutoCatalogo[];
  loading: boolean;
  onRefresh: () => void;
}

export function CatalogView({ produtos, loading, onRefresh }: CatalogViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return produtos;
    return produtos.filter(
      (p) =>
        p.nome.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q)
    );
  }, [produtos, search]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Percent className="h-4 w-4 text-emerald-400" />
            Política de Desconto Comercial
          </div>
          <ul className="space-y-1 text-xs text-slate-300">
            <li>
              • Subtotal <span className="font-mono text-slate-100">&gt;= R$ 5.000,00</span>:{' '}
              <span className="font-semibold text-emerald-400">5% de desconto</span>
            </li>
            <li>
              • Subtotal <span className="font-mono text-slate-100">&gt;= R$ 15.000,00</span>:{' '}
              <span className="font-semibold text-emerald-400">10% de desconto</span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Truck className="h-4 w-4 text-sky-400" />
            Tabela de Frete por Região (Base R$ 80,00)
          </div>
          <ul className="space-y-1 text-xs text-slate-300">
            <li>
              • <span className="font-medium text-slate-100">Sudeste (SP/RJ/MG/ES)</span>: + R$ 0,45/kg{' '}
              <span className="text-amber-300">(grátis acima de R$ 20.000,00)</span>
            </li>
            <li>
              • <span className="font-medium text-slate-100">Sul e Centro-Oeste</span>: + R$ 0,75/kg •{' '}
              <span className="font-medium text-slate-100">Norte e Nordeste</span>: + R$ 1,10/kg
            </li>
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Catálogo de Ferro &amp; Aço ({filtered.length})
              </h2>
              <p className="text-xs text-slate-400">
                Preços, pesos e saldo em estoque consultados em tempo real pelo agente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar SKU, produto ou categoria..."
                className="w-64 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Unidade</th>
                <th className="px-4 py-3 text-right">Preço Unit.</th>
                <th className="px-4 py-3 text-right">Peso</th>
                <th className="px-4 py-3 text-right">Estoque Atual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((item) => (
                <tr key={item.id} className="transition hover:bg-slate-800/30">
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="inline-block whitespace-nowrap rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-amber-300">
                      {item.sku}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-100">{item.nome}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-300">
                    {item.categoria}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                    {item.unidade}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-slate-100">
                    {formatBRL(item.preco_unitario)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                    {formatKg(item.peso_kg)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${
                        item.estoque_atual < 100
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {item.estoque_atual} un
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-400">
                    Nenhum produto encontrado para &quot;{search}&quot;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
