# ⚡ QuoteFlow AI — Agente Comercial B2B com IA Generativa

<div align="center">

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

**Agente de cotação autônomo que interpreta pedidos em linguagem natural, consulta estoque real, calcula frete e desconto, e gera propostas comerciais B2B — tudo com auditoria completa de cada decisão da IA.**

[🚀 Demo ao Vivo](https://quoteflow-ai.vercel.app) · [📖 API Docs](#api-endpoints) · [⚙️ Deploy Guide](#deploy)

</div>

---

## 🎯 O Problema que Resolve

Distribuidoras de materiais de construção e insumos B2B recebem centenas de pedidos por WhatsApp/e-mail escritos em linguagem informal: *"me manda preço de 40 vergalhões 10mm e umas chapas galvanizadas pra entregar em RJ"*. Transformar isso em uma proposta comercial precisa — verificando estoque, aplicando descontos por volume e calculando frete por região — consome tempo e é suscetível a erros.

**QuoteFlow AI** automatiza esse fluxo usando um agente Gemini com Function Calling, que:
1. Interpreta o pedido em linguagem natural
2. Consulta o catálogo e estoque real no PostgreSQL
3. Aplica regras comerciais (desconto e frete por região)
4. Alerta sobre estoque insuficiente automaticamente
5. Grava o orçamento com auditoria completa das decisões da IA
6. Retorna uma proposta formatada pronta para envio ao cliente

---

## ✨ Funcionalidades

| Feature | Descrição |
|---|---|
| 🤖 **Agente Autônomo** | Loop de Function Calling com `gemini-2.5-flash` + fallback para múltiplos modelos |
| 📦 **Catálogo Real** | Consulta PostgreSQL por nome, SKU ou categoria (busca inteligente com normalização de plural) |
| 💰 **Regras Comerciais** | Desconto 5% (≥ R$5k) e 10% (≥ R$15k); frete grátis Sudeste (≥ R$20k) |
| 🗺️ **Frete por Região** | Tabela por UF: Sudeste R$0,45/kg · Sul/CO R$0,75/kg · Norte/NE R$1,10/kg |
| ⚠️ **Alerta de Estoque** | IA alerta automaticamente quando quantidade pedida supera estoque disponível |
| 🔍 **Painel de Auditoria** | Trace cronológico de cada tool call com argumentos e resultados (observability para IA) |
| 📋 **Histórico** | Últimos 20 orçamentos com raciocínio completo do agente salvo em JSONB |
| 🛡️ **Rate Limiting** | 10 req/min por IP para proteger a cota da API |

---

## 🏗️ Arquitetura

```mermaid
graph TB
    subgraph Frontend["Frontend — Vercel"]
        UI["React + Vite + Tailwind CSS"]
        UI --> Form["Formulário de Cotação"]
        UI --> Catalog["Catálogo & Estoque"]
        UI --> History["Histórico de Orçamentos"]
        UI --> Trace["Painel Técnico (Auditoria)"]
    end

    subgraph Backend["Backend — Render"]
        API["Express API (TypeScript)"]
        Agent["Agente Gemini (agent.ts)"]
        Tools["Function Declarations (tools.ts)"]
        DB_Pool["Pool PostgreSQL (db.ts)"]
    end

    subgraph DB["Banco de Dados — Neon PostgreSQL"]
        Produtos["Tabela: produtos"]
        Orcamentos["Tabela: orcamentos (JSONB)"]
    end

    subgraph Gemini["Google AI"]
        Flash["gemini-2.5-flash (primary)"]
        Fallback["Fallback chain (3+ modelos)"]
    end

    Form -->|"POST /api/cotar"| API
    API --> Agent
    Agent <-->|"Function Calling Loop"| Gemini
    Agent -->|"consultar_catalogo_estoque"| Tools
    Agent -->|"calcular_frete_e_desconto"| Tools
    Agent -->|"salvar_orcamento"| Tools
    Tools <--> DB_Pool
    DB_Pool <--> DB
    Catalog -->|"GET /api/produtos"| API
    History -->|"GET /api/orcamentos"| API
```

---

## 🛠️ Stack Técnica

**Backend**
- **Runtime:** Node.js 20 + TypeScript (ESM strict)
- **Framework:** Express 5
- **IA:** `@google/genai` SDK — Gemini 2.5 Flash com Function Calling (`v1beta`)
- **Banco:** PostgreSQL via `pg` (Pool com SSL auto-detect para Neon/Render)
- **Segurança:** Rate limiting em memória por IP, CORS configurável por env var

**Frontend**
- **Framework:** React 19 + Vite
- **Estilo:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Ícones:** `lucide-react`
- **DX:** TypeScript strict, proxy Vite para dev local

**Infraestrutura**
- **Frontend:** Vercel (CDN global, deploy automático via Git)
- **Backend:** Render (Web Service, free tier com cold start)
- **Banco:** Neon PostgreSQL (serverless, free tier permanente)
- **Local Dev:** Docker Compose (PostgreSQL 16)

---

## 🧠 Como Funciona o Agente

O agente usa um **loop de Function Calling** (Agentic Loop) com até 10 turnos:

```
Pedido do usuário
       │
       ▼
  System Instruction ──► "Você é Especialista Comercial B2B da distribuidora..."
       │
       ▼
 gemini-2.5-flash ──► decide chamar: consultar_catalogo_estoque("vergalhão 10mm")
       │
       ▼
  PostgreSQL query ──► retorna: { nome, sku, preço, peso_kg, estoque_atual }
       │
       ▼
 gemini-2.5-flash ──► decide chamar: calcular_frete_e_desconto(peso, subtotal, "RJ")
       │
       ▼
  Regra de negócio ──► retorna: { subtotal, desconto, frete, total_final }
       │
       ▼
 gemini-2.5-flash ──► decide chamar: salvar_orcamento(...)
       │
       ▼
  PostgreSQL INSERT ──► retorna: { orcamento_id: 42 }
       │
       ▼
  Resposta final: { orcamento_id, resposta_comercial, trace_ferramentas }
```

**Fallback automático de modelos** quando há quota esgotada (429) ou indisponibilidade (503/504):
`gemini-2.5-flash` → `gemini-3-flash-preview` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite`

---

## 📊 Regras de Negócio

### Desconto Comercial por Volume
| Subtotal | Desconto |
|---|---|
| < R$ 5.000 | 0% |
| R$ 5.000 – R$ 14.999 | 5% |
| ≥ R$ 15.000 | 10% |

### Frete por Região
| Região | UFs | Base | Por kg |
|---|---|---|---|
| Sudeste | SP, RJ, MG, ES | R$ 80,00 | + R$ 0,45/kg |
| Sul / Centro-Oeste | PR, SC, RS, GO, MT, MS, DF | R$ 80,00 | + R$ 0,75/kg |
| Norte / Nordeste | Demais | R$ 80,00 | + R$ 1,10/kg |
| **Frete Grátis** | Sudeste | Pedidos ≥ R$ 20.000 | — |

---

## 🚀 Rodando Localmente

### Pré-requisitos
- Node.js 20+
- Docker Desktop
- Chave de API Gemini ([Google AI Studio](https://aistudio.google.com))

### 1. Clone e instale dependências

```bash
git clone https://github.com/SEU_USUARIO/quoteflow-ai.git
cd quoteflow-ai

# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 2. Configure as variáveis de ambiente

```bash
# backend/.env
cp backend/.env.example backend/.env
# Edite e preencha GEMINI_API_KEY e DATABASE_URL
```

### 3. Suba o banco de dados

```bash
docker compose up -d
```

### 4. Inicie os servidores

```bash
# Terminal 1 — Backend (porta 3001)
cd backend && npm run dev

# Terminal 2 — Frontend (porta 5173)
cd frontend && npm run dev
```

Acesse: http://localhost:5173

---

## 📡 API Endpoints

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/health` | Health check com status do banco |
| `GET` | `/api/produtos` | Lista todos os produtos do catálogo |
| `GET` | `/api/orcamentos` | Últimos 20 orçamentos gerados |
| `POST` | `/api/cotar` | Gera cotação com o agente de IA |

### POST /api/cotar — Request Body

```json
{
  "cliente_nome": "Construtora Horizonte",
  "destino_uf": "RJ",
  "mensagem": "Preciso de 40 barras de vergalhão 10mm e 15 chapas galvanizadas"
}
```

### POST /api/cotar — Response

```json
{
  "orcamento_id": 42,
  "resposta_comercial": "Olá, Construtora Horizonte! Segue nossa proposta...",
  "trace_ferramentas": [
    {
      "ferramenta": "consultar_catalogo_estoque",
      "argumentos": { "termo_busca": "vergalhão 10mm" },
      "resultado": { "total_encontrados": 1, "produtos": [...] }
    },
    ...
  ],
  "modelo_utilizado": "gemini-2.5-flash"
}
```

---

## 🌐 Deploy <a name="deploy"></a>

### 1. Neon PostgreSQL (Banco de Dados)

1. Acesse [neon.tech](https://neon.tech) → **New Project** → nome: `quoteflow-ai`
2. Copie a connection string: `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`
3. ✅ O banco é criado automaticamente no primeiro start (via `ensureDatabaseSchema()`)

### 2. Render (Backend API)

1. Acesse [render.com](https://render.com) → **New** → **Web Service**
2. Conecte o repositório GitHub
3. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Adicione as variáveis de ambiente:
   - `DATABASE_URL` = connection string do Neon
   - `GEMINI_API_KEY` = sua chave do Google AI Studio
   - `CORS_ORIGIN` = URL do Vercel (após deploy do frontend)
5. Anote a URL do Render: `https://quoteflow-ai-api.onrender.com`

### 3. Vercel (Frontend)

1. Acesse [vercel.com](https://vercel.com) → **New Project** → importe o repositório
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework:** Vite
3. Adicione a variável de ambiente:
   - `VITE_API_URL` = URL do Render (ex: `https://quoteflow-ai-api.onrender.com`)
4. Deploy! Copie a URL do Vercel e atualize `CORS_ORIGIN` no Render.

> **Nota:** O Render free tier tem cold start de ~30s. O frontend exibe "Acordando API..." e tenta reconectar automaticamente.

---

## 📸 Screenshots

### Nova Cotação com Painel de Auditoria
*Formulário de pedido em linguagem natural + trace cronológico de cada tool call da IA*

### Catálogo & Estoque
*Tabela com todos os produtos, preços e estoque atual + tabela de regras comerciais*

### Histórico de Orçamentos
*Últimos 20 orçamentos com raciocínio completo do agente em JSONB*

---

## 📁 Estrutura do Projeto

```
quoteflow-ai/
├── backend/
│   ├── src/
│   │   ├── server.ts      # Express + rotas + rate limiting
│   │   ├── agent.ts       # Loop agêntico Gemini (Function Calling)
│   │   ├── tools.ts       # FunctionDeclarations + implementações reais
│   │   └── db.ts          # Pool PostgreSQL + auto-schema init
│   ├── db/
│   │   └── init.sql       # Schema + seed (desenvolvimento local)
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── render.yaml        # Config deploy Render
├── frontend/
│   ├── src/
│   │   ├── App.tsx                    # Layout + navegação 3 abas
│   │   ├── api.ts                     # Funções fetch tipadas
│   │   ├── types.ts                   # Interfaces TypeScript
│   │   └── components/
│   │       ├── QuoteWorkspace.tsx     # Formulário + resultado
│   │       ├── TracePanel.tsx         # Painel técnico de auditoria
│   │       ├── CatalogView.tsx        # Catálogo + regras comerciais
│   │       └── HistoryView.tsx        # Histórico de orçamentos
│   ├── .env.example
│   ├── vercel.json
│   ├── vite.config.ts
│   └── package.json
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## 🤝 Contribuindo

Pull requests são bem-vindos! Para mudanças maiores, abra uma issue primeiro para discutirmos.

---

## 📄 Licença

MIT © 2025

---

<div align="center">
  <strong>Desenvolvido com ❤️ para demonstrar IA Generativa aplicada a problemas reais de negócio B2B</strong><br>
  <sub>Stack: Node.js · TypeScript · React · PostgreSQL · Gemini AI · Docker · Vercel · Render · Neon</sub>
</div>
