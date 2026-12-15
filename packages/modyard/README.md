# modyard

Add modules to a project started with [`create-modyard`](https://www.npmjs.com/package/create-modyard).

```bash
cd my-app
npx modyard list                     # what is installed, and what can be added
npx modyard add appointment          # copy a module, and the modules it needs, into the project
```

## What `add` does

1. Reads the modules from the template the project was created from (recorded in `.modyard.json`), or from `--template`.
2. Copies the module and the modules it depends on, if the project does not have them yet, into `module-store/`.
3. Runs the project's own `npm run module:add`, which moves them into `src/modules/` and wires them up.

Then follow the steps it prints: `db:generate` (read the SQL), `db:migrate`, `db:upgrade`, `db:sync-permissions`.

## Options

| Option | Meaning |
|---|---|
| `--template <source>` | A folder, or `owner/repo[#ref]` on GitHub. Defaults to the template of the project |

## Limits

- Modules are copied as they are in the template now. A module may rely on a newer core (`src/server`, `src/components`) than an old project has; run `npx tsc --noEmit` after adding.
- Run it inside a Modyard project. To start a new one use `create-modyard`.
- Needs Node 18 or newer, and `tar` on the PATH when downloading from GitHub.
- Tests: `npm test` inside this folder.
