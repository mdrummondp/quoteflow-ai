import { type FunctionDeclaration, Type } from '@google/genai';
import { pool } from './db.js';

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

export interface ToolTraceEntry {
  ordem: number;
  ferramenta: string;
  argumentos: Record<string, unknown>;
  resultado: unknown;
  executado_em: string;
}

export interface SalvarOrcamentoInput {
  cliente_nome: string;
  destino_uf: string;
  mensagem_original?: string;
  itens: ItemOrcamento[];
  subtotal: number;
  desconto_aplicado: number;
  valor_frete: number;
  total_final: number;
  status?: string;
  raciocinio_agente?: ToolTraceEntry[];
}

export interface ExecutionContext {
  mensagemOriginal: string;
  trace: ToolTraceEntry[];
}

const REGIOES_UF: Record<string, { regiao: string; taxaPorKg: number }> = {
  SP: { regiao: 'Sudeste', taxaPorKg: 0.45 },
  RJ: { regiao: 'Sudeste', taxaPorKg: 0.45 },
  MG: { regiao: 'Sudeste', taxaPorKg: 0.45 },
  ES: { regiao: 'Sudeste', taxaPorKg: 0.45 },
  PR: { regiao: 'Sul', taxaPorKg: 0.75 },
  SC: { regiao: 'Sul', taxaPorKg: 0.75 },
  RS: { regiao: 'Sul', taxaPorKg: 0.75 },
  DF: { regiao: 'Centro-Oeste', taxaPorKg: 0.75 },
  GO: { regiao: 'Centro-Oeste', taxaPorKg: 0.75 },
  MT: { regiao: 'Centro-Oeste', taxaPorKg: 0.75 },
  MS: { regiao: 'Centro-Oeste', taxaPorKg: 0.75 },
  AC: { regiao: 'Norte', taxaPorKg: 1.1 },
  AP: { regiao: 'Norte', taxaPorKg: 1.1 },
  AM: { regiao: 'Norte', taxaPorKg: 1.1 },
  PA: { regiao: 'Norte', taxaPorKg: 1.1 },
  RO: { regiao: 'Norte', taxaPorKg: 1.1 },
  RR: { regiao: 'Norte', taxaPorKg: 1.1 },
  TO: { regiao: 'Norte', taxaPorKg: 1.1 },
  AL: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  BA: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  CE: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  MA: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  PB: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  PE: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  PI: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  RN: { regiao: 'Nordeste', taxaPorKg: 1.1 },
  SE: { regiao: 'Nordeste', taxaPorKg: 1.1 },
};

const ACCENT_FROM = 'áàâãäéèêëíìîïóòôõöúùûüç';
const ACCENT_TO = 'aaaaaeeeeiiiiooooouuuuc';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function singularizeToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('oes')) return `${token.slice(0, -3)}ao`;
  if (token.endsWith('aes')) return `${token.slice(0, -3)}ao`;
  if (token.endsWith('is')) return `${token.slice(0, -2)}l`;
  if (token.endsWith('s')) return token.slice(0, -1);
  return token;
}

export async function consultar_catalogo_estoque(
  termo_busca: string
): Promise<{ termo_busca: string; total_encontrados: number; produtos: ProdutoCatalogo[] }> {
  const cleanTerm = (termo_busca ?? '').trim();

  if (!cleanTerm || cleanTerm === '*') {
    const { rows } = await pool.query(
      `SELECT id, sku, nome, categoria, unidade, preco_unitario, peso_kg, estoque_atual
       FROM produtos
       ORDER BY id ASC`
    );
    const produtos = rows.map(mapProdutoRow);
    return { termo_busca: cleanTerm, total_encontrados: produtos.length, produtos };
  }

  // First try direct ILIKE across nome, sku, categoria
  const likePattern = `%${cleanTerm}%`;
  let { rows } = await pool.query(
    `SELECT id, sku, nome, categoria, unidade, preco_unitario, peso_kg, estoque_atual
     FROM produtos
     WHERE nome ILIKE $1 OR sku ILIKE $1 OR categoria ILIKE $1
     ORDER BY id ASC`,
    [likePattern]
  );

  // Fallback: accent-insensitive & plural-tolerant multi-token matching
  if (rows.length === 0) {
    const tokens = normalizeText(cleanTerm)
      .split(/\s+/)
      .filter((t) => t.length > 0);

    if (tokens.length > 0) {
      const searchableExpr = `translate(lower(nome || ' ' || sku || ' ' || categoria), '${ACCENT_FROM}', '${ACCENT_TO}')`;
      const params: string[] = [];
      const conditions = tokens.map((token) => {
        const stem = singularizeToken(token);
        if (stem !== token) {
          params.push(`%${token}%`, `%${stem}%`);
          const p1 = `$${params.length - 1}`;
          const p2 = `$${params.length}`;
          return `(${searchableExpr} LIKE ${p1} OR ${searchableExpr} LIKE ${p2})`;
        }
        params.push(`%${token}%`);
        return `${searchableExpr} LIKE $${params.length}`;
      });

      const res = await pool.query(
        `SELECT id, sku, nome, categoria, unidade, preco_unitario, peso_kg, estoque_atual
         FROM produtos
         WHERE ${conditions.join(' AND ')}
         ORDER BY id ASC`,
        params
      );
      rows = res.rows;
    }
  }

  const produtos = rows.map(mapProdutoRow);
  return {
    termo_busca: cleanTerm,
    total_encontrados: produtos.length,
    produtos,
  };
}

function mapProdutoRow(row: Record<string, unknown>): ProdutoCatalogo {
  return {
    id: Number(row.id),
    sku: String(row.sku),
    nome: String(row.nome),
    categoria: String(row.categoria),
    unidade: String(row.unidade),
    preco_unitario: Number(row.preco_unitario),
    peso_kg: Number(row.peso_kg),
    estoque_atual: Number(row.estoque_atual),
  };
}

export function calcular_frete_e_desconto(
  peso_total_kg: number,
  subtotal: number,
  destino_uf: string
): FreteDescontoResult {
  const uf = (destino_uf ?? '').trim().toUpperCase();
  const regionInfo = REGIOES_UF[uf];

  if (!regionInfo) {
    throw new Error(`UF de destino inválida ou não suportada: "${destino_uf}".`);
  }

  const peso = Math.max(0, Number(peso_total_kg) || 0);
  const sub = Math.max(0, Number(subtotal) || 0);

  let descontoPercentual = 0;
  if (sub >= 15000) {
    descontoPercentual = 10;
  } else if (sub >= 5000) {
    descontoPercentual = 5;
  }

  const descontoAplicado = round2(sub * (descontoPercentual / 100));
  const freteBase = 80;
  const freteGratis = regionInfo.regiao === 'Sudeste' && sub > 20000;
  const valorFrete = freteGratis
    ? 0
    : round2(freteBase + peso * regionInfo.taxaPorKg);

  const totalFinal = round2(sub - descontoAplicado + valorFrete);

  return {
    destino_uf: uf,
    regiao: regionInfo.regiao,
    peso_total_kg: round2(peso),
    subtotal: round2(sub),
    desconto_percentual: descontoPercentual,
    desconto_aplicado: descontoAplicado,
    taxa_frete_por_kg: regionInfo.taxaPorKg,
    frete_base: freteBase,
    valor_frete: valorFrete,
    frete_gratis: freteGratis,
    total_final: totalFinal,
  };
}

export async function salvar_orcamento(
  input: SalvarOrcamentoInput
): Promise<{ orcamento_id: number; status: string; criado_em: string }> {
  const uf = (input.destino_uf ?? '').trim().toUpperCase().slice(0, 2);
  const status = input.status?.trim() || 'cotado';

  const { rows } = await pool.query(
    `INSERT INTO orcamentos (
       cliente_nome,
       destino_uf,
       mensagem_original,
       itens_json,
       subtotal,
       desconto_aplicado,
       valor_frete,
       total_final,
       raciocinio_agente,
       status
     )
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9::jsonb, $10)
     RETURNING id, status, criado_em`,
    [
      input.cliente_nome,
      uf,
      input.mensagem_original ?? '',
      JSON.stringify(input.itens ?? []),
      round2(Number(input.subtotal) || 0),
      round2(Number(input.desconto_aplicado) || 0),
      round2(Number(input.valor_frete) || 0),
      round2(Number(input.total_final) || 0),
      JSON.stringify(input.raciocinio_agente ?? []),
      status,
    ]
  );

  const inserted = rows[0] as { id: number; status: string; criado_em: Date };
  return {
    orcamento_id: Number(inserted.id),
    status: String(inserted.status),
    criado_em: new Date(inserted.criado_em).toISOString(),
  };
}

export const toolDeclarations: FunctionDeclaration[] = [
  {
    name: 'consultar_catalogo_estoque',
    description:
      'Consulta produtos disponíveis no catálogo e estoque real da distribuidora de ferro e aço por nome, SKU ou categoria. Retorna preço unitário, peso em kg e estoque atual.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        termo_busca: {
          type: Type.STRING,
          description:
            'Nome, parte do nome, SKU ou categoria do produto (ex: "vergalhão 10mm", "chapa galvanizada", "metalon", ou "*" para listar todos).',
        },
      },
      required: ['termo_busca'],
    },
  },
  {
    name: 'calcular_frete_e_desconto',
    description:
      'Calcula oficialmente o desconto comercial por faixa de subtotal, o frete por peso total (kg) e UF de destino, e o total final do pedido.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        peso_total_kg: {
          type: Type.NUMBER,
          description: 'Peso total somado de todos os itens cotados em quilogramas.',
        },
        subtotal: {
          type: Type.NUMBER,
          description: 'Soma dos subtotais dos itens antes de desconto e frete, em reais (R$).',
        },
        destino_uf: {
          type: Type.STRING,
          description: 'Sigla do estado brasileiro de destino com 2 letras (ex: "RJ", "SP", "MG").',
        },
      },
      required: ['peso_total_kg', 'subtotal', 'destino_uf'],
    },
  },
  {
    name: 'salvar_orcamento',
    description:
      'Salva o orçamento final no banco de dados PostgreSQL e retorna o ID do orçamento gerado. Deve ser chamada após consultar estoque e calcular frete/desconto.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        cliente_nome: {
          type: Type.STRING,
          description: 'Nome do cliente ou empresa solicitante.',
        },
        destino_uf: {
          type: Type.STRING,
          description: 'Sigla da UF de entrega (2 letras, ex: "RJ").',
        },
        itens: {
          type: Type.ARRAY,
          description: 'Lista estruturada dos itens incluídos no orçamento.',
          items: {
            type: Type.OBJECT,
            properties: {
              sku: { type: Type.STRING },
              nome: { type: Type.STRING },
              quantidade: { type: Type.NUMBER },
              unidade: { type: Type.STRING },
              preco_unitario: { type: Type.NUMBER },
              peso_unitario_kg: { type: Type.NUMBER },
              peso_total_kg: { type: Type.NUMBER },
              subtotal_item: { type: Type.NUMBER },
              estoque_disponivel: { type: Type.NUMBER },
              estoque_suficiente: { type: Type.BOOLEAN },
            },
            required: ['sku', 'nome', 'quantidade', 'preco_unitario', 'subtotal_item'],
          },
        },
        subtotal: {
          type: Type.NUMBER,
          description: 'Subtotal bruto dos itens em reais.',
        },
        desconto_aplicado: {
          type: Type.NUMBER,
          description: 'Valor do desconto comercial aplicado em reais.',
        },
        valor_frete: {
          type: Type.NUMBER,
          description: 'Valor do frete calculado em reais.',
        },
        total_final: {
          type: Type.NUMBER,
          description: 'Valor total final do orçamento (subtotal - desconto + frete) em reais.',
        },
        status: {
          type: Type.STRING,
          description:
            'Status do orçamento: "cotado" se todo o estoque for suficiente, ou "alerta_estoque" se algum item tiver estoque insuficiente.',
        },
      },
      required: [
        'cliente_nome',
        'destino_uf',
        'itens',
        'subtotal',
        'desconto_aplicado',
        'valor_frete',
        'total_final',
      ],
    },
  },
];

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  context: ExecutionContext
): Promise<unknown> {
  switch (name) {
    case 'consultar_catalogo_estoque': {
      const termo = String(args.termo_busca ?? '');
      return consultar_catalogo_estoque(termo);
    }
    case 'calcular_frete_e_desconto': {
      return calcular_frete_e_desconto(
        Number(args.peso_total_kg),
        Number(args.subtotal),
        String(args.destino_uf ?? '')
      );
    }
    case 'salvar_orcamento': {
      const input: SalvarOrcamentoInput = {
        cliente_nome: String(args.cliente_nome ?? ''),
        destino_uf: String(args.destino_uf ?? ''),
        mensagem_original: context.mensagemOriginal,
        itens: Array.isArray(args.itens) ? (args.itens as ItemOrcamento[]) : [],
        subtotal: Number(args.subtotal),
        desconto_aplicado: Number(args.desconto_aplicado),
        valor_frete: Number(args.valor_frete),
        total_final: Number(args.total_final),
        status: args.status ? String(args.status) : 'cotado',
        raciocinio_agente: [...context.trace],
      };

      // Include this tool invocation summary inside the persisted raciocinio_agente as well
      const nextOrdem = context.trace.length + 1;
      const traceWithSave: ToolTraceEntry[] = [
        ...context.trace,
        {
          ordem: nextOrdem,
          ferramenta: 'salvar_orcamento',
          argumentos: args,
          resultado: { status: input.status, pendente_id: true },
          executado_em: new Date().toISOString(),
        },
      ];
      input.raciocinio_agente = traceWithSave;

      const saved = await salvar_orcamento(input);

      // Update saved row so the persisted raciocinio_agente also records the generated orcamento_id
      traceWithSave[traceWithSave.length - 1]!.resultado = saved;
      await pool.query(
        `UPDATE orcamentos SET raciocinio_agente = $1::jsonb WHERE id = $2`,
        [JSON.stringify(traceWithSave), saved.orcamento_id]
      );

      return saved;
    }
    default:
      throw new Error(`Ferramenta desconhecida: ${name}`);
  }
}
