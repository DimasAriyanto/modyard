# create-modyard

Start a new project from Modyard, a yard of installable modules for Next.js, Hono and Postgres.

```bash
npx create-modyard my-app --preset rental
```

It copies the template into `my-app`, names the project, writes a `.env` with fresh secrets, runs `git init` and
`npm install`, then keeps only the modules of the chosen preset (the others wait in `module-store/`).

## Options

| Option | Meaning |
|---|---|
| `--preset <name>` | Keep only the modules of a preset: `rental`, `scheduled-service` (see `presets/` in the template). Without it every module stays |
| `--template <source>` | Copy from a folder, or from `owner/repo[#ref]` on GitHub (default: the Modyard repository). The repository must be public |
| `--no-install` | Skip `npm install`; the next steps then include applying the preset |
| `--no-git` | Skip `git init` and the first commit |
| `-y`, `--yes` | Ask nothing; use the options and the defaults |

Without a name, and when run in a terminal, it asks for the name and the preset.

## After it finishes

Fill in the database in `.env`, then:

```bash
npm run db:migrate
npm run db:upgrade
npm run db:sync-permissions
npm run db:seed        # base data and the first admin user
npm run dev
```

## Try it from a clone of the template

```bash
node packages/create-modyard/bin/index.js /tmp/my-app --template . --preset rental
```

## Known limits

- The migrations of the template are copied as they are, so the tables of modules left out by the preset are still
  created in the database. They stay empty. A later `npm run db:generate` proposes dropping them: review the SQL.
- Needs Node 18 or newer, and `tar` on the PATH when downloading from GitHub (macOS, Linux and Windows 10+ have it).
- Tests: `npm test` inside this folder.
