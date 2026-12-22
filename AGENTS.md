<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

Everything below is written by hand and kept outside the `next dev` block above. These rules apply to every project
cloned from this template. Follow them for new code, and when you touch old code that breaks them, fix it in passing.

## Commands

| Task | Command |
|---|---|
| Dev server | `npm run dev` (restart it after a schema change) |
| Type check, lint | `npx tsc --noEmit`, `npx eslint .` |
| All tests, or matching files | `npm test`, `npm test -- <word>` (starts a throwaway Postgres; needs the Postgres server programs installed) |
| New module, regenerate wiring | `npm run module:new <name>`, `npm run module:sync` |
| Schema | `npm run db:generate`, `npm run db:migrate`, `npm run db:upgrade` |
| One baseline migration (new project only, before its database exists; never on a deployed one) | `npm run db:baseline -- --yes` |
| Permissions, demo data | `npm run db:sync-permissions`, `npm run db:seed:demo` |

Setup: copy `.env.example` to `.env`, run `npm run secret:generate` for the secrets, and point `DB_PROVIDER` at a local
Postgres. `npm run db:seed` creates the first admin user (`admin@gmail.com`).

Step-by-step recipes (new module, schema change, cross-module references, tests) and known pitfalls are in
[`docs/recipes.md`](docs/recipes.md): read it before adding a module or changing a table. `src/modules/tax` is the model
module to copy. How companies, numbering, audit, taxes and units work is in [`docs/architecture.md`](docs/architecture.md).
Which page builder setting belongs to which level is in [`docs/page-settings.md`](docs/page-settings.md): read it before adding one.

## Stack and layout

Next.js (App Router), Hono API, Postgres with Drizzle, Zod, TanStack Query, next-intl, shadcn/ui on Tailwind.

| Where | What lives there |
|---|---|
| `src/components/ui` | shadcn primitives and small shared pieces (`EmptyState`, `StatusBadge`, `ConfirmDialog`, inputs) |
| `src/components` | shared building blocks: `PageHeader`, `StatCard`, `data-table/`, `invoice/`, `receipt/` |
| `src/features/<name>` | core features: `apis/`, `hooks/`, `components/` |
| `src/modules/<name>` | installable modules, see `src/modules/README.md` |
| `src/contracts` | Zod schemas and types shared by server and UI |
| `src/server` | API, repositories, services, database. Never import it from UI code |

## UI rules

1. **Look in `src/components` first.** Before writing markup, check whether a shared component already does the job.
   A pattern needed by two or more features or modules becomes a shared component there, not a copy.
2. **Use shadcn primitives, not raw HTML.** `Button`, `Input`, `Select`, `Textarea`, `Label`, `Table`, `Card`, `Dialog`,
   `Tabs` and the rest come from `@/components/ui`. Raw `<button>`, `<input>` or `<table>` are only for canvases and editors
   that need them. Add missing primitives with `npx shadcn add <name>` (config in `components.json`).
3. **Use the shared screen parts.** Every admin screen starts with `PageHeader`. Lists use `DataTable`, dashboards use
   `StatCard`, empty lists use `EmptyState`, status labels use `StatusBadge`, destructive actions ask through `ConfirmDialog`.
4. **Colors come from theme tokens**: `bg-background`, `text-muted-foreground`, `text-destructive`, `border-border`, `bg-primary`
   and so on. No palette colors (`text-red-500`, `bg-green-600`), no hex values, no inline `style` for color. A status
   needs a new `StatusBadge` variant, not a color written in the screen. New colors go in `src/app/globals.css`.
   Tokens for state: `destructive` (errors, delete), `success`, `warning`. ESLint rejects palette colors in `src/`, except in
   `status-badge`, `badge`, `sonner`, printed documents (`invoice`, `receipt`) and brand buttons.
5. **Icons** come from lucide-react, through `@/components/icon` when the icon name is stored in data.
6. **Feedback** to the user is `toast` from `sonner` after a mutation, with a short title and one-line description.
7. **Forms** use the shared form pieces in `@/components/ui` (`form`, `field`, the input components) with a Zod schema from
   `src/contracts`. Do not hand-roll validation messages.

## Copy and language

- Everything written into the project is **English**: UI text, descriptions, docs, comments, seed and demo content,
  commit messages. Indonesian is not used for copy.
- Text on the public website comes from per-language content fields or `messages/*.json`, never hard-coded in one language.
- Do not reuse an Indonesian string just because it was already there. Rewrite it in English when you touch it.

## Naming

Names are English (see above). Follow the style of the layer you are in, and copy `src/modules/tax` when unsure.

| What | Style | Example |
|---|---|---|
| Database tables and columns, API request and response fields | `snake_case` | `company_id`, `is_default`, `create_redirect` |
| Drizzle table constants | `PascalCase` ending in `Table` | `TaxesTable`, `PagesTable` |
| TypeScript types | `PascalCase` with a `T` prefix | `TTax`, `TCreateTaxRequest`, `TPageDocument` |
| Zod schemas | `camelCase` ending in `Schema` | `createTaxSchema` |
| Variables, functions, hooks | `camelCase`; hooks start with `use` | `sanitizeDocument`, `useSaveTax` |
| React components | `PascalCase` | `PageRenderer` |
| Constant lists and limits | `UPPER_SNAKE_CASE` | `ELEMENT_WIDTHS`, `MAX_ITEMS` |
| Files and folders | `kebab-case` | `page-renderer.tsx`, `tax-form-modal.tsx` |
| Module name, in `module.json` | singular, lowercase | `tax` |
| Route path of a module | plural, `kebab-case` | `/taxes` |
| Permission keys | `menu.<module>.<action>` | `menu.tax.manage` |

- **The page document is the exception.** The settings inside `pages.document` are `camelCase` (`spaceBefore`, `minHeight`,
  `hideOn`), because they are shaped like the editor's own state. Keep that for every setting and content field in the
  document; do not mix the two styles inside it.
- **Say what it is.** A name states its purpose, not its type or its position (`activeUsers`, not `list2`). Avoid
  `data`, `info`, `helper` and `manager` where a better word exists. Skip unusual abbreviations; `id`, `url` and `html` are fine.
- **Functions are verbs, data is nouns.** A boolean reads as a question: `isActive`, `hasChildren`, `canEdit`; never `isNotHidden`.
- **One word per idea.** If the code says `delete` for removing a record, do not add `remove` or `destroy` for the same thing.
- **No magic numbers.** A limit or a list of choices gets a named constant next to the schema that uses it.
- **Comments say why**, not what. Remove dead code and comments that are no longer true; git keeps the history.
- **Match the file you are in.** Restyling old code goes in its own commit.

## Architecture rules

- UI code (`src/app`, `src/features/*/components`, `ui/` of a module) never imports `@/server`. Go through the feature's
  `apis/` and `hooks/`, even in server components such as `layout.tsx`.
- A module may use another module only through its `contracts.ts`, `server/public.ts` and `ui/public.ts`. ESLint enforces it.
- Modules react to each other with events (`src/server/events.ts`), not by importing internals.
- A new module starts from `npm run module:new <name>`. Install or remove one with `module:add` / `module:remove`; set up a
  kind of business with `preset:apply`. Never edit `src/modules/_generated`; run `npm run module:sync`.
- Every change that moves existing data is a module version bump with `upgrades/<n>.ts`, run by `npm run db:upgrade`.
  Never drop a column in the same version that moves its data.
- A service that creates, changes or deletes a record worth tracing calls `recordAudit` (`src/server/audit.ts`) inside the same transaction as the change. Never log passwords or tokens; `recordAudit` already leaves them out.
- Permissions are defined in the module's `permissions.ts` and `menu.ts`, then inserted with `npm run db:sync-permissions`.

## Workflow

- **Check which database `.env` points to before running any database script.** `DB_PROVIDER` is `local`, `supabase` or
  `neon` (see `.env.example`). When it is anything but `local`, it is a real hosted database: never run `db:migrate`,
  `db:seed`, `db:upgrade`, `db:sync-permissions` or any script that writes to it without the user's explicit approval.
  Develop and test against a local database (`DB_PROVIDER=local`, or a throwaway one such as the one `npm test` creates).
- Schema change: edit the Drizzle schema, `npm run db:generate`, read the SQL, then `npm run db:migrate`. A generated
  `DROP TABLE` deletes data; stop and ask.
- Before saying a task is done: `npx tsc --noEmit`, `npx eslint .` with no errors, and `npm test`. Run the screen in a
  browser when the change is visual.
- Work on a branch per task, and follow the rules under Git below. Commit and merge only when asked, and never push.
- Never drop tables or columns, commit `.env` or secrets, or add large dependencies without the user's approval. When in
  doubt, ask instead of guessing.
- Tests live in `tests/` and in each module's `tests/`. New behaviour on the server comes with a test.
- `reference/` is not part of the repo (it is git-ignored) and holds other projects kept for comparison. Never read an
  `.env` file in it, and never copy its code or assets: take the idea and write it again here.

## Git

- **`main` always runs.** Nothing is committed on it directly. Every change is made on a short branch that leaves `main`
  and returns to `main`; there is no `dev` branch. Keep a branch to one purpose and merge it within days, not weeks.
- **One branch per task, not per step.** A task that is done in several steps stays on one branch, named for the task
  (`feat/media-usage`), with a commit for each step; do not number branches (`-2`, `-3`). Merge it once, when the task as a
  whole works, so `main` never holds half a feature. Split a task into branches only when it is very large and each part
  can be used on its own.
- **Branch names** start with the kind of change and then say what it is: `feat/`, `fix/`, `docs/`, `chore/`,
  `refactor/`, for example `feat/element-registry`.
- **Commits are small and do one thing.** The project builds and its tests pass at every commit. Check `git status` and
  `git diff --staged` before committing, and add files by name or folder, not blindly.
- **Commit messages** are in English. The title is a command with the kind in front (`feat: add the contents element`),
  under about 70 characters. When the reason is not obvious, a body after a blank line says why, not what: the diff already
  shows what.
- **Merge a branch into `main`** with `git merge --no-ff <branch>` only after `npx tsc --noEmit`, `npx eslint .` and
  `npm test` pass, so each branch stays visible in the history.
- **Never rewrite shared history.** No `push --force`, and no `reset --hard` or `rebase` on commits that were pushed.
  Undo a pushed commit with `git revert`. A secret that was committed counts as leaked: replace it, as deleting the commit
  is not enough.
- **Look before anything that cannot be undone** (`reset --hard`, `clean -fd`, `branch -D`, deleting several branches):
  read `git status`, `git diff` or `git branch --merged` first, and list what will go before it goes.
- **Delete a branch after it is merged**, with `git branch -d`, which refuses a branch that is not merged. Do not use `-D`
  unless you have checked that nothing on it is wanted.
- **Push** a branch when someone needs to review it, when it is shared, or when it should be backed up. A short branch
  that is merged the same day may stay local. Agents never push: the person does.
