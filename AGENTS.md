# Repository Guidelines

## Project Structure & Module Organization
`src/` contains the application code and is organized by role and product module. Use `src/app/config/` for environment and constants, `src/shared/` for cross-cutting helpers and types, `src/infrastructure/` for persistence and low-level third-party integrations, and `src/modules/` for product-facing code.

Telegram bot logic lives under `src/modules/telegram/`:
- `handlers/` for Lambda entrypoints
- `application/` for orchestration and module services
- `commands/` for bot commands
- `domain/` for Telegram-specific types and context models

Coach/admin logic lives under `src/modules/coach/`:
- `api/` for the top-level HTTP API entrypoint
- `clients/` for client-specific handlers, focused application use cases, and repository code
- `exercise/` for exercise-specific handlers, focused application use cases, domain models, and repository code
- `workout/` is reserved for future coach workout functionality

Generic REST controller helpers live in `src/shared/http/controllers/`. PostgreSQL code lives under `src/infrastructure/persistence/postgres/`. Legacy DynamoDB compatibility code lives under `src/infrastructure/persistence/dynamodb/legacy/` and should not be expanded. Low-level OpenAI and Telegram HTTP clients live under `src/infrastructure/integrations/`.

Deployment is defined in `template.yaml` and `stack/`. Local helper scripts live in `scripts/`. Static assets such as diagrams belong in `assets/`.

## Exercise Video References

Use [UNBROKEN FITNESS SOLUTIONS](https://www.youtube.com/@UNBROKENFITNESSSOLUTIONS) as the default YouTube catalog for exercise videos. Search this channel first and match the movement, equipment, and exercise variation. If no suitable video is available, identify alternatives from other channels separately.

## Build, Test, and Development Commands
Install dependencies with `npm install`.

- `npm run typecheck` validates the TypeScript codebase with `tsc --noEmit`.
- `npm run lint` runs ESLint (`eslint.config.mjs`) over the repo; `npm run lint:fix` applies autofixes.
- `npm test` runs the automated Node.js test suite with `node --test "test/**/*.test.mjs"`.
- Do not run script interpreters or ad-hoc scripting languages such as `ruby`, `python`, or similar for repository tasks. Prefer standard shell utilities and the documented `npm` commands instead.

## Coding Style & Naming Conventions
This repository uses TypeScript with ESM (`"type": "module"`). Follow the existing style: 4-space indentation, semicolons, single quotes, and named exports for shared modules. Keep handlers thin and push orchestration into module `application/` code or repositories as appropriate. Put generic helpers in `shared`, low-level external integration code in `infrastructure`, and product behavior in the owning module under `modules`.

For closed sets of named states, outcomes, or policies, use literal unions when simpler and enums when they improve clarity. When using an enum, reference its members instead of repeating their serialized string values.

Use `#app/*` imports for application files under `src/` when an import would traverse parent directories. Keep same-directory and child-directory imports relative, preserve external dependency imports, and use explicit `.js` extensions. Directory modules need an explicit `/index.js`, for example `import {log, logError} from '#app/shared/logging/index.js';`. Imports outside `src/`, such as test helpers and fixtures, remain relative.
Prefer keeping imports on one line when they fit within 120 symbols; wrap import lists only when needed for readability or line length.
Prefer keeping function signatures on one line when the function name and parameters fit within 120 symbols; wrap only when needed for readability or line length.
Use destructured function parameters only for very small functions that need a few fields. For workflow code, branching logic, or functions that pass context onward, prefer a named parameter such as `context` or `request` and read fields as `context.user`, `request.text`, and so on.
Prefer `log(...)` and `logError(...)` calls on a single line when they fit within 120 symbols; only wrap them
when needed to stay under the line-length limit.

Inside module `application/` folders, prefer focused use-case files such as `listClients.ts`, `getClient.ts`, `createClient.ts`, or `searchExercises.ts` when the logic is small and clearly maps to one behavior. Use broader `*Service.ts` files only when multiple closely related operations truly need to stay together. Use `camelCase` for functions and variables, `PascalCase` for classes like `AppUser`, and descriptive file names such as `telegramMessagingService.ts`, `listClients.ts`, or `createRouteKeyController.ts`.

For coach REST APIs, keep the REST model, domain model, and persistence row shape separated. Request and response payloads should stay camelCase, PostgreSQL rows and schema definitions should stay snake_case, and translation between them should happen through dedicated mappers in `src/infrastructure/persistence/postgres/mappers/`. Handlers should parse and validate REST payloads, application code should work with domain or REST-facing models, and repositories should be the boundary where mapped persistence rows are read or written.

Use Zod for structured data validation at API, webhook, queue, AI-response, persisted JSON, and environment boundaries. Keep schemas alongside the owning models and derive their TypeScript input/output types with `z.infer` rather than maintaining duplicate interfaces, allowed-field lists, and field-by-field parsers. Derive related create/update schemas from one field definition. Reject unknown fields for application-owned request bodies; allow additional fields in third-party payloads where appropriate. Preserve each boundary's normalization, partial-result handling, defaults, and error semantics. Validate environment groups independently so coach APIs do not require Telegram or OpenAI configuration. Keep business workflows, authorization, cryptographic verification, and persistence mapping separate from schema validation.

Before adding code for a common operation, check for an existing shared helper. Reuse shared HTTP helpers for JSON body parsing and validation, query/path parameters, pagination, JSON responses, and total-count headers instead of duplicating them in handlers. Extend the appropriate shared module when behavior is generic; keep product-specific schemas and rules with the owning module.

Use Drizzle's query builder (`.select()/.insert()/.update()` against a `pgTable(...)` schema) as the default way to talk to Postgres; avoid raw `sql` tagged-template queries. Reason: `bigint`/`bigserial` columns are declared with Drizzle's `{mode: 'number'}`, but that coercion is only applied by Drizzle's own query builder — a raw `sql` template executed via `.execute()` bypasses it, and `node-postgres` returns `bigint`/`bigserial` values as strings by default. This caused a real bug: `workoutLogRepository.startSession` read a session id via raw `sql`, got back a string, and that string was later stored and failed a strict `typeof value === 'number'` check downstream. Raw `sql` is only acceptable when a query genuinely cannot be expressed with the builder (e.g. calling a custom Postgres function such as `search_dict_exercises`) — and even then, every `bigint`/`bigserial`/`numeric` field read from the raw result must be explicitly coerced (e.g. `Number(row.id)`) in that table's mapper, since the row type at that boundary is a string, not a number.

Format Drizzle queries as vertical chains: place the database or transaction receiver on its own line, followed by one chained method call per line. In multi-field selections and write objects, put each field on its own line. For compound conditions, put each condition on its own line. Keep blank lines between query execution and the next logical step. Apply this style to queries added or changed by the task; avoid unrelated formatting changes. For example:

```typescript
const rows = await getPostgresDb()
    .select({
        schedule: workoutSchedule,
        coachId: client.coach_id,
        latestScheduledAt: max(workoutSession.scheduled_at),
    })
    .from(workoutSchedule)
    .innerJoin(client, eq(client.id, workoutSchedule.client_id))
    .leftJoin(workoutSession, eq(workoutSession.workout_schedule_id, workoutSchedule.id))
    .groupBy(workoutSchedule.id, client.coach_id);
```

For small service modules, prefer placing exported service objects such as `export const telegramMessagingService = { ... }` near the top of the file, right after imports, so the public API is visible immediately when the file is opened. Treat this as a strong default, not a hard rule: if a different placement makes the file substantially easier to read top-to-bottom, prefer readability.

Prefer KISS-oriented service code: small focused methods, with a soft maximum of 20 lines per method. If a method has branching or loop-heavy logic, keep each branch or loop body around 5 lines and extract helper methods early when readability starts to drop.

For command classes, keep `execute(context)` as high-level orchestration only. Split detailed branches into focused helpers with names that describe the behavior, so command flow stays easy to scan and future tests can target smaller units.

When changing progress view-model behavior or template rendering, keep the root `test/modules/telegram/commands/progress/` fixtures updated in the same change so previews and future tests continue to represent production behavior.

## TypeScript

- Never use `any`; use `unknown` and proper type narrowing for untrusted values.
- Avoid unsafe type assertions (`as`) and non-null assertions (`!`).
- Do not suppress TypeScript errors without a concrete, documented justification.
- Use explicit types for public interfaces and function parameters; infer obvious local values.
- Use `interface` for object contracts and `type` for unions and utility types. Continue deriving schema-owned contracts with `z.infer` as required above.
- Prefer `readonly` and immutable data structures.
- Use discriminated unions for complex state and literal unions instead of enums when simpler.
- Use `import type` for type-only imports where appropriate.
- Validate external data at runtime. TypeScript interfaces and generic fetch return types do not validate responses.

## Code Readability

### General Formatting

- Use blank lines to separate logically distinct blocks of code.
- Keep related statements together without unnecessary blank lines.
- Start method chains with the receiver and first call together; never leave a bare receiver on its own line. Start every subsequent chained call on a new line. Keep the separate Drizzle query layout defined above.
- Zod schema chains are an exception: keep short schemas inline when they fit within 120 characters, including nested schemas passed to `.pipe(...)`. Wrap longer schemas for readability. For example:

```typescript
unit: z.unknown().optional(),
```

- Prefer short, focused functions with a clear responsibility.
- Avoid deeply nested control flow; prefer guard clauses and early returns when they improve clarity.
- Extract complex conditions or expressions into descriptively named variables or functions.
- Avoid magic numbers and strings when their meaning is not immediately obvious.
- Do not introduce abstractions solely to reduce line count.

### Object Literals and Callback Returns

- Format non-trivial object literals returned from arrow functions across multiple lines.
- Prefer implicit returns for simple mapping callbacks.
- Place each object property and spread expression on a separate line in multiline object literals.
- Avoid unnecessary intermediate variables and explicit return statements in simple mapping operations.
- Rely on TypeScript type inference for callback parameters and return types unless explicit typing is required.

```typescript
return rows.map((row) => ({
    ...row,
    schedule: workoutScheduleMapper.toAppModel(row.schedule),
}));
```

### Naming

- Use descriptive names that communicate intent rather than implementation details.
- Prefer domain terminology over generic names such as `data`, `item`, `value`, or `result` when ambiguity exists.
- Use consistent naming conventions for handlers and boolean variables.
- Name boolean variables and properties to clearly express their meaning.

### Comments

- Write comments in English only.
- Explain intent, constraints, or non-obvious behavior rather than restating the code.
- Avoid comments that merely describe the next statement.
- Prefer self-explanatory code over unnecessary documentation.

### Change Discipline

- Preserve the existing code style unless explicitly asked to change it.
- Avoid unrelated refactoring or formatting changes.
- Do not introduce new files or abstractions solely for stylistic consistency.
- Prefer minimal, localized changes that maintain existing behavior.

## Testing Guidelines
There is a small automated test suite using Node.js built-in `node:test`. Run it with `npm test`, which executes every `test/**/*.test.mjs` file. The current automated test lives at `test/modules/telegram/features/conversations/conversationEngine.multiStep.test.mjs` and verifies the Telegram conversation engine multi-step flow with bundled TypeScript source through `esbuild`.

Treat `npm run typecheck` and `npm run lint` as the minimum gate for code changes, and run `npm test` when changing tested behavior or adding tests. If runtime verification is explicitly requested, run the relevant local command and verify the response payloads manually; otherwise, prefer compilation plus targeted tests.

When adding tests, use Node.js built-in `node:test` unless the repo adopts a broader test framework. Place tests under `test/` using the owning module path, and name them after the target module or use case, for example `listClients.test.mjs`, `searchExercises.test.mjs`, or `conversationEngine.multiStep.test.mjs`.

Local SAM verification depends on a working container runtime. `sam build` succeeds in this repo, but `sam local invoke` will fail unless Docker or Finch is installed and running; a recent attempt to run `npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/progress.json` was blocked for that reason rather than by an application error.
For local TypeScript preview scripts, do not assume Node.js can execute repo source files directly with `--experimental-strip-types`. This codebase uses ESM imports that end in `.js`, so a direct TypeScript entrypoint can fail to resolve sibling source modules at runtime. The current progress preview works by using a small `esbuild` bootstrap script (`scripts/progressPreview.mjs`) that builds and runs the TypeScript preview entry under Node.js 26.

Use Node.js 26.x locally and `nodejs26.x` for Lambda runtimes and native layer compatibility. Use native Temporal and the shared date helpers for timezone conversion and calendar arithmetic; reuse `APP_TIMEZONE` for application-local dates. Preserve existing UTC helper contracts and PostgreSQL wall-clock timestamp formats. TypeScript's `esnext.temporal` library supplies the native API types; do not add a Temporal polyfill.

## Commit & Pull Request Guidelines
Recent history uses short, imperative commit subjects such as `typescript migration`. Keep commits focused and small. For pull requests, include a concise summary, affected modules or handlers, required config changes, and verification steps. Add request/response examples for API changes and screenshots only when UI or rendered output is affected.

Agents must never create Git commits. Leave all changes uncommitted for the user to review and commit.

## Security & Configuration Tips
Never run deploy. Do not commit `.env` files, AWS credentials, or Telegram/OpenAI secrets. Use `.env` for local development and SAM parameter overrides for deployment. When changing event shapes or resource names, update both code and `template.yaml` together.

Do not call AWS services without explicit user authorization for the specific action. This applies to read-only requests and to calls through the AWS CLI, SDKs, connectors, or other tools. Authorization to work on a database through Tabularis does not grant authorization to call AWS services.
