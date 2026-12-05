# KA4 Today — Domain Glossary

**Version:** 2.0 (Concept)

## 1. Purpose

Define a consistent domain language for KA4 Today, covering systematic physical development, recurring workout scheduling, individual workout execution, and exercise performance tracking.

The glossary reflects the current conceptual design. It records domain decisions rather than imposing restrictions on future design changes. It does not define a physical database schema or API contract.

## 2. Semantic Boundaries

Training, Workout, and Exercise describe different levels of the same domain, not competing product or architecture approaches.

| Concept | Scope | Responsibility |
| --- | --- | --- |
| Training | Ongoing process | Systematic physical development, preparation, consistency, and progress. |
| Workout | Individual activity | Organization, planning, execution, and recording of a specific physical activity session. |
| Exercise | Individual movement | A prescribed or performed physical exercise within a workout. |

**Training** is the process. **Workout** is an individual activity within that process. **Exercise** is a unit of physical activity within a workout.

KA4 Today supports both long-term training management and individual workout execution. Choosing workout terminology for scheduling and session entities does not limit the product to workout tracking.

## 3. Recommended Terminology

| Training | Workout | Exercise |
| --- | --- | --- |
| Training Program | Workout Schedule | Exercise Catalog |
| Training Goals | Workout Session | Planned Exercise |
| Training Level | Workout Plan | Performed Exercise |
| Training Progress | Workout Results | Exercise Performance |
| Training Frequency | Workout History | |
| | Workout Duration | |
| | Workout Completion | |

These are project-specific naming conventions. The terms Training and Workout may overlap in everyday English.

## 4. Core Domain Concepts

| Term | Definition |
| --- | --- |
| `WorkoutSchedule` | An individual recurring rule used to generate workout sessions for a client. |
| `WorkoutSession` | A concrete workout occurrence that owns its scheduling, execution lifecycle, and general coach observations. |
| `PlannedExercise` | An exercise prescribed for a workout session, including target performance parameters. |
| `PerformedExercise` | An exercise actually performed during a workout session, including recorded performance parameters. |
| `Exercise` | A reference definition of a physical exercise in the exercise catalog. |

### 4.1. Workout Schedule

A recurring definition of when a client should work out. Each rule specifies a weekday, local start time, and descriptive tags.

Example:

| Weekday | Start Time | Tags |
| --- | --- | --- |
| Monday | 09:00 | Legs, Strength |
| Wednesday | 09:00 | Chest, Triceps |
| Friday | 10:00 | Stretching |

Each row represents an independent recurring rule. The collection of rules represents the client's weekly schedule. No separate schedule header or `TrainingDay` concept is required.

A schedule defines recurrence, not a concrete occurrence or exercise prescription.

### 4.2. Workout Session

A concrete workout occurrence, generated from a recurring schedule or created independently.

A workout session owns its client and coach context, scheduled time when applicable, descriptive tags, lifecycle status, actual timing when available, and general coach notes.

A session may contain planned exercises, performed exercises, both, or neither. Scheduling and execution are stages of the same session lifecycle; they do not require separate `TrainingSession` and `WorkoutSession` entities.

### 4.3. Planned Exercise

An individual exercise prescribed for a specific workout session. It defines the exercise reference, position, target sets, target repetitions, optional target weight, and optional coach instructions or notes.

Planned exercises describe intention and must remain independent of actual performance.

### 4.4. Performed Exercise

An individual exercise actually performed during a workout session. It records the number of sets, repetitions per set, optional weight, and optional coach observations.

The current model records exercise-level performance rather than individual sets. It does not require a `PerformedSet` entity and does not preserve variations between individual sets.

Performed exercises can differ from planned exercises. Clients may skip, substitute, or add exercises. Recording an exercise without a catalog match is supported conceptually by retaining its description.

### 4.5. Exercise Catalog

A reference collection of exercise definitions used for prescription and performance recording. An exercise definition is distinct from its planned or performed occurrence.

## 5. Derived Concepts

| Term | Definition |
| --- | --- |
| Workout Plan | The collection of planned exercises associated with a workout session. |
| Workout Results | The recorded performance of a workout session, including performed exercises and relevant observations. |
| Workout History | A historical view of completed workout sessions and their recorded performance. |
| Training Progress | Changes in a client's physical performance and consistency over time, assessed using recorded workout data. |

Workout Plan and Workout Results remain valid business and user-facing concepts, but do not require independent entities or intermediate containers in the current model. General coach notes belong to the workout session; exercise-specific notes belong to the corresponding planned or performed exercise.

## 6. Conceptual Relationships and Workflows

A recurring `WorkoutSchedule` generates concrete `WorkoutSession` occurrences. Each session can have its own planned and performed exercises, independently of the originating schedule and of each other.

### Conceptual domain model

```mermaid
flowchart TD
    T["Training<br/>Continuous development process"]
    WS["WorkoutSchedule<br/>Recurring definition"]
    W["WorkoutSession<br/>Individual workout occurrence"]
    PE["PlannedExercise<br/>Intended performance"]
    AE["PerformedExercise<br/>Actual performance"]

    T -->|Organized through| WS
    WS -->|Generates| W
    W -->|Prescribes| PE
    W -->|Records| AE
```

The diagram describes conceptual responsibilities, not mandatory dependencies. A workout session may also be created independently of a recurring schedule.

Supported workflows:

- **Recurring workout:** configure recurrence, generate a session, optionally prescribe exercises, and record actual performance.
- **Independently scheduled workout:** create a date-specific session without a recurring rule and optionally prescribe exercises.
- **Unplanned workout:** start a session independently and record performed exercises without a prior schedule or prescription.

A schedule is not evidence of attendance or completion. Actual performance must not overwrite the prescribed exercise parameters.

### Session lifecycle

Conceptual states include Scheduled, In Progress, Completed, Cancelled, and Missed. A session may begin independently without passing through Scheduled. A scheduled time passing does not by itself establish completion or a missed workout.

### Recurrence and historical consistency

Generated sessions retain their own scheduled time and tags. Subsequent changes to recurring rules must not silently rewrite historical session data. Generation should be idempotent for the same recurring occurrence.

Generation horizon, timezone policy, rescheduling, and reconciliation of future occurrences remain implementation decisions.

## 7. Potential Model Evolution

The current model can support recurring workout organization, individual exercise prescription, performance recording, and progress analysis without introducing a long-term program entity.

If future requirements introduce long-term preparation programs, periodization, or training cycles, a `TrainingProgram` may be introduced as a higher-level concept that organizes workout schedules and their relationship to training goals.

```mermaid
flowchart TD
    TP["TrainingProgram<br/>Long-term development strategy"]
    WS["WorkoutSchedule<br/>Recurring definition"]
    W["WorkoutSession<br/>Individual workout occurrence"]
    PE["PlannedExercise"]
    AE["PerformedExercise"]

    TP -.->|Defines| WS
    WS -->|Generates| W
    W -->|Prescribes| PE
    W -->|Records| AE
```

The dashed relationship represents a possible future extension, not a current domain requirement.

### Conceptual entity relationships

The following simplified ERD illustrates domain relationships and cardinalities only. It does not define database columns or a physical schema. `TRAINING_PROGRAM` represents an optional future extension.

```mermaid
erDiagram
    TRAINING_PROGRAM o|--o{ WORKOUT_SCHEDULE : defines
    WORKOUT_SCHEDULE o|--o{ WORKOUT_SESSION : generates
    WORKOUT_SESSION ||--o{ PLANNED_EXERCISE : contains
    WORKOUT_SESSION ||--o{ PERFORMED_EXERCISE : records
    DICT_EXERCISE ||--o{ PLANNED_EXERCISE : references
    DICT_EXERCISE o|--o{ PERFORMED_EXERCISE : references
```


The conceptual hierarchy would be:

1. **Training Program:** defines the long-term preparation context.
2. **Workout Schedule:** defines recurring workout rules within that context.
3. **Workout Session:** represents a concrete occurrence.
4. **Planned Exercise / Performed Exercise:** represent prescribed and actual exercise activity.

`TrainingProgram` is a possible future extension, not a requirement of Version 2.0. Existing schedules and sessions do not depend on a training program.

## 8. Design Principles

- Use Training for the broader process of physical development and Workout for individual activity organization and execution.
- Separate recurring definitions from concrete workout occurrences.
- Use `WorkoutSession` as the single lifecycle owner for a workout occurrence.
- Keep planned and performed exercises independent.
- Record performance at exercise level rather than individual set level.
- Allow independent workouts without a recurring rule or prescription.
- Use descriptive tags rather than a single training focus.
- Keep general coach observations at session level and exercise-specific observations at exercise level.
- Preserve historical performance and distinguish it from planned activity.
- Introduce additional domain entities only when they have a distinct business responsibility or lifecycle.

## 9. Version 2.0 Summary

| Concept | Responsibility | Key Question |
| --- | --- | --- |
| `WorkoutSchedule` | Recurrence | When does the workout recur? |
| `WorkoutSession` | Occurrence and lifecycle | When does the workout take place, and what is its status? |
| `PlannedExercise` | Prescription | What should be performed? |
| `PerformedExercise` | Performance | What was actually performed? |

Version 2.0 replaces the previous `TrainingSchedule` and `TrainingSession` terminology with `WorkoutSchedule` and `WorkoutSession`, removes independent workout-plan and per-set entities, and retains workout plans and results as conceptual views of the session's exercise collections.
