# KWS Tracker — v3.0 (beta)

A zero-budget school pace-plan tracker for KWS students. Pick your courses from a built-in catalog of every KWS pace plan, and get an interactive month-by-month task tracker with instant month-switching, multi-user accounts, per-device sync, and a drag-to-reassign calendar view.

## What changed in v3

- **Course catalog replaces AI parsing for onboarding.** Every KWS pace plan was parsed once, offline, from the school's master spreadsheet into static JSON files. Students now *pick* their courses instead of uploading and waiting for a model to parse them. Onboarding is instant and can't fail on rate limits.
- **Settings popup** (⚙️) for theme, light/dark mode, account, courses, and About.
- **Full-screen "Add your courses" page** with search and subject filters.
- **Report a problem**: students can flag a wrong course or task straight from Settings.
- **Fixed dates:** catalog weeks carry real ISO dates, so Jan–May weeks land in 2027 instead of defaulting to the current year.
- **Frozen task IDs:** each catalog task has a permanent ID, so fixing a course never orphans anyone's progress.

## Stack

**Frontend:** Vanilla JS + HTML/CSS, no build tools. Hosted free on GitHub Pages.

**Backend:** Supabase free tier (auth, database, file storage, edge functions).

**Course data:** Static JSON in `catalog/`, served by GitHub Pages and fetched on demand.

**AI parsing (fallback only):** Groq's free API (`openai/gpt-oss-120b`) via a Supabase Edge Function, used only when a student uploads their own xlsx for a course that isn't in the catalog.

**Xlsx reading:** SheetJS client-side (CDN), for the upload fallback.

**Calendar view:** FullCalendar (MIT, CDN global build, `dayGrid` + `interaction` only).

**Confetti:** `canvas-confetti` (MIT, CDN).

**Fonts:** Baloo 2 + Inter from Google Fonts.

## Budget

**Total cost: $0/month.** All free tiers.

Groq's Free tier changed on December 14, 2026 to roughly 10 requests/minute and 100 requests/day per model, shared across the whole organization. Moving onboarding to the catalog is what makes that limit irrelevant for normal use: the catalog costs no Groq requests at all, and only the rare "course not listed" upload still calls it.

## How It Works

1. **Log in** → Supabase auth (email/password, no email confirmation).
2. **Add courses** → new users land on the full-screen course picker. Search or filter by subject, then tap **Add**. The course's JSON is fetched from `catalog/` and merged into the user's plan. Variants (for example Spanish 1 vs. 1A/1B, or 6th Grade Only) are separate entries with a short description of who they're for.
3. **Course not listed?** Settings → Courses → "Upload your own pace plan" still works. It runs the older chunked Groq parse (see *Upload fallback* below).
4. **Manual courses** → self-paced courses (like Seminar) are added with no tasks; students fill in their own tasks each week.
5. **View any month** → the header's month dropdown re-renders instantly from already-stored data, with no network calls.
6. **Check off tasks** → synced to Supabase (localStorage is the fast cache); a confetti burst fires on check, not uncheck.
7. **Calendar view** → same tasks laid out day-by-day. Drag a task to another day to reassign it; students choose their own pacing, the app never auto-schedules.
8. **Settings** → theme, light/dark/auto, account (log out, reset everything), course management, What's new, and Report a problem.

## The Course Catalog

### Where it comes from

KWS publishes one big spreadsheet with a tab per course (about 44 tabs). A one-time offline build script reads it and writes:

```
catalog/
├── index.json           # the picker list: one entry per course
├── chemistry.json       # one file per course
├── us-history.json
└── ...
```

### `index.json` entry

```json
{
  "id": "spanish-1a-middle-school-only",
  "name": "Spanish 1A",
  "variant": "Middle school only",
  "subject": "World Languages",
  "description": "First half of Spanish 1, paced over a full year. Middle school plan.",
  "relatedTo": "spanish-1",
  "relation": "half",
  "weeks": 36,
  "tasks": 38,
  "activeFrom": "2026-08-17",
  "activeTo": "2027-05-21"
}
```

Seminar additionally has `"manual": true`. `relation` is `half` or `subset` when a course is a slice of a bigger one. It's data for now, and a future UI can use it to group variants together.

### Course file

```json
{
  "id": "chemistry",
  "name": "Chemistry",
  "variant": null,
  "subject": "Science",
  "description": null,
  "version": 1,
  "sourceTab": "Chemistry",
  "weeks": [
    {
      "weekNumber": 1,
      "dateRange": "August 17 - 21",
      "start": "2026-08-17",
      "end": "2026-08-21",
      "isBreak": false,
      "notes": null,
      "lookAhead": null,
      "tasks": [
        { "id": "chemistry-2026-08-17-0", "text": "1.1  Scope of Chemistry", "group": null, "optional": false }
      ]
    }
  ]
}
```

- **`id`** is `<course-slug>-<week start>-<index>` and is **never regenerated**. Progress is stored against it.
- **`done` is never set.** Everything starts unchecked, so no one inherits anyone else's progress.
- **Break weeks** have `isBreak: true`, a `label` (Fall Break, Winter Break, Spring Break), and no tasks.
- **`notes`** (like "No School Monday · Labor Day") shows next to the week. **`group`** (the unit or module a task belongs to) and **`lookAhead`** (optional "coming up" text on some Humanities tabs) are stored but not displayed yet.
- **Manual courses** (Seminar) have `"manual": true` and an empty `weeks` array.

### What gets saved to a student's plan

When a student adds a catalog course, this is merged into their `vihaan_tracker_plan_full` blob:

```json
{ "course": "Spanish 1A (Middle school only)", "catalogId": "spanish-1a-middle-school-only", "version": 1, "weeks": [ … ] }
```

The course's display name (name plus variant in parentheses) is its identity inside the plan. Adding a course with the same name replaces it; removing a course keeps progress, so re-adding it restores everything.

### Fixing a course

1. Edit `catalog/<course>.json`. Change task text freely. To add a task, give it a new, never-used ID; never reuse or renumber existing ones.
2. Bump the course's `"version"`.
3. Commit, push, and `git add` any brand-new files. Students pick up the change the next time they add or re-add that course. (Auto-update prompts are on the roadmap.)

The `tasks` and `weeks` counts in `index.json` are informational only, so they don't need to be hand-updated.

### Rebuilding the catalog (new school year, or a big source change)

The build scripts live in `tools/` (`load.py`, `parse.py`, `build.py`) if you copied them into the repo. They need Python 3 and `openpyxl`.

1. Point `SRC` in `load.py` at the new xlsx.
2. Run `python3 build.py` from the `tools/` folder. It writes a fresh `catalog/` and prints a report per course (weeks, tasks, rows it couldn't place, automatic corrections).
3. Spot-check the report, **and diff against the old catalog before overwriting**: a rebuild regenerates IDs from dates, so a changed school calendar shifts IDs. For a new year that's expected, but for mid-year fixes edit the JSON by hand instead.

How the build works:

- Builds a **master calendar** from a clean tab (Chemistry) and snaps every course's weeks to it by week number. This fixed source typos (for example a week dated into Fall Break) and stale duplicate blocks.
- Splits the "Assignments" blob into tasks. A line starting with a single `*` is a header and its `-` sub-bullets become tasks. Lines starting with `**` ("get ahead" content) are skipped. Lines like "Unit 3:" become groups.
- Strips ✅/🔷 status markers baked into some tabs, adds missing break weeks, and drops placeholder NSO rows.
- Handles the odd tabs individually (two-column math/science tabs, the January-start ELA 9A with Reading and Writing columns, the merged-week row in Humanities I).

## Known beta caveats

The catalog launched as **beta** on purpose: it will be corrected as students report problems. Things already known:

- Humanities I weeks 31/32 are one merged row in the source; its tasks were split in half across the two weeks.
- English 11 only has tasks through October (the source says later units are "added shortly").
- Government's tasks stop in December (semester course).
- Spanish 2B isn't labeled "MS only" in the source the way 2A is.
- Variant descriptions ("first half of…", "subset of…") come from comparing task overlap between tabs, not from the school, so double-check them with real students.

## Key Architecture Details

- **State blobs in `user_data`:** one key/value table holds everything: `vihaan_tracker_plan_full` (all courses and weeks), `vihaan_tracker_state_v1` (done / deleted / custom / taskDay), theme, mode, and last-seen announcement.
- **Full-year plan, client-side month filter:** `buildTrackerData(combined, month)` keeps only weeks whose `dateRange` mentions that month, so a week that straddles two months appears in both. Switching months is a pure re-render.
- **Multi-course merge:** courses with the same date range share a week block; each course is a group inside it. Manual courses get an empty group in every non-break week, which makes the per-week "Add a task" row appear.
- **Task IDs:** catalog tasks use their stored `id`. Uploaded and legacy courses still derive IDs from course + week + index (`t.id || fallback` in `buildTrackerData`).
- **Calendar view:** tasks default to a stable day within their week (hash of the task ID, Mon–Fri) until dragged; drags are stored in `state.taskDay`. `weekMondayISO` uses the week's real `start` date when it has one (all catalog courses) and falls back to date-label parsing for uploaded plans.
- **Settings and screens:** `#settingsModal` (popup) and `#catalogScreen` (full-screen page) are plain divs toggled by `display`. Esc closes the topmost one first.
- **Report a problem:** inserts a row into the `reports` table (`user_id`, `email`, `course`, `message`, `created_at`). Students can only insert; read reports in the dashboard.
- **Theming:** Material 3 palettes via CSS variables scoped under `[data-theme]` and `[data-mode]`. Adding a theme is one CSS block plus one `<option>`; no JS changes.
- **Dev/prod split:** `js/supabase-client.js` has `const ENV = 'dev' | 'prod'`. **Always double-check it says `'prod'` before pushing.** This has bitten the project before. Any new table or policy must be created in *both* Supabase projects.
- **RLS:** every table has row-level security so users can only touch their own data, enforced at the database level.
- **appBooted guard:** Supabase fires several auth events on page load; the flag in `auth.js` stops boot from running twice.

## Upload fallback (older parsing pipeline)

Still available for courses not in the catalog. `parser.js` chunks a sheet's rows (20 per chunk), sends each through the `parse-paceplan` Edge Function, splits and retries on a 413, and backs off on rate limits using Groq's own "try again in Xs" message. The edge function returns HTTP 500 for every Groq error, so rate limits are detected by message text, not status.

Known issue: the retry regex only understands waits written in seconds. Groq's *daily* limit message is likely phrased in minutes, so it would be retried and then reported as a failed course instead of "try again tomorrow". Worth fixing if the fallback ever gets real use.

## File Structure

```
tracker-app/
├── index.html                 # Markup: header, sidebar stats, settings popup, add-courses screen
├── style.css                  # All styling, CSS vars per theme/mode, modals, screens, calendar theming
├── catalog/
│   ├── index.json             # Picker list
│   └── <course-id>.json       # One file per course
├── js/
│   ├── supabase-client.js     # Supabase connection + dev/prod toggle
│   ├── auth.js                # Login/signup + session management
│   ├── sync.js                # Supabase read/write + storage file ops
│   ├── theme.js               # Theme + light/dark/auto, localStorage cache, Supabase sync
│   ├── announcements.js       # What's-new popup, last-seen tracking
│   ├── tracker.js             # Rendering, month-filtered state, UI interactions, confetti
│   ├── calendar.js            # Calendar view, drag-to-reassign, legend, tooltips
│   ├── parser.js              # Upload fallback: SheetJS + chunked Groq parsing
│   ├── main.js                # Button handlers, boot flow, month switcher, manual courses
│   ├── catalog.js             # Course picker: search, subject chips, add from catalog
│   ├── settings.js            # Settings popup open/close
│   └── report.js              # Report-a-problem form
├── tools/                     # (optional) catalog build scripts: load.py, parse.py, build.py
├── supabase/                  # CLI config + parse-paceplan edge function (don't touch)
├── package.json
└── .gitignore
```

## Supabase Schema

- **user_data:** `(user_id, key, value, updated_at)` with RLS. All app state as key/value pairs.
- **announcements:** `(id, title, body, created_at)`. Add rows in the Table Editor; the app shows the latest on login.
- **reports:** `(id, user_id, email, course, message, created_at)`, insert-only RLS for signed-in users.
- **Storage / paceplans:** private bucket; uploaded xlsx files at `user_id/paceplan.xlsx`.

Setup SQL for `reports` (run in **both** dev and prod):

```sql
create table reports (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) default auth.uid(),
  email text,
  course text,
  message text not null,
  created_at timestamptz default now()
);
alter table reports enable row level security;
create policy "users can submit reports" on reports
  for insert to authenticated with check (user_id = auth.uid());
```

## Maintenance Notes

- **Read problem reports:** Supabase → Table Editor → `reports`.
- **Fix a course:** edit its JSON in `catalog/`, bump `version`, push. See *Fixing a course*.
- **Add an announcement:** Table Editor → `announcements` → Insert. It pops up on users' next login.
- **New files don't auto-commit:** if you add a file, `git add` it explicitly. A missing `catalog.js` looks like a picker stuck on "Loading courses…" with no console error.
- **Switch to dev:** change `const ENV = 'dev'`, commit, push. Same GitHub Pages URL, dev database.
- **Reset a user's data:** Table Editor → `user_data` → delete that user's rows (UUID is in the Auth tab).
- **Add a theme:** new `[data-theme="name"]` block in `style.css` with the same variables, plus an `<option>` in `#themeSelect`.

## Critical Learnings

- **Static beats AI for shared data.** The same pace plans were being re-parsed by a rate-limited model for every student. Parsing once, offline, with a deterministic parser and a human review step is faster, free, and more accurate.
- **Never regenerate IDs.** Progress is keyed by task ID, so IDs must be assigned once and frozen. This is also why fixes are edits, not rebuilds.
- **Compare variants by content, not by name.** Overlap between tabs showed which ones are halves or subsets of others, which is what the picker descriptions are built on.
- **Source data has typos.** One master calendar plus snapping-by-week-number caught misdated weeks and stale duplicate blocks that a straight read would have shipped.
- **Groq's TPM limit was the real bottleneck for the old pipeline,** not the response token cap; raising `max_completion_tokens` made it worse by inflating the per-request reservation. Settled at 6000.
- **The edge function masks the real Groq status code** (always 500), so error handling has to read the message text.
- **localStorage + Supabase pattern:** localStorage is the fast cache, Supabase is the source of truth. Pull on login, reload in-memory state, then render.
- **Auth event duplication:** `getSession()` and `onAuthStateChange()` both fire on load; guard boot with a flag.
- **Week-label dates:** labels like "Week 1 · August 31 - September 4" fool naive "word + number" regexes; scan for a month name first.
- **FullCalendar sizing:** `height: 'parent'` collapses against a container that only has `min-height`; use `height: 'auto'`.
- **CSS variables from day one** made theming, dark mode, and calendar re-theming nearly free.

## Future Roadmap

- "This course was updated, refresh?" prompts using the per-course `version`.
- Show task `group` headers (units/modules) and each week's `lookAhead` text in the list view.
- Multi-select on the course picker, with variants grouped under their parent course.
- Day-view calendar (currently month + week only).
- Adaptive rescheduling: detect overdue tasks and push remaining work forward.
- Configurable course end dates ("move Bio from May to Jan").
- Manual-only plans: generate default school-year weeks so a student with only manual courses has a calendar.
- Rebuild tool for next school year's spreadsheet.
- A proper admin UI for announcements, reports, and catalog edits.
- Mascot.

## Deployment

**Live:** https://github.com/vihaan04-byte/paceplantracker → GitHub Pages auto-deploys from `main`. Share the Pages URL with friends.

**Dev testing:** same repo, flip `ENV = 'dev'`, commit, push. It runs at the same URL against the dev Supabase project.