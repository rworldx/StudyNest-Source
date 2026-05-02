# API Service Layer

This directory contains the modular API service for StudyNest.

## Structure

| File/Directory | Purpose |
|---|---|
| `config.ts` | `API_BASE_URL`, `normalizePath`, `getDeviceId` |
| `client.ts` | Shared `apiClient` + `refreshClient` (axios instances) |
| `interceptors.ts` | Request/response interceptors, token refresh, forced logout |
| `mappers/users.mapper.ts` | `normalizeBackendUser` (backend → frontend mapping) |
| `types/` | All TypeScript interfaces (backend schemas, responses, auth, conversations) |
| `modules/` | Domain service classes (auth, users, partners, sessions, etc.) |
| `index.ts` | Composed facade — assembles all modules into one `apiService` object |

## Adding New Endpoints

1. Find the right domain module in `modules/` (or create a new one if the domain doesn't exist).
2. Add your method to the service class.
3. Wire it in `index.ts` via `methodName: module.methodName.bind(module)`.
4. If you introduce new types, put them in `types/`.

## When NOT to Create a New Module

- Add to an existing domain module if the endpoint clearly belongs there.
- Only create a new module when a genuinely new domain appears (not just a new endpoint).
- Keep shared helpers in `mappers/`, `types/`, or `config.ts`/`client.ts` — not in random modules.

## Public Contract

- Keep method names stable — renaming breaks every consumer.
- Keep exported type names stable.
- Preserve both the `default` and named `apiService` exports.
- Treat changes to `src/services/api.ts` and `src/services/api/index.ts` as **high risk**.

## Important

- **`src/services/api.ts`** (one level up) is a **compatibility shim**. Do not add logic there. It only re-exports from this directory.
- All modules share the **same axios instance** from `client.ts`. Do not create new instances.
- **Interceptors** are registered via side-effect import in `index.ts`. Do not move refresh logic into domain modules.
- Do not let modules import from each other — that leads to circular dependencies.
