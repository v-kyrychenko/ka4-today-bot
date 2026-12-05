# ka4-today-bot

KA4 Today — AI-Powered Fitness Telegram Bot

Designed and developed an AWS-based fitness assistant that helps users receive personalized workouts, 
record completed exercises through conversational Telegram flows, track body measurements, and visualize progress.

## 📐 Architecture

 <img src="assets/ka4-today.arch.png"/>
 <br>

- **Telegram webhook flow** uses **API Gateway (HTTP API)** to invoke a lightweight Lambda.
  That handler validates the Telegram secret token and pushes inbound updates to **Amazon SQS**.
- **Amazon SQS FIFO** decouples delivery from processing, keeps messages ordered per Telegram
  `chat.id`, and deduplicates webhook and daily scheduled messages.
- The **async processor Lambda** consumes queue messages before routing each update through the Telegram command pipeline.
- **Daily scheduled delivery** runs through a dedicated cron Lambda that loads the users scheduled
  for the day and enqueues outbound work onto the same SQS queue.

- **Coach HTTP APIs** run in an independent SAM stack with client and exercise Lambda handlers
  behind their own API Gateway (HTTP API), sharing the existing PostgreSQL and network stack.

- **OpenAI Responses API** is used by the Telegram application layer to render prompt-driven
  replies and workout generation flows.
- **PostgreSQL** is the main application data store for Telegram users, prompts, message logs,
  clients, exercises, workouts, and workout schedules.
- **Structured logging** and shared HTTP helpers centralize error handling, request boundaries,
  and outbound integration behavior across Lambdas.

---

## ⭐ Features
- **Secure webhook** with x-telegram-bot-api-secret-token validation
- Handles /start command and registers user in DB
- Mark users as inactive users after receiving Telegram 403 errors (e.g., bot blocked)
- **Daily cron-based message broadcast** via ka4today-cron-daily-message Lambda
- **Personalized messages** based on OpenAI responses and the day of the week
- **Localization support** for messages (multi-language)
- **Prompt dictionary** stored in Postgres for consistent responses
- **Personalized workout generation** custom daily workout plan for the user, based on their preferences and available exercise
- **Progress image rendering** for the /progress command with Satori and resvg

---

## 🧩 Project Structure

```
src/
├── app/
│   └── config/          # Environment variables and app-level constants
├── shared/              # Cross-cutting helpers, HTTP utilities, logging, and shared types
├── infrastructure/
│   ├── integrations/    # Low-level Telegram and OpenAI clients
│   └── persistence/     # PostgreSQL and legacy DynamoDB persistence code
├── modules/
│   ├── telegram/
│   │   ├── handlers/    # Telegram Lambda entrypoints
│   │   ├── application/ # Telegram orchestration and services
│   │   ├── commands/    # Bot command implementations
│   │   ├── domain/      # Telegram-specific domain models
│   │   └── repository/  # Telegram read/write data access
│   └── coach/
│       ├── clients/      # Coach client API, use cases, domain, and repository code
│       ├── exercise/    # Exercise API, use cases, domain, and repository code
│       └── workout/     # Reserved for coach workout functionality
template.yaml            # Telegram bot SAM template
stack/coach-api.yaml     # Independent coach HTTP API SAM template
scripts/                 # Local helper scripts
assets/                  # Static assets such as diagrams
.env.sample              # Local environment variables sample
```

---

## 🚀 Running Locally

Application imports that traverse parent directories use native Node.js subpath imports (`#app/*` → `./src/*`),
defined in `package.json`. Same-directory and child-directory imports stay relative. Keep explicit `.js` extensions,
including `/index.js` for directory modules. Imports outside `src/`, such as test helpers and fixtures, stay relative.
The existing esbuild, test, preview, and SAM workflows resolve these aliases without extra runtime configuration.

> Requires Node.js 26.x (see `.nvmrc`). Native Temporal is used for timezone conversion and recurrence dates.

1. Clone the repo
2. Copy a `.env.sample` file and rename it to `.env` :
3. Install dependencies:

```bash
npm install
```

4. Test individual handlers (via [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli.html)):

Run entrypoint:
```bash
npm run local -- Ka4TodayTelegramWebhook event-samples/telegram-event.json
```

Run async processor
```bash
npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/default-event.json
npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/daily-event.json
npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/daily-workout.json
npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/start-event.json
```

### Prebuilt `resvg` Layer For Local `arm64`

The `/progress` command uses `@resvg/resvg-js`, which depends on a native Linux binary. For local
Apple Silicon development, the layer is prebuilt into `layers/resvg/dist` and then reused by SAM
with `SkipBuild: True`.

Rebuild the layer when `layers/resvg/package.json` changes:

```bash
mkdir -p layers/resvg/dist/nodejs
cp layers/resvg/package.json layers/resvg/dist/nodejs/package.json
docker run --rm \
  --platform linux/arm64 \
  -v "$PWD/layers/resvg/dist/nodejs:/var/task" \
  -w /var/task \
  public.ecr.aws/sam/build-nodejs26.x:latest-arm64 \
  npm ci --omit=dev
```

Verify the existing layer in the Lambda Node.js 26 Linux arm64 runtime:

```bash
docker run --rm --network none --platform linux/arm64 \
  --entrypoint /var/lang/bin/node \
  -v "$PWD/layers/resvg/dist:/opt:ro" \
  -v "$PWD/scripts/verifyResvgLayer.mjs:/var/task/verifyResvgLayer.mjs:ro" \
  public.ecr.aws/lambda/nodejs:26 \
  /var/task/verifyResvgLayer.mjs
```

The verifier checks native Temporal, the layer's Linux arm64 binary, its font, and PNG rendering.
The layer remains on the same resvg version; rebuild it if this compatibility check fails.

The progress image also needs `assets/Inter-Regular.ttf`. Keep that font in the prebuilt layer so
both local SAM and AWS Lambda can load it via `/opt/assets/Inter-Regular.ttf`:

```bash
mkdir -p layers/resvg/dist/assets
cp assets/Inter-Regular.ttf layers/resvg/dist/assets/Inter-Regular.ttf
```

After rebuilding the layer, build the function and run the event:

```bash
sam build Ka4TodayAsyncTelegramProcessor
npm run local -- Ka4TodayAsyncTelegramProcessor event-samples/default-event.json
```

Run the coach APIs (requires a running Docker or Finch container runtime):
```bash
npm run local-api -- HttpApiClients
```

The runner builds `stack/coach-api.yaml` into `.aws-sam/build-coach` and starts that API explicitly.
Set `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and, when needed,
`POSTGRES_PASSWORD` and `POSTGRES_SSL` in `.env`. Coach handlers do not require bot credentials.

`HttpApiClients` is kept as a compatibility alias for the local API runner and expands to
both coach route functions in `scripts/genEnvJson.mjs`.
If a new API route function is added in `stack/coach-api.yaml`,
update that alias mapping as well so `sam local start-api` receives env vars for the new function.

### Testing authenticated clients locally

`GET /clients` resolves its coach using a Cognito subject. Prepare PostgreSQL manually:
use [create-coach.sql](docs/features/coach-auth/create-coach.sql) for a new coach table, or follow
[link-existing-coach.sql](docs/features/coach-auth/link-existing-coach.sql) for an existing table.
For existing rows, backfill actual Cognito subjects before enforcing `NOT NULL`; preserve coach IDs.
No SQL is applied automatically.

Set `LOCAL_AUTH_SUB=<subject-linked-to-your-test-coach>` in `.env`. Ensure the test coach's
`sub` equals that value and its numeric `id` matches the test clients' `coach_id`.
Start Docker or Finch, then run:

```bash
npm run local-api -- HttpApiClients
curl -i 'http://127.0.0.1:3000/clients?page=0&size=10'
```

Run curl in a second terminal. Expect `200` with only the linked coach's clients, or an empty
array if that coach has none. Restart the runner after changing `.env`: an unknown subject
returns `403`; removing `LOCAL_AUTH_SUB` returns `401`.

`GET /clients` returns a raw JSON array with the full coach-filtered count in `X-Total-Count`,
including on empty pages. Pagination uses zero-based `page` (default `0`) and `size` (default `20`, max `100`),
matching the iOS pagination contract. There is no `items` or `pagination` response wrapper.
Client payloads keep the backend's numeric IDs, `firstName`/`lastName`, and existing status values.
All client endpoints also return `gender`, `phone`, and `fitnessLevel`. Create/update accept these camelCase
fields: omitted gender defaults to `UNKNOWN` on create; phone and fitnessLevel default to null.
Updates preserve omitted fields; explicit null clears phone/fitnessLevel. Gender is non-null and nonblank.
Gender, phone, and fitnessLevel allow up to 20, 50, and 25 characters respectively. Their strings follow
the supplied database schema without imposing additional enum values. The database must already contain
the supplied client columns and coach foreign key; no database changes are applied automatically.

This fixed identity is enabled only by SAM's `AWS_SAM_LOCAL=true`; no Bearer token is required locally.
It tests coach lookup and client filtering, not Cognito signature/expiry validation. In AWS, the handler
ignores `LOCAL_AUTH_SUB`, requires Gateway JWT claims with `token_use=access`, and returns `403` if no coach
is linked. The Gateway authorizer uses SAM parameters `CognitoUserPoolId` and `CognitoClientId`
(the pool must be in the stack's region). Those parameters are for AWS configuration and are not needed
for the local identity fixture. A separately deployed Gateway must be tested with real access tokens,
including missing, expired, wrong-pool, wrong-client, and ID tokens. Never put tokens in committed files.

---

## 🔎 Troubleshooting

- **Large SAM Artifact**
  
    Check artifact sizes after `sam build`:

  ```bash
  du -h .aws-sam/build/*
  ```

  Use this to track bundle growth after refactors or dependency changes. 
  If one Lambda suddenly becomes much larger than the others, inspect recent imports, 
  shared entrypoints, copied assets, and newly added dependencies.


- **Missing Env Vars In Local API**
  
    If one route works in `npm run local-api -- HttpApiClients` but another fails with missing env vars, check `scripts/genEnvJson.mjs`. 
    It must generate env blocks for every API route function used by `npm run local-api -- HttpApiClients`.


- **SAM Build Rejects `--unsafe-perm`**

    SAM CLI 1.158.0 passes `--unsafe-perm` during dependency installation, which npm 12.2.1
    rejects. This affects both stack builds. Use an npm version compatible with your SAM CLI
    before building; template validation and repository tests do not exercise this install step.

- **New Route Fails Only Locally**
  
    If a new HTTP API route was added in `stack/coach-api.yaml`, update the `HttpApiClients`
    compatibility mapping in `scripts/genEnvJson.mjs` so the new route function also receives local env vars.

---

## ☁️ Deploying to AWS

### Validation

```
sam validate --lint -t template.yaml
sam validate --lint -t stack/coach-api.yaml
```

> Requires [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html) and configured AWS credentials.

### Independent coach API stack

The coach stack reuses exports from `stack/network-postgres-nat.yaml` and owns its HTTP API,
client and workout Lambdas, the daily session generator, and their log groups. It exposes:

- `GET /clients` — authenticated coach lookup
- `PUT /v1/clients/{clientId}/schedule` — authenticated full-week schedule replacement
- `POST /v1/workouts/generate` — authenticated manual horizon extension using the cron use case

`GET /clients` uses the Cognito JWT authorizer. Client responses return `createdAt` and non-null
`lastActivity` as UTC ISO 8601 strings, for example `2026-12-04T08:15:30.123Z`.
CORS configuration remains absent.
The disabled Telegram Mini App is not included.

The schedule PUT accepts the complete week. Omitted weekdays are removed; `[]` clears the week.
This replaces the previous single-object request and response contract:

```json
[
  {"dayOfWeek":"TUE","startTime":"08:30","tags":["preset","custom"]},
  {"dayOfWeek":"MON","startTime":"08:30","tags":["preset","custom"]}
]
```

It returns `200` for creation and replacement:

```json
[
  {"id":1,"clientId":7,"dayOfWeek":"TUE","startTime":"08:30","tags":["preset","custom"]},
  {"id":2,"clientId":7,"dayOfWeek":"MON","startTime":"08:30","tags":["preset","custom"]}
]
```

`dayOfWeek` is `MON` through `SUN`; `startTime` is a valid 24-hour `HH:mm` time.
Each weekday can appear only once. Response entries follow request order; retained weekdays keep their IDs.
Tags must be nonblank strings; an empty tag array is allowed. Case and order are preserved.
All fields are required and unknown fields are rejected. The authenticated coach must own the
client; missing or other-coach clients return `404`. Invalid input returns `400`, missing/invalid
authentication returns `401`, and an authenticated subject without a linked coach returns `403`.
The database prerequisites are the new workout schema and the separate session-generation migration in
`docs/features/workouts/migrations/`. Apply them separately after reviewing the destructive replacement
and the legacy Telegram cutover requirements in `docs/features/workouts/README.md`.

New schedules immediately generate sessions. Time or tag changes replan only future `NEW` sessions;
removing a weekday deletes its future `NEW` sessions and detaches its preserved sessions. A weekday
move is removal plus creation. Protected sessions keep exercises and notes, with no automatic transfer.
Schedule replacement and replanning run in one transaction; identical entries leave sessions unchanged.

`GenerateWorkoutSessions` extends the horizon daily at **08:00 Europe/Kyiv**. Set the SAM parameter
`WorkoutGenerationHorizonDays` (default `14`), or `WORKOUT_GENERATION_HORIZON_DAYS` locally. It must be
a positive integer. All date calculations use `APP_TIMEZONE`; `scheduled_at` stores local wall-clock
timestamps, including during daylight saving changes. The window starts strictly after now and ends
at the end of the local date today + horizon days. Each schedule uses its latest linked session to
generate only later future occurrences; missed executions restore the horizon without historical
backfill or internal-gap repair. Inserts use the unique schedule/start pair to suppress duplicates.

`POST /v1/workouts/generate` requires an authenticated linked coach, requires no body, and runs
synchronously. It calls the same use case as cron, restricted to the authenticated coach's clients.
The coach is resolved from the access token; request parameters cannot select another coach.
Cron continues to process all coaches. The endpoint returns `200` with the generation summary, for example:

```json
{"scheduleCount":3,"insertedCount":6,"horizonDate":"2026-12-19"}
```

Telegram workout logging/progress is legacy and still uses the old log tables; its cutover is outside
this implementation. The legacy Telegram scheduled-workout lookup remains disabled and returns no
schedules pending its rework. No workout-plan saving API exists yet; its future implementation must
save exercises and transition `NEW` to `PLANNED` in the same transaction.

For SAM local, use `npm run local-api -- HttpApiClients` with
`LOCAL_AUTH_SUB` and PostgreSQL configuration in `.env`, as for the client list.

Build the stacks independently:

```bash
sam build --template-file template.yaml --build-dir .aws-sam/build
sam build --template-file stack/coach-api.yaml --build-dir .aws-sam/build-coach
npm run verify:workout-generation-artifact
```

For a future manual coach deployment, use a separate guided configuration:

```bash
sam deploy --guided \
  --template-file .aws-sam/build-coach/template.yaml \
  --stack-name ka4-today-coach-api \
  --region eu-central-1 \
  --capabilities CAPABILITY_IAM \
  --config-file "$PWD/samconfig.coach.toml"
```

Supply `NetworkStackExportPrefix` (default `ka4-today`) and the existing PostgreSQL password
at the prompts. `PostgresPassword` is a `NoEcho` parameter. Keep credentials out of tracked files;
`samconfig.coach.toml` is ignored. The stack output `CoachApiUrl` gives the new API base URL.

The old bot template owns two coach log groups even though its coach functions are disabled.
Before first creating the coach stack, update the bot stack with the cleaned template so it
releases those names; that update deletes the old coach logs. Then create the coach stack.
These are operator steps only; no deployment is part of this change.

### One-time setup:

```bash
sam build
sam deploy
```

You will be prompted to enter your environment variables. These are saved to `samconfig.toml`.

### Or deploy manually:

```bash
sam deploy \
  --stack-name ka4-today-bot \
  --region eu-central-1 \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    NetworkStackExportPrefix=ka4-today
    
    
aws cloudformation deploy \
  --template-file stack/network-postgres-nat.yaml \
  --stack-name ka4-today \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    EnableInstanceSchedule=false \
    NamePrefix=ka4-today    
```

## ☁️ Delete all from AWS

```bash
aws cloudformation delete-stack --stack-name ka4-today-bot
```

---

## 🛠️ Environment Requirements

- Node.js 26.x
- AWS CLI + AWS SAM CLI
- AWS account with permissions to:
  - Deploy Lambda functions
  - Manage API Gateway (HTTP API)
  - Create IAM roles
- Telegram bot with webhook access (set via `setWebhook` API)
- OpenAI Responses API access

---

## License
All Rights Reserved.
© [2025] [Vitalii Kyrychenko]

This code and associated content may not be copied, modified, or distributed without explicit written permission.
This project is intended as a personal exploration and demonstration only.
