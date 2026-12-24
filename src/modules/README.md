# Modules

Each folder here is one installed module. Uninstalled modules wait in `module-store/`.

## Commands

| Command | What it does |
|---|---|
| `npm run module:new <name>` | Scaffold a module that already works: table, API, screen, permissions, menu and tests. `-- --plural=<name>` if adding "s" is wrong |
| `npm run module:list` | Show installed and available modules |
| `npm run module:add <name>` | Move a module and its dependencies from the store, then sync |
| `npm run module:remove <name>` | Move a module back to the store, then sync |
| `npm run preset:list` | Show the business presets in `presets/` |
| `npm run preset:apply <name>` | Add the modules a kind of business needs (and their dependencies); the others stay. `-- --only` also removes every other module |
| `npm run module:sync` | Regenerate `_generated/` and module pages after editing a `module.json` |
| `npm run db:baseline -- --yes` | Replace the migration history with one baseline for the installed modules. Only for a new project whose database does not exist yet (`create-modyard` runs it); refuses to run in the template itself |
| `npm run db:upgrade` | Run the data upgrades of modules that have a newer version than the database |
| `npm run db:sync-permissions` | Insert missing permission keys into the database |
| `npm run db:seed:demo` | Fill empty modules with demo data (local databases only, unless `-- --allow-remote`). With page-builder this also creates the about, privacy policy and terms pages the footer links to |
| `npm test` | Run all tests on a throwaway Postgres; `npm test -- rental` runs matching files only |

A new module manages records with a name, a description and an active flag. Change the fields in `server/schema.ts`,
`contracts.ts`, the service and the form. The files it starts from are in `scripts/module-template/`.

`preset:apply` is `module:add` (and, with `--only`, `module:remove`) driven by a file in `presets/<name>.json`
(`name`, `description`, `modules`). Use it when setting up a project, then follow the same next steps.

After `module:add`: `db:generate`, review the SQL, `db:migrate`, `db:upgrade`, `db:sync-permissions`.
After `module:remove`: `db:generate` produces `DROP TABLE` statements, which delete data. Review before migrating.

`module:remove` refuses to run while another module depends on the target, or while code
outside it still imports from it.

```
<name>/
├── module.json     name, version, dependsOn, schemas, routes, pages
├── permissions.ts  default export: permission list (optional)
├── menu.ts         default export: sidebar entries (optional); `area` is the app on the launcher the entry belongs to (`src/constants/apps.ts`); `borrowed: true` marks a screen of another module's data, shown through its `ui/public.ts`
├── widgets.ts      default export: blocks of the app dashboard, each with the `area` (app) it appears in (optional)
├── header.tsx      default export: a small control for the admin header, such as the company switcher (optional)
├── home.tsx        default export: what the site shows at `/` (optional, one module only)
├── not-found.tsx   default export: what the site shows as its 404 page, inside the header and footer (optional, one module only)
├── site.ts         default export: header, footer, colors and metadata of the public site (optional, one module only)
├── sitemap.ts      default export: the module's addresses for /sitemap.xml (optional)
├── contracts.ts    Zod schemas and types shared by server and UI
├── server/         schema, repository, service, controller, validator, routes, seed (optional)
│   ├── public.ts    what the server code of other modules may use
│   ├── events.ts    what happens here that other modules may react to (optional)
│   └── listeners.ts reactions to other modules, loaded at start-up (optional)
├── ui/             apis, hooks, components
│   └── public.ts   what the screens of other modules may use
├── pages/          page components, mounted into src/app by module:sync
├── upgrades/       `2.ts`, `3.ts`… data changes between versions, run by `db:upgrade` (optional)
└── tests/          `*.test.ts`, run by `npm test` (optional)
```

## Versions and upgrades

Migrations change the shape of the tables; upgrade scripts change the data already in them. When a new
version of a module needs the latter, raise `version` in `module.json`, add `upgrades/<version>.ts`
and run `npm run module:sync`:

```ts
import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

const upgrade: TModuleUpgrade = (tx) => tx.execute(sql`UPDATE contacts SET company = name WHERE company IS NULL`);

export default upgrade;
```

A project that takes the new version runs `db:generate`, `db:migrate` and then `db:upgrade`, which
belongs in every deployment. The database records the version it reached in `module_versions`.

- Use `tx` for all work. A script that fails changes nothing and runs again next time.
- A new installation runs every script too, so each must be harmless on empty tables.
- Write plain SQL rather than importing `server/schema`: later versions change the schema, not old scripts.
- Never drop a column in the version that moves its data, because `db:migrate` runs first. Add the new
  column and copy into it; drop the old one in a later version.

## Rules

- `_generated/` and the generated `page.tsx` files are written by the script. Do not edit them; commit them.
- Without a module that has something to show at `/`, the front door opens the admin.
- `ui/`, `contracts.ts`, `widgets.ts`, `home.tsx`, `not-found.tsx`, `site.ts` and `sitemap.ts` must not import server code (enforced by ESLint).
- A module imports only `contracts.ts`, `server/public.ts` and `ui/public.ts` of another module (enforced by ESLint).
  Add what you need there; a module that nothing uses needs neither `public.ts`. The one exception is a
  `server/schema.ts`, which imports another module's `server/schema.ts` for its foreign keys.
- `server/schema.ts` must use relative imports for other tables, because drizzle-kit does not resolve `@/`.
- A module that imports from another module lists it in `dependsOn`.
- A module never imports from a module that depends on it. To let an add-on change its behaviour,
  it announces an event, or exposes a registration point when it needs an answer back (see
  `invoice/server/settlement.ts`). The add-on subscribes or registers in its `server/listeners.ts`.
- An event is declared with `defineEvent` in `server/events.ts` and exported from `server/public.ts`.
  Handlers run in the emitter's transaction: use the `tx` they get for all database work, throw to
  refuse the change, and do nothing that a rollback cannot undo.
- Two modules that must not depend on each other can still meet through an event declared in the core, such as
  `leadCaptured` in `src/server/lead-events.ts`: the one emits it, the other listens in its `server/listeners.ts`, and
  `hasHandlers()` tells the emitter whether anyone does. Use it only when neither side is the add-on of the other.
- Modules do not ship migrations; each project generates its own from the installed schemas.
- `server/seed.ts` creates demo data through the module's services, does nothing when the module
  already has data, and runs after the seeds of its dependencies.
- Tests call the API through `tests/helpers.ts` and must not rely on modules outside `dependsOn`.
- `npm test` needs the Postgres server programs installed locally. It never reads the database in `.env`.
- Extra npm packages are not installed automatically.
