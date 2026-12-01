import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { runQuoteAgent } from './agent.js';
import { ensureDatabaseSchema, pool } from './db.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.set('trust proxy', 1);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : null;

const corsOrigin =
  !allowedOrigins || allowedOrigins.length === 0 || allowedOrigins.includes('*')
    ? true
    : allowedOrigins;

app.use(
  cors({
    origin: corsOrigin,
  })
);
app.use(express.json());

// Simple in-memory rate limiter per IP for /api/cotar
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const requestLogByIp = new Map<string, number[]>();

function quoteRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  const recentTimestamps = (requestLogByIp.get(clientIp) ?? []).filter(
    (ts) => ts > windowStart
  );

  if (recentTimestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldestInWindow = recentTimestamps[0] ?? now;
    const retryAfterSeconds = Math.ceil((oldestInWindow + RATE_LIMIT_WINDOW_MS - now) / 1000);
    res.setHeader('Retry-After', String(Math.max(1, retryAfterSeconds)));
    res.status(429).json({
      error: 'Limite de requisições excedido. Tente novamente em instantes.',
      retry_after_seconds: Math.max(1, retryAfterSeconds),
    });
    return;
  }

  recentTimestamps.push(now);
  requestLogByIp.set(clientIp, recentTimestamps);
  next();
}

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      service: 'quoteflow-ai-backend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Healthcheck database error:', err);
    res.status(500).json({
      status: 'error',
      service: 'quoteflow-ai-backend',
      database: 'disconnected',
      error: err instanceof Error ? err.message : 'Database connection error',
    });
  }
});

app.get('/api/produtos', async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, sku, nome, categoria, unidade, preco_unitario, peso_kg, estoque_atual
       FROM produtos
       ORDER BY id ASC`
    );

    const produtos = rows.map((row) => ({
      id: Number(row.id),
      sku: String(row.sku),
      nome: String(row.nome),
      categoria: String(row.categoria),
      unidade: String(row.unidade),
      preco_unitario: Number(row.preco_unitario),
      peso_kg: Number(row.peso_kg),
      estoque_atual: Number(row.estoque_atual),
    }));

    res.json({ produtos });
  } catch (err) {
    console.error('Erro ao listar produtos:', err);
    res.status(500).json({
      error: 'Falha ao consultar catálogo de produtos.',
    });
  }
});

app.get('/api/orcamentos', async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, cliente_nome, destino_uf, mensagem_original, itens_json,
              subtotal, desconto_aplicado, valor_frete, total_final,
              raciocinio_agente, status, criado_em
       FROM orcamentos
       ORDER BY criado_em DESC, id DESC
       LIMIT 20`
    );

    const orcamentos = rows.map((row) => ({
      id: Number(row.id),
      cliente_nome: String(row.cliente_nome),
      destino_uf: String(row.destino_uf),
      mensagem_original: String(row.mensagem_original),
      itens_json: row.itens_json,
      subtotal: Number(row.subtotal),
      desconto_aplicado: Number(row.desconto_aplicado),
      valor_frete: Number(row.valor_frete),
      total_final: Number(row.total_final),
      raciocinio_agente: row.raciocinio_agente,
      status: String(row.status),
      criado_em: row.criado_em,
    }));

    res.json({ orcamentos });
  } catch (err) {
    console.error('Erro ao listar orçamentos:', err);
    res.status(500).json({
      error: 'Falha ao consultar histórico de orçamentos.',
    });
  }
});

app.post('/api/cotar', quoteRateLimiter, async (req: Request, res: Response) => {
  const { cliente_nome, destino_uf, mensagem } = (req.body ?? {}) as {
    cliente_nome?: unknown;
    destino_uf?: unknown;
    mensagem?: unknown;
  };

  if (
    typeof cliente_nome !== 'string' ||
    !cliente_nome.trim() ||
    typeof destino_uf !== 'string' ||
    !/^[a-zA-Z]{2}$/.test(destino_uf.trim()) ||
    typeof mensagem !== 'string' ||
    !mensagem.trim()
  ) {
    res.status(400).json({
      error:
        'Campos obrigatórios inválidos. Envie { cliente_nome, destino_uf (2 letras), mensagem }.',
    });
    return;
  }

  try {
    const result = await runQuoteAgent({
      cliente_nome: cliente_nome.trim(),
      destino_uf: destino_uf.trim().toUpperCase(),
      mensagem: mensagem.trim(),
    });

    res.json(result);
  } catch (err) {
    console.error('Erro ao processar cotação:', err);
    const upstreamStatus =
      err && typeof err === 'object' && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;

    if (upstreamStatus === 503 || upstreamStatus === 504) {
      res.status(503).json({
        error:
          'A API do Gemini está temporariamente sobrecarregada ou lenta (503/504). Aguarde alguns segundos e tente novamente.',
        details: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    if (upstreamStatus === 429) {
      res.status(429).json({
        error:
          'Limite de requisições da API do Gemini atingido (429). Aguarde um instante antes de tentar novamente.',
        details: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    res.status(500).json({
      error: 'Falha ao processar cotação com o agente de IA.',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

async function startServer(): Promise<void> {
  await ensureDatabaseSchema();
  app.listen(PORT, () => {
    console.log(`QuoteFlow AI Backend rodando em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao inicializar servidor e schema do banco:', err);
  process.exit(1);
});
