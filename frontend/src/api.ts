import type {
  CotacaoResponse,
  HealthResponse,
  OrcamentoHistorico,
  ProdutoCatalogo,
} from './types';

const API_BASE_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? ''
).replace(/\/+$/, '');

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${url}`, init);
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  if (!response.ok) {
    const message =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.details === 'string' && data.details) ||
      `Erro HTTP ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export async function fetchProdutos(): Promise<ProdutoCatalogo[]> {
  const data = await requestJson<{ produtos: ProdutoCatalogo[] }>('/api/produtos');
  return data.produtos;
}

export async function fetchOrcamentos(): Promise<OrcamentoHistorico[]> {
  const data = await requestJson<{ orcamentos: OrcamentoHistorico[] }>('/api/orcamentos');
  return data.orcamentos;
}

export function criarCotacao(payload: {
  cliente_nome: string;
  destino_uf: string;
  mensagem: string;
}): Promise<CotacaoResponse> {
  return requestJson<CotacaoResponse>('/api/cotar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatKg(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(value)} kg`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(iso));
}
