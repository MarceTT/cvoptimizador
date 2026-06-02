# Skill Registry — cvoptimizador

Generated: 2026-05-30

## Applicable Skills

### nextjs-15
- **Path**: `~/.config/opencode/skill/nextjs-15/SKILL.md`
- **Trigger**: Next.js routing, Server Actions, data fetching
- **Rules**:
  - Use App Router exclusively; no Pages Router
  - Server Components by default; add `'use client'` only when needed
  - Server Actions for mutations; use `revalidatePath()` after writes
  - Async Server Components can fetch directly; no useEffect for data
  - Use `loading.tsx` and `error.tsx` for Suspense/error boundaries

### react-19
- **Path**: `~/.config/opencode/skill/react-19/SKILL.md`
- **Trigger**: React components, hooks, state
- **Rules**:
  - No useMemo/useCallback — React Compiler handles memoization
  - Use `use()` hook for promises and context
  - Server Components default; `'use client'` only for interactivity
  - Actions with `useActionState` and `useFormStatus`
  - `ref` is now a regular prop — no forwardRef needed

### tailwind-4
- **Path**: `~/.config/opencode/skill/tailwind-4/SKILL.md`
- **Trigger**: Tailwind CSS styling
- **Rules**:
  - Use `cn()` from `@/lib/utils` for conditional classes
  - CSS variables via `--color-*` in theme, not `var()` in className
  - Use `@theme` directive in CSS for custom tokens
  - Prefer `@apply` sparingly; utility classes in components
  - Container queries with `@container` and `@min-*`/`@max-*`

### typescript
- **Path**: `~/.config/opencode/skill/typescript/SKILL.md`
- **Trigger**: TypeScript code
- **Rules**:
  - Strict mode enabled; no `any` without justification
  - Prefer `interface` for objects, `type` for unions/primitives
  - Use discriminated unions over optional properties for variants
  - `satisfies` over `as` for type narrowing with inference
  - Export types alongside their implementations

### zod-4
- **Path**: `~/.config/opencode/skill/zod-4/SKILL.md`
- **Trigger**: Zod validation schemas
- **Rules**:
  - `z.string().email()` not `z.email()`; method chaining only
  - `z.input<T>` and `z.output<T>` for transform types
  - Use `z.discriminatedUnion()` for tagged unions
  - `safeParse` in Server Actions; throw in API routes
  - Colocate schemas with their forms/API handlers

### pytest
- **Path**: `~/.config/opencode/skill/pytest/SKILL.md`
- **Trigger**: Python tests
- **Rules**:
  - Fixtures in `conftest.py`; avoid test class inheritance
  - Use `@pytest.mark.asyncio` with `asyncio_mode = "auto"` in config
  - Parametrize with `@pytest.mark.parametrize` for variations
  - Mock external services at boundary; don't mock internal code
  - Use `httpx.AsyncClient` for FastAPI async tests

### django-drf
- **Path**: `~/.config/opencode/skill/django-drf/SKILL.md`
- **Trigger**: Django REST Framework (not directly applicable — FastAPI used)
- **Notes**: Skip for this project; use FastAPI patterns instead

### playwright
- **Path**: `~/.config/opencode/skill/playwright/SKILL.md`
- **Trigger**: E2E tests
- **Rules**:
  - Page Object Model for complex flows
  - Use `getByRole`, `getByText`, `getByTestId` — no CSS selectors
  - `expect(locator).toBeVisible()` before interactions
  - Network mocking with `page.route()` for isolated tests
  - Trace on failure: `trace: 'retain-on-failure'`

## Project Conventions

### Monorepo Structure
- `web/`: Next.js 15 + React 19 frontend
- `api/`: FastAPI + Python 3.12 backend
- `shared/types/`: Shared TypeScript types
- `supabase/migrations/`: Database migrations

### Testing Commands
- **Frontend**: `cd web && pnpm test` (vitest)
- **Backend**: `cd api && uv run python -m pytest` (pytest-asyncio)
- **Lint frontend**: `cd web && pnpm lint`
- **Lint backend**: `cd api && uv run python -m ruff check .`
- **Type check**: `cd web && pnpm type-check`

### Database
- PostgreSQL 16 via Docker
- Prisma ORM for frontend (schema in `web/prisma/`)
- SQLAlchemy for backend (models in `api/db/`)
- Shared schema; both apps connect to same DB

### Auth
- NextAuth.js v5 (beta) in frontend
- JWT validation in FastAPI middleware
- Shared `AUTH_SECRET` between apps
