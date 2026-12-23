# Food Diary MVP

Linked active Telegram clients start `/log_food` in a private chat and submit one photo with an optional caption describing portions or ingredients.
The bot downloads a
bounded JPEG in memory, sends it to the existing OpenAI Responses API with the configured dictionary prompt,
shows an approximate nutrition estimate, and waits for a confirmation tied to the active conversation ID.
The photo and its URL are not stored in the application. Telegram and OpenAI have their own data-retention
policies. The confirmation preview is excluded from message logging.

The shared `food_log` table contains the client, Kyiv-local photo time, description, approximate kcal and
whole grams of protein, fat and carbohydrates, and the optional original client comment. It is indexed
by client and time for future reporting.
The confirmation transaction locks the conversation, re-checks the current linked client and inserts
using a unique source-message key before completing the conversation. Cancel and expiry never insert a food log.

## Database setup

Review and apply [setup.sql](setup.sql) manually to the target database before deployment. It creates the
table/index and seeds the bilingual/trilingual prompt dictionary with a strict structured-output format.
It adds the nullable comment column and appends caption instructions to existing food prompt translations without overwriting model
configuration. The configured model must support image input and
structured output. The Telegram file URL is never forwarded to the analysis provider.
The seeded model is GPT-6 Luna with low reasoning effort; the default API model is Luna with no reasoning
unless configured.

`/cancel` abandons the draft; a new command starts a new entry. Photos outside an active food conversation
do not start food logging. Images inside an already-confirmed or expired draft cannot save a meal.

Coach API, UI, weekly reports, photo retention and dietary advice are outside this feature.
