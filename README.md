# Modyard

A yard of installable modules for Next.js, Hono and Postgres. Authentication, an admin panel, a public website and
business modules come ready to install, adjust and ship: take the modules a project needs and leave the rest.

## Stack

Next.js (App Router), Hono API, Postgres with Drizzle, Zod, TanStack Query, next-intl, shadcn/ui on Tailwind.

## Modules

Each module is a self-contained folder (table, API, screens, permissions, menu, tests, demo data). Installed modules live in
`src/modules/`, the others wait in `module-store/`.

| Module | What it gives you |
|---|---|
| `company` | Companies and branches, per-company access, document number formats |
| `contact` | Customers and suppliers |
| `product` | Products and services with categories and units |
| `tax`, `uom` | Tax rates, units of measure and conversions |
| `invoice`, `payment` | Invoices with automatic totals, payments and receipts |
| `rental`, `appointment` | Rentals and scheduled services |
| `page-builder` | Public website pages |

Core features (users, roles and permissions, settings, audit log) are always there. Presets in `presets/` install the modules
a kind of business needs, for example `npm run preset:apply rental`.

## Start a new project

```bash
npx create-modyard my-app --preset rental     # or scheduled-service; without --preset every module stays
cd my-app
npx modyard add page-builder                  # add modules later
```

See [`packages/create-modyard`](packages/create-modyard/README.md) and [`packages/modyard`](packages/modyard/README.md).

## Develop the template itself

```bash
cp .env.example .env          # then fill in the database and the secrets
npm run secret:generate       # generates the secrets for .env
npm install
npm run db:migrate
npm run db:seed               # base data and the first admin user
npm run db:seed:demo          # optional demo data, local databases only
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm test` to check everything; it starts its own throwaway Postgres.

## Documentation

- [`src/modules/README.md`](src/modules/README.md): the module system, its commands and rules.
- [`docs/architecture.md`](docs/architecture.md): how companies, numbering, audit, taxes and units work.
- [`docs/recipes.md`](docs/recipes.md): step-by-step guides and known pitfalls.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): code structure and conventions.
- [`AGENTS.md`](AGENTS.md): rules for AI coding assistants.
