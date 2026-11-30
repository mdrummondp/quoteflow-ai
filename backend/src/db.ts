import 'dotenv/config';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is not defined.');
}

const isLocalDb =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1') ||
  connectionString.includes('@postgres');

export const pool = new Pool({
  connectionString,
  ...(isLocalDb ? {} : { ssl: { rejectUnauthorized: false } }),
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

export async function ensureDatabaseSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS produtos (
      id SERIAL PRIMARY KEY,
      sku VARCHAR(50) UNIQUE NOT NULL,
      nome VARCHAR(255) NOT NULL,
      categoria VARCHAR(100) NOT NULL,
      unidade VARCHAR(30) NOT NULL,
      preco_unitario NUMERIC(12, 2) NOT NULL,
      peso_kg NUMERIC(10, 3) NOT NULL,
      estoque_atual INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orcamentos (
      id SERIAL PRIMARY KEY,
      cliente_nome VARCHAR(255) NOT NULL,
      destino_uf CHAR(2) NOT NULL,
      mensagem_original TEXT NOT NULL,
      itens_json JSONB NOT NULL,
      subtotal NUMERIC(12, 2) NOT NULL,
      desconto_aplicado NUMERIC(12, 2) NOT NULL DEFAULT 0,
      valor_frete NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_final NUMERIC(12, 2) NOT NULL,
      raciocinio_agente JSONB,
      status VARCHAR(50) NOT NULL DEFAULT 'pendente',
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    INSERT INTO produtos (sku, nome, categoria, unidade, preco_unitario, peso_kg, estoque_atual)
    VALUES
      ('VER-CA50-10', 'Vergalhão CA-50 10mm', 'Aços Longos', 'barra 12m', 48.90, 7.404, 450),
      ('VER-CA50-125', 'Vergalhão CA-50 12.5mm', 'Aços Longos', 'barra 12m', 76.50, 11.556, 320),
      ('CHP-GALV-20', 'Chapa Galvanizada #20', 'Aços Planos', 'chapa 1200x2000mm', 189.00, 18.240, 140),
      ('TUB-MET-5030', 'Tubo Metalon 50x30mm', 'Tubos', 'barra 6m', 94.00, 10.800, 210),
      ('PER-W150-13', 'Perfil Estrutural W 150x13', 'Perfis Estruturais', 'barra 6m', 585.00, 78.000, 65),
      ('TEL-SOL-Q138', 'Tela Soldada Q138', 'Telas e Malhas', 'painel 2,45x6m', 245.00, 32.340, 180)
    ON CONFLICT (sku) DO NOTHING;
  `);
}
