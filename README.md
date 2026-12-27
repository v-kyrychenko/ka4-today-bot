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
the client, exercise, and workout route functions in `scripts/genEnvJson.mjs`.
If a new API route function is added in `stack/coach-api.yaml`,
update that alias mapping as well so `sam local start-api` receives env vars for the new function.

### Authenticated API setup

See [Coach API documentation](docs/api/coach.md#testing-authenticated-clients-locally) for local
authentication setup and request examples.

### List workouts

`GET /v1/workouts` lists the authenticated coach's workouts. Use `order=asc` (the default) for
earliest first or `order=desc` for latest first. Workouts with the same `scheduledAt` are sorted by ID
in the same direction. Sorting runs before zero-based `page` and `size` pagination. The response is a
JSON array, and `X-Total-Count` reports the number of matching workouts before pagination.
Values other than `asc` and `desc` return `400`.

```http
GET /v1/workouts?clientId=12233728&from=2026-11-28&to=2026-12-27&order=desc&page=0&size=20
```

### Get a workout

`GET /v1/workouts/221?lang=uk` returns `planed` and `performed` arrays with the same item fields.
Each item has `id` (the coach exercise ID), `position`, `sets`, `reps`, `weight`, `coachNotes`, `name`,
`instructions`, `images`, and `videoUrl`. Planned exercises keep their saved positions. Performed
exercises are numbered from 1 in result row ID order, including repeated and unplanned exercises.
Both arrays use `lang=uk` by default, with English fallback. Use `lang=en` for English.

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
client and workout Lambdas, the daily session generator, and their log groups.
See [Coach API documentation](docs/api/coach.md) for endpoint contracts, authentication, and local
verification, and [workout database documentation](docs/features/workouts/README.md) for migrations
and the legacy Telegram cutover boundary.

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
