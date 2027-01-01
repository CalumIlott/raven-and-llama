# Raven & Llama Learning

A family-friendly learning platform with Maths World activities including Number Builder and Fraction Pizza, a Science Lab with planet ordering, plant life-cycle sequencing, safe Virtual Laboratory simulations, and Science Explorers missions, Maths Masters including Australian-currency shopkeeper practice, Times Tables practice, Spell It with parent-managed weekly spelling lists, arcade activities, printable certificates, and optional username/password accounts. Guests can play without registering; guest progress is temporary and is discarded when the visit ends. Signed-in progress is private to that account and syncs across devices through Cloudflare D1.

## Run Locally

Requires Node.js 22.5 or newer.

```powershell
npm start
```

`npm start` builds the self-hosted Tailwind stylesheet and browser assets before launching the server. Run `npm run build` after changing Tailwind classes or client assets. Commit the generated `public/css/tailwind.css` and `public/js/vendor/confetti.js` so Worker deployments do not depend on runtime asset CDNs. Static responses revalidate on use, so asset URLs do not need manual cache-version query parameters.

Open http://localhost:8080. Local accounts and progress are stored transactionally in the gitignored `data/accounts.sqlite`. Existing `data/accounts.json` files are imported once on startup and retained unchanged as a backup. Use Node.js 22.5 or newer for the built-in SQLite driver. To use a different port, set `PORT` before starting the server.

Alternatively, run `docker compose up -d --build` and open http://localhost:8080, or use `start-server.bat` on Windows.

## Tests

Install dependencies, install the Playwright Chromium browser once, then run generated-asset verification, unit, HTTP integration, Worker-bundle, browser, and dependency checks:

```bash
npm ci
npx playwright install chromium
npm run test:css
npm test
npm run audit
```

The tests cover password/session handling, account isolation, cross-context progress sync, curriculum logic, server/API behavior, module navigation including Maths World, Number Builder, Fraction Pizza, and the refresh-safe Science Lab route, training and exam flows, all seven Maths Masters arcades, Times Tables quizzes, Solar System ordering, plant life-cycle sequencing, and safe Virtual Laboratory simulations by keyboard, touch, and drag-and-drop, progress/trophy views, and keyboard/mobile accessibility. Browser tests use an isolated account store. Run `npm run test:css`, `npm run test:unit`, `npm run test:integration`, `npm run test:worker`, `npm run test:e2e`, or `npm run audit` to run one check. GitHub Actions verifies committed assets, runs unit/integration checks on Node.js 22, 24, and 26, validates the Worker bundle, runs desktop and mobile Chromium E2E, and audits dependencies for pull requests targeting `main`. See [tests/README.md](tests/README.md) for coverage details.

## Documentation

Comprehensive project documentation is available in the [`docs/`](docs/) directory:

- [System Architecture](docs/ARCHITECTURE.md): Runtime lifecycles, single-page structure, ActivityEngine, authentication, SQLite/D1 database schema, and security boundaries.
- [Subjects & Activities Guide](docs/SUBJECTS_AND_ACTIVITIES.md): Full catalogue of all 8 subject hubs, learning activities, question bank sizes, procedural generators, and finite-set status.
- [Roadmap & Pedagogical Opportunities](docs/ROADMAP_AND_OPPORTUNITIES.md): Benchmark comparisons (IXL, Prodigy, Khan Kids, Brilliant), interactive manipulative concepts beyond quizzes, UX review, and prioritized sub-sessions.
- [Multi-Stage Strategic Plan](docs/MULTI_STAGE_ROADMAP_AND_PROPOSALS.md): Master 6-stage implementation blueprint covering bug fixes, content expansion, Parent Dashboard, recommendations, tactile manipulatives, discovery sandboxes, and long-term research.

## Project Layout

```text
docs/                      System architecture, activity guides, and roadmap
public/index.html          App shell and static site root
public/js/shared/          App shell, accounts, audio, and shared renderers
public/js/home/            Home page view
public/js/learning/        Learning Centre view
public/js/games/           Games Hub and Critter Catch routes
public/js/mathmasters/     Curriculum, question generators, Maths World, dojo views, and arcade/game engines
public/js/science/         Science Lab and Science Explorers activities
public/js/timetables/      Times Tables practice and arcade views
public/css/                Application styles
public/js/vendor/          Self-hosted browser libraries
public/assets/             Brand assets
tailwind.config.js         Static Tailwind source scanning and theme
tailwind.input.css         Tailwind build entry point
scripts/                   Asset copying and generated-file verification
server.js                  Static server and account API
worker.js                  Cloudflare Worker API/static-assets entry point
wrangler.jsonc              Worker build and static-assets configuration
lib/                        Shared auth handler, stores, and D1 adapter
migrations/                 Cloudflare D1 schema migrations
tests/unit/                Curriculum, generator, account, and storage tests
tests/integration/         Isolated server and API tests
tests/e2e/                 Playwright browser workflow tests
playwright.config.js        Chromium runner and local server configuration
.github/workflows/ci.yml   Pull request checks
data/                      Local SQLite account storage and legacy JSON backup (gitignored)
```

## Cloudflare Workers Setup

The repository is configured for Cloudflare Workers Builds with static assets in `public/`. Production uses the `raven-llama-accounts` D1 database; public Worker Previews use the separate `raven-llama-accounts-preview` database so preview accounts and progress cannot access production data. Guests can still play without either binding, but registration and cross-device saving are unavailable.

1. Create both D1 databases with `npx wrangler d1 create raven-llama-accounts` and `npx wrangler d1 create raven-llama-accounts-preview`.
2. Set the corresponding database IDs in `wrangler.jsonc` and `wrangler.preview-migrations.jsonc`. The production binding is top-level; the Preview binding belongs under `previews.d1_databases` and must never point to the production database.
3. Apply the schema to both databases with `npx wrangler d1 migrations apply raven-llama-accounts --remote` and `npx wrangler d1 migrations apply raven-llama-accounts-preview --remote --config wrangler.preview-migrations.jsonc`.
4. Keep the Workers Builds Preview deploy command as `npx wrangler preview`; it requires the Preview-safe D1 binding above.

Accounts are stored in D1 in production. Passwords are PBKDF2-hashed; browser sessions use HttpOnly, SameSite cookies; progress endpoints resolve the account from the session and never expose an account list. Signed-in users can choose a global school year, optional Maths, Science, and English year overrides, sound effects, spoken-audio speed, and dyslexia-friendly typography in account settings; these profile preferences sync across browsers. Spoken-audio speed is stored as a multiplier from 0.75 to 1.25 and applies to spoken hints and spelling pronunciations. Dyslexia-friendly typography uses a sans serif typeface with increased letter spacing and line height. Practice timing accepts `standard` (default) or `relaxed`. Relaxed disables question countdowns in shared quiz practice and MathMasters training; belt exams and speed challenges retain their timers. Guest preferences remain in memory for the visit only. Parent-managed spelling lists sync as part of the authenticated learner profile and are never saved for guests; each account can keep up to ten lists, with up to 50 words per list and 100 characters per word. Profiles store the numeric `schoolYear` (Foundation is `0`, through Year 12) and a `subjectYears` object keyed by `maths`, `science`, and `english`; subjects without an override inherit the global year. Tiered activities use the effective subject year to recommend Easy for Foundation–Year 2, Medium for Years 3–6, and Hard for Years 7–12. Learners can choose another tier before starting; activities with their own modes or progression are unchanged. Recommendations are currently shown in Money Masters, Science Explorers, and Spelling Safari. The legacy shared `profiles.json` data is not imported because it has no account ownership. Password recovery by email is not available because accounts do not collect email addresses; users can change their password while signed in.

The Mastery & Progress Report stores curriculum skill scores separately from named Learning Centre activity scores in `activityProgress`. Its Learning Centre table shows each activity's play count, best result, completion status, and quiz accuracy; arcade games report accuracy as “Not measured.” Quiz accuracy uses finalized correct and total question outcomes across plays, not weighted points, and older quiz records without answer counts show “Not recorded.” Stable activity IDs identify progress records, while optional `skillId` values link an activity to curriculum mastery without conflating the two reports. A separate bounded `activityHistory` records up to 365 completions without prompts or answers; the report aggregates subject summaries and daily trends for 7-, 30-, or 90-day ranges. Learning Centre skill links are resolved from configured curriculum data. A small Australian Curriculum v9 catalog maps only verified content overlaps to official ACARA sources; each mapping records its version and source URL, while all other activities remain “Not mapped.” These links do not imply year-level equivalence. Activity definitions use the versioned standard JSON Schema at [public/schemas/activity-v1.schema.json](public/schemas/activity-v1.schema.json); quizzes and arcade-style games share the same activity lifecycle and scoring interface. Configured activity star awards are applied by the shared progress recorder once at completion. Quiz feedback can include an explanation, an audio hint, and a structured worked example; the shared Educational Feedback component renders these safely and offers retry actions where supported. Daily Challenges choose one eligible activity from Maths, Spelling, Science, and Brain Power using a deterministic UTC date key, and award ten bonus stars once when the set is complete. Signed-in daily state is stored in the account-scoped `dailyChallenges` profile field for the current and previous 30 UTC days; no database migration is needed because profiles are stored as JSON. Learning Quests sequence supported activities; signed-in ordered progress is stored in `questProgress`, and completing every step grants a quest-specific Achievement Badge. Achievement badges are derived from recorded activity, skill, belt, and quest progress; the validated `earnedBadges` profile field contains catalog IDs only, and the server does not accept client-selected awards. The Cosmetic Shop offers avatar frames purchasable with earned stars; `ownedCosmetics` is granted only by the server-side purchase route, and `equippedCosmetic` must reference an owned catalog item. Guest activity, challenge, quest, badge, and cosmetic progress remains in memory only for the current visit.

The Spelling & Words hub is available at `/learning-centre/spelling` and offers five Spelling Safari adventures, including Rhyme Ranger's 424 distinct prompt-and-rhyme pairs from curated word families. Parents and teachers can create, edit, activate, and delete weekly spelling lists from the Progress report. Spell It draws only from the selected list, accepts case-insensitive answers after trimming surrounding whitespace, and does not reveal a word until a submitted spelling. Learners can replay pronunciations with the browser's built-in speech synthesis; no words are sent to an external speech service, and playback follows the app sound setting. Guest lists are held in memory only for the current visit.

Leaderboards are public and show only the top ten usernames and scores for the Learning Centre, Maths Masters, Times Tables, and each Maths Masters belt. Guest progress is not included.

Registration is limited to 30 attempts per source per minute. Login is limited to 60 attempts per source per minute and 10 attempts per source/username pair per minute. Worker Rate Limiting bindings are approximate and local to each Cloudflare location; the local Node server enforces the same limits per process and socket peer. If the Node server is behind a reverse proxy, configure rate limiting at that proxy as well because local requests share the proxy's socket address. Wrangler rate-limit namespace IDs must remain unique within the Cloudflare account; production and Preview use separate IDs and counters.

Responses set baseline framing, MIME-sniffing, referrer, and permissions policies. The content security policy restricts scripts to same-origin assets; styles allow Google Fonts, with no inline style exception. Tailwind and confetti are built/self-hosted.

## Account API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/leaderboards?scope=...` | Return the top ten usernames and scores for a supported public leaderboard |
| POST | `/api/auth/register` | Create an account and sign in |
| POST | `/api/auth/login` | Sign in with username and password |
| GET | `/api/auth/session` | Return the current account and its progress |
| POST | `/api/auth/parent-verify` | Verify the signed-in parent using the account password, or configured PIN, and mark only the current session verified for five minutes |
| POST | `/api/auth/parent-pin` | Set, change, or disable the signed-in account's optional parent PIN after confirming the account password |
| POST | `/api/auth/logout` | Revoke the current session |
| POST | `/api/auth/password` | Change the signed-in account password |
| DELETE | `/api/auth/account` | Delete the signed-in account and progress |
| POST | `/api/cosmetics/purchase` | Purchase one available catalog cosmetic using the signed-in learner's star balance |
| GET/PUT | `/api/progress` | Read or update only the signed-in account's progress |
| POST | `/api/progress/reset` | Clear the signed-in learner's progress after the exact `RESET PROGRESS` confirmation and a recent parent verification |

Parent PINs are optional 4–6 digit values. The server stores only a PBKDF2-SHA-256 hash with a randomly generated per-PIN salt; hashes are never returned by the API. Verification is limited to five attempts per minute per account, with a separate 60-per-minute source-IP spray guard so shared networks do not quickly lock out unrelated accounts. The Cloudflare rate limiter is approximate and local to each Cloudflare location. Parent verification expires after five minutes and is bound to the authenticated session record; clients cannot submit or extend that marker.

`PUT /api/progress` validates and normalizes the profile's `activityProgress` records, including activity IDs, optional curriculum `skillId` mappings, score units, best results, play counts, and quiz `correctAnswers`/`totalAnswers`. It also validates `dailyChallenges` UTC day keys, selected activity IDs, unique completion IDs, and the one-time bonus state, plus `questProgress` against known quest and step IDs in order while preventing completed-step regressions. The API derives `earnedBadges` from validated progress, preserves prior valid awards, and ignores client-supplied badge IDs. Cosmetic purchases use the server catalog's fixed price, deduct from the authenticated learner's stored star balance, and grant each item once; profile updates cannot add cosmetic ownership, and equipping requires existing ownership. The local server and Worker use the same account-profile contract; records are only returned or updated through the authenticated account session.

`POST /api/progress/reset` requires the signed-in session and the exact confirmation phrase. It resets learning records, stars, and achievements for that session's account while keeping account identity, learner preferences, and owned avatar frames. It does not accept an account ID and does not delete the account.

The profile preference `practiceTiming` accepts `standard` (default) or `relaxed`. Relaxed practice removes question countdowns from shared quizzes and MathMasters training. Belt exams and speed challenges keep their timers. The Parent Dashboard controls this preference; guest choices remain in memory, and progress resets preserve the setting.

Virtual Laboratory completion records exploration points and participation, not assessed answers. Legacy lab quiz records are normalized on account reads and writes: existing scores, plays, and stars remain, while synthetic answer totals and mastery claims are removed from reports.

## Contributing

Follow the repository rules in [agents.md](agents.md). Each unit of work should be a separate, focused commit on a feature branch and merged into `main` through a pull request.

### Recipe API

`GET /api/recipes` returns public recipes and, when signed in, the current account's private recipes. Results contain up to 100 recipes and a `nextOffset`; request `GET /api/recipes?offset=<nextOffset>` until it is null. `POST /api/recipes` creates a recipe; `PUT /api/recipes/:id` replaces one and `DELETE /api/recipes/:id` removes one. Mutations require the owner's authenticated session; the server determines ownership. Account deletion also deletes its recipes. These endpoints return `Cache-Control: no-store`.

A recipe JSON object contains `title`, `category`, `ingredients`, `instructions`, `notes`, `servings`, `time`, `sourceUrl`, `photo` (a small JPEG, PNG, or WebP data URL, or an empty string), and boolean `public`. Ingredients and instructions are newline-separated text. `sourceUrl` is an optional HTTP(S) link to the original recipe. Text fields may be empty except title, ingredients and instructions. Requests are limited to 128 KiB; images are limited to 90,000 characters. Clients should resize images before submission. Never include an account ID: ownership comes from the session.

Cloudflare deployments must apply migration `0003_recipes.sql` to each D1 database before deploying this version.

### Adding recipes from a photo or another site

In The Nest Kitchen, sign in, choose **Add a recipe**, and choose **Recipe JSON** from **Import method**. An AI agent can read a photo and return JSON in the format below. Paste it into the import box, select **Fill form from JSON**, review the ingredients and method against the photo, and save. Add a photo using the form if desired. New recipes are public by default; clear the sharing checkbox to make a recipe private.

```json
{
  "title": "Tomato pasta",
  "category": "Dinner",
  "ingredients": ["200 g pasta", "2 tomatoes"],
  "instructions": ["Cook the pasta.", "Prepare the tomatoes and combine."],
  "servings": "2",
  "time": "20 minutes",
  "notes": "",
  "sourceUrl": "https://example.com/original-recipe"
}
```

Recipes can be linked into a family: each variant keeps its own ingredients, notes, visibility and sources. When a duplicate is found, choose a linked variant, review imported fields on an existing owned recipe, or save a separate copy. Open an owned source and choose **Create customised primary** to make a separate editable primary while retaining the original and its linked variants. In batch review, select a primary for each entry you want to link. Only the owner can change a recipe or link it to one of their own primary recipes; a primary with linked variants cannot be deleted until those variants are moved or deleted. `POST /api/recipes/:id/create-primary` creates and links a new primary for an owned recipe.

For batches, choose **Batch JSON** from **Import method** and paste a JSON array of up to 100 recipe objects. Review each entry and save selected recipes together, or edit and save or skip them individually. Likely duplicates by exact name or source are flagged and excluded from bulk selection by default; you may choose to save a copy. The importer preserves the supplied source URL, tags, additional sources, line notes, and public/private setting; entries default to public. A batch is held in the open page, so finish reviewing it before leaving.

The import box also accepts a Recipe JSON-LD object, such as `recipeIngredient` and `recipeInstructions` from a source page. URL import fetches supported recipe pages; it does not interpret photos itself. Use an AI agent or copy structured recipe data into the box for other sources. Keep the original page URL in `sourceUrl` or the original recipe link field. Verify any AI transcription before cooking.

Recipe URL import supports HTTPS pages from RecipeTin Eats, Sally's Baking Addiction, Life Love and Sugar, Feeling Foodish, BBC Good Food, Jamie Oliver, and Budget Bytes. It reads Recipe JSON-LD, extracts RecipeTin Eats recipe-card notes when the page contains one unambiguous notes section, and retains the supplied URL; redirects are not followed and sites may refuse automated requests. Review imported fields and choose which to apply before saving. `POST /api/recipes/import` requires a signed-in session and a JSON body containing `url`.

**Family sharing:** Open **Account → Family & sharing** from any page to create one family or join one with a single-use invitation link. The family owner can remove members and revoke unused links. Each link expires after seven days. When adding or editing a recipe, choose **Share privately with family** to make it visible to family members; existing private recipes remain private, and public sharing remains the default. Only the recipe owner can edit or delete it. Removing a member or leaving the family immediately removes access to family-only recipes. `GET/POST/DELETE /api/family`, `POST /api/family/accept`, `POST/DELETE /api/family/invitations`, `POST /api/family/leave` and `DELETE /api/family/members/:id` require a session. Apply `0006_families.sql` to both production and preview D1 before deploying.

**Meal plans:** Signed-in accounts can create weekly plans containing saved recipes or custom entries such as takeaway. Open **Meal plans** in The Nest Kitchen, add entries, and save changes. Plan owners can set no access, view, or edit independently for each family member. Only current family members can receive access; removing a member immediately revokes it. Private recipe details remain visible only to accounts that can already access them. Concurrent edits use a version check, so reload after a conflict. `GET/POST /api/meal-plans`, `GET/PUT/DELETE /api/meal-plans/:id`, and `GET/PUT/DELETE /api/meal-plans/:id/members[/:memberId]` are session-scoped. Apply `0007_meal_plans.sql` after `0006_families.sql` to production and preview D1.

Recipes can have up to 30 tags and 30 labelled sources, each with an optional HTTP(S) link. For a book, enter its title and page as the source label. Line-specific notes use `ingredients | exact line text | note` or `instructions | exact line text | note`, one per line. The exact line must occur once in that section; when changing or removing it, update the note as well. This prevents a note from silently moving to another line.

Open a recipe and choose **Start cooking** for checkable ingredients and one method step at a time. **Keep screen awake** is optional and depends on browser support; the screen may sleep again when the page is hidden.

Recipe form changes are kept as a draft in the current browser tab, scoped to the signed-in account and the recipe. Reopen the form to recover them after a reload or interruption; save or discard the draft to clear it. Photos must be selected again. Closing the tab removes its session storage.

Filter the collection by category or tag. Signed-in users can add visible recipes to their own favourites and filter to favourites; favourites sync with their account. `PUT /api/recipes/:id/favourite` adds a visible recipe and `DELETE` removes it, both scoped to the session. Apply `0005_recipe_favourites.sql` to production and preview D1 databases before deploying this feature.

Recipes support separate preparation, cooking, and optional total durations in minutes. If total time is omitted and both prep and cook times are known, their sum is used. The collection can filter by maximum cooking or total time; recipes with an unknown matching duration are excluded while that filter is active. Recognisable older time text is used for total-time filtering, and unrecognised text is preserved. Imports accept Recipe JSON-LD `prepTime`, `cookTime`, and `totalTime` ISO 8601 durations.

### Read a recipe from a photo

In a signed-in account, choose **Add a recipe → Import method → Photo or camera**. Choose an image or use the camera picker, rotate or crop it if needed, then choose the free on-device reader. The image and recognised text appear together for review. Your browser must be able to decode the image format; HEIC support varies by device. The self-hosted English OCR reader downloads on first use and processes the image in the browser without sending it to the server. It is best for clear printed text; review the recognised fields, choose which to apply, and check the recipe before saving. No app-imposed daily limit applies to this option. The browser must support WebAssembly and workers.

**Advanced: cloud vision** sends the photo to Cloudflare Workers AI for more difficult or handwritten text. The server admits at most five cloud attempts per UTC day across all accounts on that deployment, including unsuccessful attempts, and limits photo and response sizes. Preview and production have separate databases and limits. Cloudflare's free Workers AI allocation is shared across the account; usage elsewhere or a paid-plan overage can incur charges, so the five-attempt limit is not a billing guarantee. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/). Photos are submitted for inference and are not saved by the app; review every resulting field before saving.

`POST /api/recipes/photo` requires authentication and a JSON object containing `image`, a bounded JPEG, PNG or WebP data URL. It returns a recipe draft only. The local Node server has no cloud AI binding and returns 503 for this endpoint; on-device OCR still works. Apply `0004_recipe_photo_quota.sql` to the production and isolated preview D1 databases before deploying the Worker with its AI binding.

### Capture a recipe from an open page

The optional `extensions/nest-recipe-capture` extension works in desktop Chrome and Edge. It uses active-tab permission only when you choose **Copy recipe** and copies structured recipe data and the page URL to your clipboard. It does not sign in to sites, send data to a server, or save recipes automatically. Query parameters are removed from the copied source URL.

1. Download and extract the repository from `https://github.com/CalumIlott/raven-and-llama/archive/refs/heads/main.zip`, or use an existing up-to-date checkout. In Chrome open `chrome://extensions`, or in Edge open `edge://extensions`, and enable Developer mode.
2. Choose **Load unpacked** and select the `extensions/nest-recipe-capture` folder from this repository.
3. Open a recipe page you can access, open the Nest Kitchen Recipe Capture extension and choose **Copy recipe**.
4. In The Nest Kitchen sign in, choose **Add a recipe**, choose **Recipe JSON** from **Import method**, paste the copied JSON, and select **Fill form from JSON**.
5. Review the ingredients, steps, source, and public/private setting before saving.

The extension requires structured Recipe JSON-LD on the page. If none is present, it reports that it could not find a recipe; use manual entry or an AI transcription instead. It has not been tested against every page or against signed-in versions of Taste and Allrecipes, and site layouts and access policies can change.
