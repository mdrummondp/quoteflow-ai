export interface ProdutoCatalogo {
  id: number;
  sku: string;
  nome: string;
  categoria: string;
  unidade: string;
  preco_unitario: number;
  peso_kg: number;
  estoque_atual: number;
}

export interface ToolTraceEntry {
  ordem: number;
  ferramenta: string;
  argumentos: Record<string, unknown>;
  resultado: unknown;
  executado_em: string;
}

export interface ItemOrcamento {
  sku: string;
  nome: string;
  quantidade: number;
  unidade?: string;
  preco_unitario: number;
  peso_unitario_kg?: number;
  peso_total_kg?: number;
  subtotal_item: number;
  estoque_disponivel?: number;
  estoque_suficiente?: boolean;
}

export interface FreteDescontoResult {
  destino_uf: string;
  regiao: string;
  peso_total_kg: number;
  subtotal: number;
  desconto_percentual: number;
  desconto_aplicado: number;
  taxa_frete_por_kg: number;
  frete_base: number;
  valor_frete: number;
  frete_gratis: boolean;
  total_final: number;
}

export interface CotacaoResponse {
  orcamento_id: number | null;
  resposta_comercial: string;
  trace_ferramentas: ToolTraceEntry[];
  modelo_utilizado: string;
}

export interface OrcamentoHistorico {
  id: number;
  cliente_nome: string;
  destino_uf: string;
  mensagem_original: string;
  itens_json: ItemOrcamento[];
  subtotal: number;
  desconto_aplicado: number;
  valor_frete: number;
  total_final: number;
  raciocinio_agente: ToolTraceEntry[];
  status: string;
  criado_em: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  database: string;
  timestamp: string;
}
