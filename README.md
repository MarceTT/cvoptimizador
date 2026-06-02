# CVOptimizador

> Optimiza tu CV para sistemas ATS con inteligencia artificial. Aumenta tu score y destaca en las postulaciones.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)

## Overview

CVOptimizador es una plataforma SaaS que ayuda a candidatos chilenos a optimizar sus currículums para pasar los filtros automáticos (ATS) que usan las empresas. Usa Claude AI para analizar ofertas laborales, identificar keywords faltantes, y reescribir el CV de forma natural.

### Features

- **Análisis ATS**: Score antes/después con keywords identificadas
- **Optimización con IA**: Reescritura inteligente sin inventar experiencia
- **Generación de PDF**: CV optimizado descargable en múltiples templates
- **Pagos con Webpay**: Integración nativa con Transbank (CLP)
- **Admin Dashboard**: Métricas en tiempo real, cohortes, logs, costos LLM

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15, React 19, TypeScript, Tailwind CSS 4 |
| **Backend** | FastAPI, Python 3.11+, SQLAlchemy 2.0 |
| **Database** | PostgreSQL 16 |
| **AI** | Claude 3.5 Sonnet (Anthropic) |
| **Payments** | Webpay Plus (Transbank) |
| **Auth** | NextAuth.js + JWT (admin) |

## Project Structure

```
cvoptimizador/
├── api/                    # FastAPI backend
│   ├── routers/           # API endpoints
│   ├── services/          # Business logic (LLM, PDF, etc.)
│   ├── db/                # SQLAlchemy models
│   └── tests/             # Pytest tests
├── web/                    # Next.js frontend
│   ├── src/app/           # App Router pages
│   ├── src/components/    # React components
│   └── src/lib/           # Utilities & API clients
├── shared/                 # Shared TypeScript types
├── supabase/              # Database migrations
└── docker-compose.yml     # Local PostgreSQL
```

## Getting Started

### Prerequisites

- Node.js 20+ & pnpm
- Python 3.11+ & uv
- Docker (for PostgreSQL)

### 1. Clone & Install

```bash
git clone https://github.com/your-org/cvoptimizador.git
cd cvoptimizador

# Install frontend dependencies
pnpm install

# Install backend dependencies
cd api && uv sync && cd ..
```

### 2. Environment Variables

```bash
# Copy example env files
cp api/.env.example api/.env
cp web/.env.example web/.env.local
```

Required variables:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `ANTHROPIC_API_KEY` | Claude API key |
| `WEBPAY_COMMERCE_CODE` | Transbank commerce code |
| `WEBPAY_API_KEY` | Transbank API key |
| `NEXTAUTH_SECRET` | NextAuth.js secret |
| `ADMIN_JWT_SECRET` | Admin panel JWT secret |

### 3. Start Services

```bash
# Start PostgreSQL
docker compose up -d

# Apply migrations
docker exec -i cvoptimizador-db psql -U cvoptimizador -d cvoptimizador < supabase/migrations/001_initial_schema.sql
docker exec -i cvoptimizador-db psql -U cvoptimizador -d cvoptimizador < supabase/migrations/002_storage_bucket.sql
docker exec -i cvoptimizador-db psql -U cvoptimizador -d cvoptimizador < supabase/migrations/003_llm_cost_tracking.sql
docker exec -i cvoptimizador-db psql -U cvoptimizador -d cvoptimizador < supabase/migrations/004_logs_table.sql

# Start backend (terminal 1)
cd api && source .venv/bin/activate && uvicorn main:app --reload

# Start frontend (terminal 2)
pnpm dev
```

### 4. Access

- **Frontend**: http://localhost:3000
- **API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs
- **Admin**: http://localhost:3000/admin/login

## Admin Dashboard

El panel de administración incluye:

| Screen | Description |
|--------|-------------|
| **Métricas** | KPIs, funnel de conversión, revenue diario |
| **Usuarios** | Lista paginada con filtros y búsqueda |
| **Optimizaciones** | Detalle con tokens, costos LLM, latencias |
| **Pagos** | Transacciones Webpay con estado |
| **Cohortes** | Retention heatmap, LTV por plan |
| **Logs** | Terminal viewer con auto-refresh |

## API Endpoints

### Public

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/analyze` | Analizar CV vs oferta laboral |
| `GET` | `/optimization/{id}` | Obtener resultado |
| `GET` | `/pdf/{id}` | Descargar PDF optimizado |

### Admin (JWT required)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/admin/metrics/overview` | KPIs generales |
| `GET` | `/admin/metrics/funnel` | Funnel de conversión |
| `GET` | `/admin/users` | Lista de usuarios |
| `GET` | `/admin/optimizations` | Lista de optimizaciones |
| `GET` | `/admin/payments` | Lista de pagos |
| `GET` | `/admin/cohorts/*` | Analytics de cohortes |
| `GET` | `/admin/logs` | Logs del sistema |

## Testing

```bash
# Backend tests
cd api && pytest -v

# Frontend type check
cd web && pnpm type-check

# Lint
pnpm lint
```

## Database Migrations

```bash
# Apply all migrations
for f in supabase/migrations/*.sql; do
  docker exec -i cvoptimizador-db psql -U cvoptimizador -d cvoptimizador < "$f"
done

# Regenerate Prisma client
cd web && npx prisma generate
```

## Deployment

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure Webpay production credentials
- [ ] Set secure `ADMIN_JWT_SECRET` (32+ chars)
- [ ] Enable HTTPS
- [ ] Configure rate limiting
- [ ] Set up monitoring (logs, metrics)

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

Built with Claude AI by [CVOptimizador](https://cvoptimizador.cl)
