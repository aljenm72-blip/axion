# cursor.md

Project uses **Next.js + Supabase** with a focus on **scalability**, **clear structure**, and **good logging**.

---

## Tech Stack

- **Next.js** (TypeScript, App Router preferred)
- **Supabase** (Postgres, Auth, Storage)
- Node.js runtime (Edge/Server as needed)

---

## High-Level Goals

1. Clean, predictable architecture.
2. Centralized, structured logging (no ad-hoc `console.log`).
3. Easy to extend with future features (e.g. crypto hashing utilities under `lib`).

---

## Project Structure (Guidance)

Use this general layout:

- `app/` – Next.js routes, server components, route handlers.
- `lib/`
  - `lib/supabase/` – Supabase client, DB utilities.
  - `lib/logger.ts` – Central logger.
  - `lib/crypto/` – **(will be added later)** hashing helpers (e.g. passwords/tokens).
- `types/` – Shared TypeScript types.
- `config/` – Runtime configuration (env parsing, constants).

Keep helpers small, focused, and reusable.

---

## Supabase Usage

- Create a single **Supabase client factory** in `lib/supabase/client.ts`.
- For server-side code, use a **typed DB client** exported from `lib/supabase/server.ts`.
- Avoid scattering SQL/queries across components:
  - Prefer “data access” helpers in `lib/supabase/queries/*.ts`.
  - Group by domain (e.g. `users.ts`, `sessions.ts`, `projects.ts`).

**Error handling:**

- Always check `{ data, error }` from Supabase calls.
- Log errors via the central logger (see Logging section).
- Return domain-friendly errors, not raw DB messages, from API handlers.

---

## Logging

**Core rule:** Do **not** use `console.log` / `console.error` in app code.  
Always go through a shared logger in `lib/logger.ts`.

Recommendations:

- Structured logs with a common shape:  
  `{ level, msg, context: { route, userId?, requestId?, ... } }`
- Define at least:
  - `logger.debug()`
  - `logger.info()`
  - `logger.warn()`
  - `logger.error()`
- For API routes and server actions:
  - Log an **info** entry on start (route, method, important params).
  - Log **error** with stack + relevant context.
- If a request ID or correlation ID is available, include it on all logs for that request.

---

## Coding Style & Comments

- Use **TypeScript** with strict mode enabled.
- Prefer **small, pure functions** and clear boundaries (UI vs data vs infra).
- Keep comments **short and precise**:
  - Explain *why* something is done, not obvious *what*.
  - Example:  
    `// Using upsert to keep this operation idempotent across retries`
- Avoid long, narrative comments. If something needs a big explanation, refactor it.

---

## API Handlers / Server Actions

- Validate inputs early (Zod or similar) and fail fast.
- Use proper HTTP status codes.
- Return JSON with a minimal, predictable shape, e.g.:

  ```ts
  {
    success: boolean;
    data?: T;
    error?: { code: string; message: string };
  }
