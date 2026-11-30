import { type Content, type GenerateContentResponse, type Part, GoogleGenAI } from '@google/genai';
import {
  type ExecutionContext,
  type ToolTraceEntry,
  executeToolCall,
  toolDeclarations,
} from './tools.js';

export interface CotacaoAgentInput {
  cliente_nome: string;
  destino_uf: string;
  mensagem: string;
}

export interface CotacaoAgentOutput {
  orcamento_id: number | null;
  resposta_comercial: string;
  trace_ferramentas: ToolTraceEntry[];
  modelo_utilizado: string;
}

const PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
];
const MAX_TURNS = 10;
const REQUEST_TIMEOUT_MS = 10_000;
const modelCooldownUntil = new Map<string, number>();

const SYSTEM_INSTRUCTION = `Você é o Especialista Comercial B2B da QuoteFlow AI, uma distribuidora de ferro e aço.
Sua missão é interpretar pedidos informais em linguagem natural enviados por clientes B2B e gerar cotações comerciais precisas, transparentes e prontas para envio.

Regras obrigatórias de operação:
1. NUNCA invente preços, pesos, SKUs ou quantidades em estoque. Sempre consulte o catálogo e o estoque real usando a ferramenta "consultar_catalogo_estoque" antes de cotar qualquer item.
2. Se o cliente pedir vários produtos, você pode consultar cada termo separadamente ou usar "*" para listar todo o catálogo se achar mais seguro. Caso uma busca específica retorne 0 produtos, consulte com "*" antes de concluir que o item não existe no catálogo.
3. Confira o estoque atual de cada item:
   - Se a quantidade solicitada for maior que "estoque_atual", ALERTE explicitamente o cliente na resposta comercial informando a quantidade disponível no momento, e defina o status como "alerta_estoque" ao salvar.
   - Se algum produto solicitado não existir no catálogo, informe claramente ao cliente.
4. Calcule o peso total (soma de peso_kg * quantidade de cada item encontrado) e o subtotal bruto (soma de preco_unitario * quantidade) e chame obrigatoriamente a ferramenta "calcular_frete_e_desconto" passando peso_total_kg, subtotal e destino_uf.
5. Antes de escrever sua resposta final ao cliente, salve obrigatoriamente o orçamento no banco chamando a ferramenta "salvar_orcamento" com os itens estruturados e os valores exatos retornados por "calcular_frete_e_desconto".
6. Após salvar o orçamento, redija uma resposta comercial profissional em português brasileiro, pronta para ser enviada ao cliente, contendo:
   - Saudação personalizada com o nome do cliente e número do orçamento (#ID);
   - Detalhamento dos itens (SKU, nome, quantidade, unidade, preço unitário, peso e subtotal);
   - Eventuais alertas de estoque insuficiente (se aplicável);
   - Resumo financeiro (subtotal, desconto comercial aplicado com percentual, frete para a UF de destino e total final);
   - Condições breves e convite para fechamento do pedido.`;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not defined.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { timeout: REQUEST_TIMEOUT_MS },
  });
}

async function generateWithFallback(
  ai: GoogleGenAI,
  modelToTry: string,
  contents: Content[]
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const config = {
    systemInstruction: SYSTEM_INSTRUCTION,
    tools: [{ functionDeclarations: toolDeclarations }],
    temperature: 0.2,
  };

  const allCandidates =
    modelToTry === PRIMARY_MODEL
      ? [PRIMARY_MODEL, ...FALLBACK_MODELS]
      : [modelToTry, ...FALLBACK_MODELS.filter((m) => m !== modelToTry)];

  const now = Date.now();
  const activeCandidates = allCandidates.filter(
    (m) => (modelCooldownUntil.get(m) ?? 0) <= now
  );
  const candidates = activeCandidates.length > 0 ? activeCandidates : allCandidates;

  let lastError: unknown;

  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });
      return { response, modelUsed: model };
    } catch (err) {
      lastError = err;
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: number }).status)
          : undefined;

      if (status === 429) {
        modelCooldownUntil.set(model, Date.now() + 5 * 60_000);
      } else if (status === 503 || status === 504) {
        modelCooldownUntil.set(model, Date.now() + 2 * 60_000);
      }

      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Modelo ${model} falhou, tentando próximo fallback:`, msg);
    }
  }

  throw lastError;
}

export async function runQuoteAgent(input: CotacaoAgentInput): Promise<CotacaoAgentOutput> {
  const ai = getClient();
  const trace: ToolTraceEntry[] = [];
  const context: ExecutionContext = {
    mensagemOriginal: input.mensagem,
    trace,
  };

  const userPrompt = [
    `Cliente: ${input.cliente_nome}`,
    `UF de Destino: ${input.destino_uf.toUpperCase()}`,
    `Pedido do cliente: ${input.mensagem}`,
  ].join('\n');

  const contents: Content[] = [
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ];

  let activeModel = PRIMARY_MODEL;
  let orcamentoId: number | null = null;
  let finalText = '';

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const { response, modelUsed } = await generateWithFallback(ai, activeModel, contents);
    activeModel = modelUsed;

    const candidateContent = response.candidates?.[0]?.content;
    if (candidateContent) {
      contents.push(candidateContent);
    }

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      finalText = response.text?.trim() ?? '';
      break;
    }

    const responseParts: Part[] = [];

    for (const call of functionCalls) {
      const toolName = call.name ?? 'unknown_tool';
      const args = (call.args ?? {}) as Record<string, unknown>;
      const ordem = trace.length + 1;
      const executedAt = new Date().toISOString();

      let toolResponsePayload: Record<string, unknown>;

      try {
        const result = await executeToolCall(toolName, args, context);

        if (
          toolName === 'salvar_orcamento' &&
          result &&
          typeof result === 'object' &&
          'orcamento_id' in result
        ) {
          orcamentoId = Number((result as { orcamento_id: number }).orcamento_id);
        }

        trace.push({
          ordem,
          ferramenta: toolName,
          argumentos: args,
          resultado: result,
          executado_em: executedAt,
        });

        toolResponsePayload = { output: result };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const errorResult = { error: message };

        trace.push({
          ordem,
          ferramenta: toolName,
          argumentos: args,
          resultado: errorResult,
          executado_em: executedAt,
        });

        toolResponsePayload = errorResult;
      }

      responseParts.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: toolName,
          response: toolResponsePayload,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  if (!finalText) {
    throw new Error('O agente não gerou uma resposta comercial final dentro do limite de iterações.');
  }

  return {
    orcamento_id: orcamentoId,
    resposta_comercial: finalText,
    trace_ferramentas: trace,
    modelo_utilizado: activeModel,
  };
}
