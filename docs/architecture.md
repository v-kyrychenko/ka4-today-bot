# Module boundaries

- `src/modules/coach` owns the Coach REST API, its request and response models, authorization, and workflows.
  `src/modules/telegram` owns bot routes, conversations, and message rendering. Neither module imports the
  other, directly or through a shared dependency. They do not call each other's APIs or internal services.
- Both modules share PostgreSQL through `src/infrastructure/persistence/postgres`. Database connectivity,
  Drizzle tables, and reusable persistence mappings live there. Shared mappings must not depend on either
  product module. Queries and mappers specific to one module must not be consumed by the other.
- `src/shared/domain` contains domain contracts used by both modules, such as client and workout statuses,
  planned-exercise fields, and localized exercise content. It has no dependency on either product module.
  Keep Coach REST validation and Telegram-specific rules with their respective modules.
- Daily Workout reads the linked client's session and plan through its Telegram repository, reusing the
  shared exercise mappings. The legacy `/log_workout` and `/end_workout` commands are silent no-ops;
  the legacy workout-logging conversation is not registered.
