# Coach API

Endpoint contracts and authentication for `stack/coach-api.yaml`.

## Clients

All four routes use the Cognito access token to identify the coach. Missing or invalid credentials
return `401`. A subject without a linked coach receives `403`. The old `/coaches/{id}/clients`
routes have been removed.

| Request | Success |
| --- | --- |
| `GET /v1/clients?page=0&size=20` | `200` with a client array and the full count in `X-Total-Count` |
| `GET /v1/clients/7` | `200` with client 7 |
| `POST /v1/clients` | `201` with the created client |
| `PUT /v1/clients/7` | `200` with the updated client |

For detail and update, `clientId` must be a positive integer. Both return `404` if the client
is missing or belongs to another coach. Invalid IDs, invalid bodies and unknown body fields
(including `coachId`) return `400`.

Example `POST /v1/clients` body with all required fields

```json
{
  "firstName": "Тарас",
  "lastName": "Коваль",
  "phone": "+380501234567"
}
```

Names and phone must be nonblank. Optional fields are `status` (defaults to `ACTIVE`),
`birthday`, `goals`, `notes`, `gender`, `fitnessLevel`, `height`, `initialWeight` and `key`.
Height is measured in centimetres (50–250). An initial weight in kilograms (1–500, up to one
decimal place) creates a dated `WEIGHT` entry in `body_measurement_log` in the same transaction.
For example, adding `"height": 182, "initialWeight": 82.5` stores a height of 182 cm on the
profile and a first measurement of 82.5 kg. Omitting the weight or sending `null` skips the measurement.

To deduplicate a create request, include a UUID such as `"key": "5f2b5a6d-0ee2-4f35-93d3-9d65e21b0727"`
and reuse it on retries. A key already used by any client returns `409` with
`{"message":"Client key already exists","code":"CLIENT_KEY_CONFLICT"}`. An invalid or null key returns `400`.
Omitting `key` generates a new UUID per create. Client responses include the stored `key`.

A PUT accepts at least one profile field and preserves omitted fields. Sending `initialWeight` on
update returns `400`, as does sending `key`. This example changes the status and clears the height.

```json
{"status": "ONLINE", "height": null}
```

Client responses include `height` as a number or `null` and `birthday` as a date or `null`.
Existing clients may have a null phone. Client responses omit `initialWeight` and `lang`.
Consumers that require a `lang` key must update their response decoder. Sending `lang` on create
or update returns `400`. Telegram language is stored in `tg_user.lang`.

Run the [preparation migration](migrations/client-profile-prepare.sql) before releasing the API.
Run the [language cleanup](migrations/client-profile-remove-lang.sql) once the previous version is retired.
Run the [client key migration](migrations/client-key.sql) before releasing the API with UUID keys.

Client responses return `createdAt` and non-null
`lastActivity` as UTC ISO 8601 strings, for example `2026-12-04T08:15:30.123Z`.
CORS configuration remains absent.
The disabled Telegram Mini App is not included.

## GET /v1/exercises

`GET /v1/exercises` searches the authenticated coach's exercise catalog and requires a Cognito access token linked to a coach,
using the same Gateway authorizer and `withAuthenticatedCoach` guard as the workout routes. It returns `401`
for missing/invalid authentication and `403` when the authenticated subject has no linked coach.
Results are restricted to that coach's `coach_exercise` rows; caller-supplied coach IDs cannot override ownership.

Query parameters are `q` (required, nonblank), zero-based `page` (default `0`), `size` (default `20`, max `100`),
and optional `lang=en|uk`. Search matches both English and Ukrainian names independently of display language.
Responses default to Ukrainian through `DEFAULT_LANG`, with English fallback. The body is a raw exercise array;
`X-Total-Count` contains the full matching count, including for empty pages. Results include `systemExerciseId`
and `videoUrl`. See [coach exercise catalogs](../features/coach-exercises/README.md) for the SQL migration.

For SAM local, run the coach API with `LOCAL_AUTH_SUB` linked to a coach in `.env`, then request:

```bash
curl -i --get --data-urlencode 'q=жим' 'http://127.0.0.1:3000/v1/exercises?page=0&size=20'
```

Restart `npm run local-api -- HttpApiClients` after adding the route or changing `.env` so SAM rebuilds the template
and loads the fixture for `HttpApiExerciseRoutes`. SAM local uses the fixture rather than verifying Bearer tokens;
production requires the Gateway JWT authorizer.

## GET /v1/workouts

`GET /v1/workouts` returns a raw array of the authenticated coach's sessions and an
`X-Total-Count` header containing the matching total before pagination. Query parameters:

- `from` and `to`: inclusive `YYYY-MM-DD` dates. Equal dates select a single day. If only one
  bound is supplied, both use that date; if neither is supplied, both use today in `APP_TIMEZONE`.
- `status`: optional comma-separated session statuses. Omit it to include all statuses. Allowed values are
  `NEW`, `PLANNED`, `IN_PROGRESS`, `PENDING`, `COMPLETED`, and `CANCELLED`.
- `clientId`: optional positive client ID. Missing or other-coach clients produce an empty list.
- `page` and `size`: zero-based pagination, default page `0`, size `20`, maximum size `100`.

For example: `/v1/workouts?from=2026-11-28&to=2026-11-28&status=PENDING,NEW&clientId=1&page=0&size=20`.
Use `from`/`to` rather than a `date` parameter. Invalid filters and reversed ranges return `400`.
Sessions are ordered by scheduled time, then ID, ascending. Each item contains `id`,
`workoutScheduleId` (nullable), `coachId`, `clientId`, `scheduledAt`, `status`, `coachNotes`
(nullable), `tags`, and `client` containing only `id`, `coachId`, `firstName`, `lastName`, and `status`.
`scheduledAt` includes the application timezone's offset, for example `2026-11-28T08:30:00+02:00`.
Authentication follows the existing workout routes (`401` for missing/invalid authentication,
`403` for a subject without a linked coach).

## GET /v1/workouts/{workoutId}

Returns one workout owned by the authenticated coach, for any status or scheduled date. The body is a
workout list item with two additional arrays, without pagination or `X-Total-Count`:

- `exercises`: planned exercises in ascending `position`, in the same format returned by `PUT /plan`.
- `performedExercises`: actual results ordered by the result row ID, including unplanned or repeated
  exercises. Each entry contains the coach exercise ID (`id`), actual `sets`, `reps`, nullable `weight`
  and nullable `coachNotes`. Results are returned whenever present, independently of workout status.

Each array is empty when its respective records are absent. A workout can still be read after its schedule
is removed, with `workoutScheduleId` set to `null`. The API reads existing result rows; it does not create
or modify them or match legacy Telegram logs by date.

For example, `GET /v1/workouts/9` returns `200` with:

```json
{
  "id": 9,
  "workoutScheduleId": null,
  "coachId": 42,
  "clientId": 7,
  "scheduledAt": "2026-11-28T08:30:00+02:00",
  "status": "COMPLETED",
  "coachNotes": null,
  "tags": ["chest"],
  "client": {"id": 7, "coachId": 42, "firstName": "Test", "lastName": "Client", "status": "ACTIVE"},
  "exercises": [{"id": 10, "position": 1, "sets": 3, "reps": 8, "weight": 45.5, "coachNotes": null}],
  "performedExercises": [{"id": 10, "sets": 3, "reps": 7, "weight": 42.5, "coachNotes": "Reduced weight"}]
}
```

`workoutId` must be a positive safe integer (`400` otherwise). Missing or invalid authentication returns
`401`; an authenticated subject without a linked coach returns `403`. A missing workout, a workout owned by
another coach, or a workout whose client belongs to another coach all return the same `404`.

Database prerequisite: the `performed_exercise` table must exist before deploying this route.
See [performed exercise setup](../features/workout-results/setup.sql). If an existing database uses the
diagram's old misspelling `performed_exersise`, rename that table instead of creating an empty second table.

## PUT /v1/workouts/{workoutId}/plan

Replaces the complete plan for a workout owned by the authenticated coach. Only `NEW` and `PLANNED`
workouts are editable. Saving exercises, workout notes, and status `PLANNED` happens in one transaction.
The workout's client and all referenced exercises must also belong to that coach.

```json
{
  "coachNotes": "do your best",
  "exercises": [
    {"id": 1, "position": 1, "sets": 3, "reps": 10, "weight": 90, "coachNotes": "do your best"},
    {"id": 10, "position": 2, "sets": 4, "reps": 12, "weight": 45.5}
  ]
}
```

Exercise `id` is a **coach exercise ID** returned by `GET /v1/exercises`, not a dictionary ID or a
planned-exercise row ID. The exercises array must be nonempty. Positions, sets, and reps are positive
32-bit integers; positions must be unique, but need not be contiguous. The same exercise may appear
at different positions. IDs must be positive safe integers. Weight is an optional nullable nonnegative
number; zero and decimal weights are accepted. Workout/exercise notes are optional nullable strings.
Omitted notes and weights become `null`, clearing previous values. Unknown fields, including `rest`,
are rejected. Exercises omitted from the replacement are removed.

Returns `200` with the saved plan, ordered by position:

```json
{
  "workoutId": 9,
  "status": "PLANNED",
  "coachNotes": "do your best",
  "exercises": [
    {"id": 1, "position": 1, "sets": 3, "reps": 10, "weight": 90, "coachNotes": "do your best"},
    {"id": 10, "position": 2, "sets": 4, "reps": 12, "weight": 45.5, "coachNotes": null}
  ]
}
```

Authentication uses the existing coach guard (`401`/`403`). Missing or other-coach workouts/clients
return `404`. Invalid input or missing/other-coach exercises return `400`. Other workout statuses
return `409` with code `WORKOUT_PLAN_NOT_EDITABLE`. Failed saves roll back the complete replacement.
Concurrent saves serialize on the workout row; the last successful save replaces the preceding plan.

## GET /v1/clients/{clientId}/schedule

Returns `200` with the client's recurring weekly schedule as a raw array, ordered by schedule ID.
Each entry has `id`, `clientId`, `dayOfWeek`, `startTime` (`HH:mm`), and `tags`, as in the PUT response below.
An owned client with no scheduled weekdays returns `[]`. Missing or other-coach clients return `404`.
An invalid client ID returns `400`, missing or invalid authentication returns `401`, and an authenticated
subject without a linked coach returns `403`.

## PUT /v1/clients/{clientId}/schedule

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
[workout migrations](../features/workouts/migrations/). Apply them separately after reviewing the destructive replacement
and the legacy Telegram cutover requirements in [workout database documentation](../features/workouts/README.md).

New schedules immediately generate sessions. Time or tag changes replan only future `NEW` sessions;
removing a weekday deletes its future `NEW` sessions and detaches its preserved sessions. A weekday
move is removal plus creation. Protected sessions keep exercises and notes, with no automatic transfer.
Schedule replacement and replanning run in one transaction; identical entries leave sessions unchanged.

## Session generation

`GenerateWorkoutSessions` extends the horizon daily at **08:00 Europe/Kyiv**. Set `WORKOUT_GENERATION_HORIZON_DAYS` (default `14`) in the runtime environment. It must be
a positive integer. All date calculations use `APP_TIMEZONE`; `scheduled_at` stores local wall-clock
timestamps, including during daylight saving changes. The window starts strictly after now and ends
at the end of the local date today + horizon days. Each schedule uses its latest linked session to
generate only later future occurrences; missed executions restore the horizon without historical
backfill or internal-gap repair. Inserts use the unique schedule/start pair to suppress duplicates.

## POST /v1/workouts/generate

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


## Testing authenticated clients locally

`GET /v1/clients` resolves its coach using a Cognito subject. Prepare PostgreSQL manually:
use [create-coach.sql](../features/coach-auth/create-coach.sql) for a new coach table, or follow
[link-existing-coach.sql](../features/coach-auth/link-existing-coach.sql) for an existing table.
For existing rows, backfill actual Cognito subjects before enforcing `NOT NULL`; preserve coach IDs.
No SQL is applied automatically.

Set `LOCAL_AUTH_SUB=<subject-linked-to-your-test-coach>` in `.env`. Ensure the test coach's
`sub` equals that value and its numeric `id` matches the test clients' `coach_id`.
Start Docker or Finch, then run:

```bash
npm run local-api -- HttpApiClients
curl -i 'http://127.0.0.1:3000/v1/clients?page=0&size=10'
```

Run curl in a second terminal. Expect `200` with only the linked coach's clients, or an empty
array if that coach has none. Restart the runner after changing `.env`: an unknown subject
returns `403`; removing `LOCAL_AUTH_SUB` returns `401`.

`GET /v1/clients` returns a raw JSON array with the full coach-filtered count in `X-Total-Count`,
including on empty pages. Pagination uses zero-based `page` (default `0`) and `size` (default `20`, max `100`),
matching the iOS pagination contract. There is no `items` or `pagination` response wrapper.
Client payloads keep the backend's numeric IDs, `firstName`/`lastName`, and existing status values.
All client endpoints also return `gender`, `phone`, and `fitnessLevel`. Create/update accept these camelCase
fields: omitted gender defaults to `UNKNOWN` on create; phone and fitnessLevel default to null.
Updates preserve omitted fields; explicit null clears phone/fitnessLevel. Gender is non-null and nonblank.
Accepted genders are `male`, `female`, and `other`; fitness levels are `beginner`, `intermediate`,
and `advanced`. Phone values allow up to 50 characters. The database must already contain
the supplied client columns and coach foreign key; no database changes are applied automatically.

This fixed identity is enabled only by SAM's `AWS_SAM_LOCAL=true`; no Bearer token is required locally.
It tests coach lookup and client filtering, not Cognito signature/expiry validation. In AWS, the handler
ignores `LOCAL_AUTH_SUB`, requires Gateway JWT claims with `token_use=access`, and returns `403` if no coach
is linked. The Gateway authorizer uses SAM parameters `CognitoUserPoolId` and `CognitoClientId`
(the pool must be in the stack's region). Those parameters are for AWS configuration and are not needed
for the local identity fixture. A separately deployed Gateway must be tested with real access tokens,
including missing, expired, wrong-pool, wrong-client, and ID tokens. Never put tokens in committed files.
