# Coach API

## Authentication

Send a Cognito access token as `Authorization: Bearer <token>`. The token subject must be linked
to a coach in PostgreSQL.

For SAM local requests, set `LOCAL_AUTH_SUB` in `.env` to the subject of a coach linked in the
local database and [start the coach API](../README.md#-running-locally). Set `BASE_URL` to the local
API URL printed by the runner.

## Workouts

### List workouts

`GET /v1/workouts` lists the authenticated coach's workouts. Use `order=asc` (the default) for
earliest first or `order=desc` for latest first. Workouts with the same `scheduledAt` are sorted by ID
in the same direction. Sorting runs before zero-based `page` and `size` pagination. The response is a
JSON array, and `X-Total-Count` reports the number of matching workouts before pagination.
Values other than `asc` and `desc` return `400`.

Use `from` alone for workouts from midnight on that date onward. Use `to` alone for workouts
through midnight at the start of the following day, including that exact time. With both dates,
the range covers the requested calendar days. With neither date, the API returns today's workouts
in `Europe/Kyiv`.

```http
GET /v1/workouts?clientId=12233728&from=2026-11-28&to=2026-12-27&order=desc&page=0&size=20
```

### Get a workout

`GET /v1/workouts/221?lang=uk` returns `planed` and `performed` arrays with the same item fields.
Each item has `position`, `sets`, `reps`, `weight`, and `coachNotes`. The nested `exercise` object has
`id` (the coach exercise ID), `name`, `instructions`, `images`, and `videoUrl`. Planned exercises
keep their saved positions. Performed exercises are numbered from 1 in result row ID order,
including repeated and unplanned exercises.
Both arrays use `lang=uk` by default, with English fallback. Use `lang=en` for English.

Example item from either array

```json
{
  "position": 1,
  "sets": 4,
  "reps": 6,
  "weight": 40,
  "coachNotes": null,
  "exercise": {
    "id": 1,
    "name": "Жим штанги лежачи середнім хватом",
    "instructions": [],
    "images": [],
    "videoUrl": "https://www.youtube.com/watch?v=wpMyPMjGHvI"
  }
}
```

### Save a workout plan or results

Both writes accept a top-level `coachNotes` and an `exercises` array. Each exercise takes a coach
exercise `id`, a unique positive `position`, `sets`, `reps`, and optional `weight` and `coachNotes`.

`PUT /v1/workouts/{workoutId}/plan` replaces the prescribed exercises and workout note on a
`NEW` or `PLANNED` workout. It requires at least one exercise with positive sets and reps and
returns `200` with `workoutId`, `status: "PLANNED"`, `coachNotes`, and `exercises`.

`PUT /v1/workouts/{workoutId}/results` records actuals for a `PLANNED` workout, including future
workouts. It accepts any subset of the prescribed exercises (including an empty array), up to each
exercise's occurrence count in the plan. Sets and reps can be zero. It appends a nonblank workout
note and completes the workout in the same transaction. The `200` response contains `workoutId`,
`status: "COMPLETED"`, the combined `coachNotes`, and `performed` ordered by the submitted positions
and numbered consecutively from 1. Use GET to read the results after saving. Repeated submissions
and workouts with existing results return `409`.

For the local request below, replace `221` with a `PLANNED` workout owned by the local coach.
Use the [sample event](examples/workout-results-event.json) and replace its example exercise `id`
(`1`) with a coach exercise ID from `planed[].exercise.id` in that workout's GET response.

```bash
jq -r '.body' docs/examples/workout-results-event.json |
  curl -X PUT "$BASE_URL/v1/workouts/221/results" -H 'Content-Type: application/json' --data-binary @-
```
