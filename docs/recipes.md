# Recipes and pitfalls

Step-by-step guides for tasks that come up often, and mistakes that have already happened once.
`AGENTS.md` holds the rules; this file holds the how. For a full working example of a module, read `src/modules/tax`
(company-aware master data with audit, tests and a form) or `src/modules/uom` (global master data with a self reference).

## Add a module

1. `npm run module:new <name>` (add `-- --plural=<plural>` when the plural is irregular). It scaffolds a working CRUD module.
2. Edit `server/schema.ts`, then `contracts.ts`, `server/repository.ts`, `server/service.ts`, and the UI under `ui/`.
3. Permissions live in `permissions.ts` and `menu.ts`. Run `npm run module:sync`, then `npm run db:sync-permissions` (local database only unless the user approves).
4. Master data that a company can own has a nullable `company_id` (empty = shared): use `companyScope`, `companyForNewRecord` and `CompanyScopeSwitch` from `@/modules/company`.
5. Repositories that create, change or delete a record call `recordAudit` inside the same transaction.
6. Write `tests/<name>.test.ts` (CRUD, validation, permissions) and, for audited records, `tests/audit.test.ts`.
7. Names must not clash with other modules' exports (`TSelectUnit` already belongs to `rental`).

## Change a table

1. Edit the Drizzle schema of the module.
2. `npm run db:generate`, then read the SQL. A `DROP` deletes data: stop and ask.
3. If existing rows must be moved or filled, bump `version` in `module.json` and add `upgrades/<n>.ts`. Never drop a column in the version that moves its data.
4. `npm run db:migrate` then `npm run db:upgrade`, against a local database.
5. Restart `next dev`: it keeps the old schema in memory.

## Reference another module

- From another module's server code, import only `contracts.ts`, `server/public.ts` and `ui/public.ts`. ESLint enforces it.
- Exception: a `server/schema.ts` file imports the other module's `server/schema.ts` directly for foreign keys. Importing `public.ts` there creates an import cycle and `db.query.<Table>` becomes undefined.
- Export what others need from `server/public.ts` (`findX`, `getXOptions`).
- To react to something in another module, use events (`src/server/events.ts`) instead of importing it.

## Snapshots, numbers and money

- Money and rates are `numeric`, never float. Round to the currency on the server.
- A document that points to master data keeps a snapshot of what it needs (invoice `tax_rate` next to `tax_id`; product `unit` next to `unit_id`). Changing or deleting the master record must not change old documents.
- Document numbers come from `nextDocumentNumber` (`src/modules/company/server/numbering.ts`), per company, inside the transaction that issues the document.

## Tests

- `npm test` starts a throwaway Postgres, migrates and seeds it. `npm test -- <word>` runs matching files only.
- Helpers in `tests/helpers.ts`: `call`, `ok`, `fails`, `createUser(name, permissions)`. Create endpoints answer 201, conflicts 400.
- To act inside one company, pass `{ 'x-company': companyId }` as the headers of `call`.
- `tests/demo-seed.test.ts` maps module names to API paths: add an entry when a module's list path is not `/<name>`.

## Check a screen in the browser

- Start the dev server against a local database, never the one in `.env` when `DB_PROVIDER` is not `local`.
- Radix `Select` can call `onValueChange('')` when its item list arrives late. Ignore empty values, and write the `SelectValue` text out when the list loads asynchronously.

## Pitfalls seen before

- `companyScope()` is async: await it before building a filter.
- Shared (company-less) records must still show up in company-filtered lists and in the audit log.
- `createUser` in tests needs at least one permission.
- A `call` to a path that does not exist returns text, not JSON, and the helper throws.
- Do not run `db:migrate`, `db:seed`, `db:upgrade` or `db:sync-permissions` with `DB_PROVIDER` set to `supabase` or `neon` without the user's explicit approval.
