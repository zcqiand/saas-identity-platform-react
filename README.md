# SaaS Multi-Tenant Multi-App Identity Platform · React Frontend

English | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

The React frontend of the SaaS Multi-Tenant Multi-App Identity Platform — Vite + shadcn/ui, env-driven single URL (ADR-0014).

This repository is the runnable companion project for Case 2 "SaaS Multi-Tenant Multi-App Identity Platform" (Chapters 39-42) of "React: From Basics to Real-World Projects" (Amazon eBook), and serves as the **source of truth** for the book's code blocks.

## Quick Start

```bash
npm install        # Install dependencies
npm test           # Full test suite (runs without keys / Docker / network)
npm run dev        # Local development (Vite)
npm run build      # Production build
```

The above covers this frontend repo only; to run the full business chain end to end, also start the companion backend and database as described in the respective chapters (see Chapter 39).

## Features

- Management pages for tenants / apps / users / roles / menus / API keys / audit events
- orval reads the shared repo's OpenAPI to generate `src/api/endpoints/` (named axios functions)
- Since v0.3.0, backend config collapses into env: `src/api/env.ts` as the single adapter point + 3 getters in `backend-config.ts`

## Tech Stack

| Technology | Version |
| :--- | :--- |
| React | ^19.0.0 |
| React Router DOM | ^7.0.0 |
| @tanstack/react-query | ^5.62.0 |
| orval (axios client) | ^7.5.0 |
| ajv | ^8.20.0 |
| TypeScript | 5.7 |
| Vite | ^6.0.0 |
| Vitest | ^2.1.0 |
| Tailwind CSS | ^4.3.3 |

> Dependency versions match the `version_lock` in `version-lock.json`; no libraries outside the lock are introduced.

## Companion Books and Chapter Mapping

> When other books are later linked to this case-study repo, add a new book subsection under this section.

### "React: From Basics to Real-World Projects" (Amazon eBook)

- Book baseline: tag `v0.3.44-20260925` (frozen; code listings in the book follow it)
- Book positioning: Case 2 "SaaS Multi-Tenant Multi-App Identity Platform", covering Chapters 39-42

| Chapter | Topic | Source Files |
| :--- | :--- | :--- |
| 39 | Case 2: SaaS architecture and multi-tenancy | `src/pages/TenantListPage.tsx`, `src/components/tenant-switcher.tsx` |
| 40 | Case 2: login authentication and RBAC menu authorization | `src/pages/LoginPage.tsx`, `src/pages/RoleMenuGrantPage.tsx` |
| 41 | Case 2: user management and app integration | `src/pages/UserListPage.tsx`, `src/pages/AppListPage.tsx` |
| 42 | Full-stack project wrap-up and deployment | — |

## Quick Links

- [CLAUDE.md](CLAUDE.md) — Development conventions and coding standards
- [Architecture](docs/ARCHITECTURE.md) — Structure / Boundaries / Data Flow / Decisions
- [Function Spec](docs/functions/function-tree.md) — Feature names, descriptions, and acceptance criteria
- [Future Development Plan](PLAN.md) — TODOs and iteration roadmap
- [Changelog](CHANGELOG.md) — Version change history
