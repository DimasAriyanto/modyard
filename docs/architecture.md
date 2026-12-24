# Shared building blocks

How the pieces that several modules rely on work. For the module system itself (commands, versions, rules) read
`src/modules/README.md`; for step-by-step tasks read `docs/recipes.md`.

## Principles

1. **Installed modules are not edited per project.** A project's own needs go into extra modules.
2. **One company by default.** The company and branch pickers stay hidden until a second company exists.
3. **Shared pieces live in the core**, because transactional modules depend on them.
4. **Existing data is never lost.** A change that moves data ships with an upgrade script.

## Modules

- `module:new <name>` scaffolds a working CRUD module with tests.
- A module used by another module exposes `server/public.ts` (and `ui/public.ts` for screens). Besides those, only
  `contracts.ts` may be imported, and `server/schema.ts` between schemas for foreign keys. ESLint enforces it.
- Modules react to each other with events (`src/server/events.ts`), inside the same transaction (see
  `invoice/server/settlement.ts`).
- `version` in `module.json` and scripts in `upgrades/` are tracked in `module_versions` and run by `npm run db:upgrade`.
- Schema migrations are generated per project with `npm run db:generate`.

## How the page builder stores and shows a page

A page, and a post, is one row of `pages` whose `document` column holds the whole tree: sections, the columns in them,
the elements in those, and inside a group the elements it holds. Nothing in the tree has a table of its own.

- **One renderer.** `PageRenderer` draws both the editor canvas and the public page. The editor only adds controls
  around the same output, so what the canvas shows is what a visitor sees. A new element is drawn once.
- **Draft and published copy.** `pages` is the draft being edited. Publishing copies the document into `page_versions`
  (one row per publish, never changed afterwards) and sets `published_version`. Visitors read the copy, so a saved draft
  is never public by accident.
- **Saving is one write.** The editor sends the whole document with the `revision` it loaded. If someone else saved in
  between, the revision no longer matches and the save is refused instead of overwriting their work. The server cleans the
  document (`sanitizeDocument`) before it stores it.
- **A document is validated, not migrated.** The shape is the Zod schema in `contracts.ts`. Every setting added after the
  first version is optional and an unset value means "as before", so saved pages stay valid and a new setting needs no
  migration (see rule 8 in `docs/page-settings.md`).
- **Content kept elsewhere is chosen, not copied.** Blocks such as latest posts, a gallery album, downloads and the
  catalog store only what was chosen (an ID, a count). The items are read when the page is shown.
- **Adding an element** means adding one folder, `src/modules/page-builder/elements/<type>/`, and listing it. The folder holds
  `content.ts` (safe for the server: its label, the Zod shape of its content and the content it starts with, written with
  `defineContent`) and `ui.tsx` (its icon, whether the colour, text size and in-place typing settings apply to it, how it is
  drawn with `body`, which has no hooks, and its inputs in `Fields`, written with `defineUi`). Then:
  - add the type to the union in `contracts.ts` as `element('<type>', ELEMENT_CONTENT['<type>'].shape)`;
  - list `<type>Content` in `elements/content.ts` and `<type>Ui` in `elements/ui.ts`, and place the type in `ELEMENT_ORDER`,
    which sets the order of the tool list (it does not compile when a type is missing);
  - add a test in `tests/page.test.ts`. The test that loops over the registry already checks the starting content against
    the schema and the label and icon.

  Classes that more than one element uses go in `elements/look.ts`; do not import `@/server` from a folder (ESLint
  rejects it). The group is the one element without a folder: it holds other elements, so its schema is recursive and the
  page renderer draws it. Settings that apply to every element (alignment, space, width, hide on) are not in the folder;
  they stay in `editor/element-appearance.tsx`.

## Media library

The library is part of the core: tables `media_assets`, `media_folders` and `media_usage`, the `/media` API, the Media screen
in `src/features/media`, the picker in `src/components/media-picker.tsx` and the form field in `src/components/media-field.tsx`.

- **One door for uploads.** Every upload (`/uploads/image|video|document`) goes through `mediaService.storeUpload`: the file
  is hashed, a file with the same content is answered instead of stored twice, and a new file is recorded in a library folder
  named after where it came from (Settings, Products, Website, ...).
- **Stable addresses.** A record keeps `/media/<id>/<name>`, not the address of the storage. The route redirects to the
  file, so a file that moves to another storage changes in one place. Each file records its `driver`.
- **Who uses a file.** A module that keeps file addresses calls `registerMediaSource(type, describe)` and, whenever it saves
  a record, `replaceMediaUsage({ type, id }, [{ url, field }], tx)` in the same transaction (and `clearMediaUsage` when the
  record is deleted). The library lists those places, and refuses to delete a file that is in use unless the request says
  `force`. Sources today: pages and posts, collections and the site favicon (page-builder), user photos and the settings
  logo and sharing image (core), products, companies. An address that is not a file of the library is not indexed.
- **Adding a field that holds a picture.** Use `MediaField` in the form, call the two functions above in the repository, and
  ship a module upgrade that runs `adoptStoredFile` over the existing addresses (see `src/modules/product/upgrades/3.ts`).
  `npm run media:index` does the same for the core pictures, and `npm run media:hash` fills in missing hashes. Both can be
  run again safely.
- **Cleaning up.** The Media screen has an "Unused files" view: files older than a week (`UNUSED_AFTER_DAYS`) that no record
  uses. They are deleted only when someone picks them, and the server checks each again, so a file used or uploaded since
  the list was shown is skipped. Every deleted file is written to the audit log. A file used by an address the library does
  not track (not registered by its module) looks unused, so register every module that keeps file addresses.
  `npm run media:scan` only reads: it lists files in the upload folders (local or Supabase) that have no library record.
- **User photos** keep the plain upload form; they are only indexed, and a photo from another site is ignored.
- **No typed addresses.** `MediaField` has no box to type a picture address in: a person chooses a file of the library or
  uploads one, so what is kept is `/media/<id>/<name>`. A picture that fails to load shows "Not loaded" instead of a broken
  image. Pages saved before still render an address of another site, because `sourceUrl` has not changed.
- **Stock photos (Unsplash).** Optional: set `UNSPLASH_ACCESS_KEY` (the Access Key only, never the Secret Key; every project
  needs its own) and fields that pass `stock` (today the background image of a section and of a column) get a "Stock photos"
  tab in the picker. Without the key the tab is not offered. The server (`stock-photo.service.ts`, routes `/media/stock/*`,
  permission `menu.media.view`) calls only `api.unsplash.com`, never an address a person typed; it answers a repeated search
  from memory for five minutes, limits each person to 20 searches a minute and reports the photo service's hourly limit
  (50 an hour in demo mode, more after Unsplash approves the app for production). A chosen photo is linked, not copied
  into the library, as Unsplash requires, and `POST /media/stock/use` tells Unsplash each time one is used. The page keeps
  the photographer in `imageCredit` next to `image`, and shows "Photo by ... on Unsplash" with both links in the corner
  of the section or column. Choosing another picture, or removing it, drops the credit. For production approval, Unsplash
  checks that the credit is visible on the public site.

## Companies and branches

A branch is a company that has a parent, so one mechanism serves both.

| Table | Main content |
|---|---|
| `companies` | `parent_id` (empty for a company), code, name, legal name, legal form, tax number, tax-registered flag, address, logo, currency, timezone, number formats, active |
| `user_companies` | The companies each user may work in, with one default |

- The first company (`HQ`) is created from Settings by migration `0026`.
- A branch inherits currency, tax number and tax-registered flag from its parent unless it sets its own.
- Access to a company does not give access to its branches; each is granted on its own.
- The user picks the company in the header (several at once are allowed; the first is the main one). The choice is kept in the `company` cookie for the web and the `x-company` header for apps, and is always checked against the user's access. Admins may use every active company; with a single company everyone uses it.
- Roles can be limited to a company: `user_role_links.company_id` (empty = all companies). Permissions are computed for the main company of the request. A role flagged `is_admin` only applies when granted for all companies. The column uses `UNIQUE NULLS NOT DISTINCT`, so Postgres 15 or newer is required.

Data and companies:

| Kind of data | `company_id` |
|---|---|
| Documents (invoice, payment, rental, appointment) | Required. A payment follows the company of its invoice |
| Master data (contact, product, tax, rental unit, appointment resource) | Optional: empty means shared, filled means owned by that company. New records are shared by default |

- A new document goes to the main company of the request, and may only use master data of its own company or shared data.
- Every list and search filters through the shared `companyScope`. Each module has a test that company A's data is invisible to company B's users.
- Master data forms show an "Only for ..." switch when the user has two or more companies.

## Business presets

A preset in `presets/` lists the modules a kind of business needs; it is only used when setting a project up.

```
npm run preset:apply rental
npm run preset:apply scheduled-service -- --only   # also removes the other modules
```

Available: `rental` (company, contact, tax, uom, product, invoice, payment, rental) and `scheduled-service` (the same with
`appointment`). After setup no code branches on the kind of business; different behaviour is a separate module.

## Document numbering

- One table, `document_sequences` (company, document type, period, last number). A branch counts on its own.
- Formats are stored per company in `companies.number_formats` (empty inherits the parent, then the default
  `INV-{YYYY}-{0000}` / `RCP-{YYYY}-{0000}`). Tokens: `{KODE}` (company code), `{YYYY}`, `{YY}`, `{MM}`, and one counter such as `{0000}`.
- The counter restarts every month when the format has `{MM}`, every year when it has a year, and never when it has neither.
- Numbers are unique per company (`UNIQUE(company_id, number)`), so two companies whose format lacks `{KODE}` can share a number. Include `{KODE}` when numbers appear side by side.
- A number is given when the document is issued, inside the same transaction (`nextDocumentNumber`).
- The old `invoice_sequences` and `payment_sequences` tables remain until a later version drops them.

## Audit log

- Table `audit_logs`: id, `company_id`, `entity`, `entity_id`, `action`, `changes` (JSON), `actor_id`, `created_at`. Indexes on `(entity, entity_id, created_at)` and `(company_id, created_at)`.
- `recordAudit` (`src/server/audit.ts`) is called from repositories, inside the transaction of the change. An update that changes nothing writes nothing; only changed fields are stored as `{from, to}`. `updated_at`, `updated_by` and fields named password, token, secret or otp are never stored; text over 500 characters is cut.
- Audited: invoices, payments, contacts, products, companies and company access (action `access`), taxes, units. Product categories, rental units and appointment resources are not.
- Screen: Audit log (`/gundala-admin/d/audit`, permission `menu.audit.view`) with filters for entity, date and keyword, and the `AuditTrail` History button (`@/features/audit`) on invoice, payment, contact, product and company lists. API: `GET /audit-logs`, `GET /audit-logs/entities`, read only. It shows the active company's logs plus shared (company-less) ones; without a start date only the last 30 days.
- `npm run db:audit-prune -- --months N [--entity x] [--export file.jsonl] [--dry-run]` deletes older logs and does nothing without `--months`.
- Partitioning by month is postponed until the table is really large; the table is designed to allow it.

## Taxes and units

- `taxes`: name, rate (0 to 100), optional company, one default per company, active flag.
- `uoms`: unique name, optional base unit with a factor (1 dozen = 12 pieces); conversions go one level only.
- An invoice stores `tax_id` and keeps `tax_rate` as a snapshot, so changing or deleting a tax never changes an existing invoice. The invoice API still accepts a plain `tax_rate` when there is no `tax_id`.
- A product stores `unit_id` and keeps the unit name in `unit`. Product upgrade 2 creates units from the existing `unit` text and links them, so run `db:migrate` then `db:upgrade`.

## Public site cache

The public pages ask the site's own API for their data on every visit. To avoid doing that again for each visitor, the server components of the public site read through `@/libs/public-cache` (`cachePublic`, built on Next's `unstable_cache`). The wrapped reads live in `getCachedSettings` (`features/setting/apis/setting.cached.ts`) and in `modules/page-builder/ui/apis/public.cached.ts`: home page, page by slug, post, post list, catalog item and the site's header and footer.

- **One tag.** Everything shares the tag `public-content`. The middleware `expirePublicContentOnChange` expires it after any successful write (anything but GET, HEAD and OPTIONS) made by a signed-in user, so a published, archived or deleted page, a menu or a setting shows on the next visit. Requests from visitors, such as a form sent, do not expire it.
- **Lifetime.** An answer is also dropped after 60 seconds (`PUBLIC_CONTENT_LIFETIME`), for what changes by the clock, such as a post scheduled for later.
- **Asked by the browser.** The search, category, order and page of a post list block are asked from the public API by the visitor's browser, past this cache. Only the first page, which comes with the page, is cached.
- **Not cached.** The editor, the draft preview and the admin use the plain reads (`getPublicPage`, `getSettings` and so on), so they always show the draft and the latest state. Add the cached read only to server components of the public site, never to client code.
- **Several servers.** `unstable_cache` keeps its entries in the server's own cache, so each instance expires its own. Behind a load balancer, expire through a shared cache handler, or accept up to 60 seconds of difference.
- **New public read.** Wrap the loader with `cachePublic('name', load)`. The arguments, such as the slug and language, become part of the key, and must be plain values.
- **Measured** (production build, local Postgres with the demo data, 21 Dec 2026). Median time of a page: home 43 to 29 ms, a page by slug 36 to 27 ms, post list 29 to 22 ms. 300 requests of one page, 10 at a time: 9.4 to 6.0 seconds. With the database on the same machine the gain is modest; it grows with every round trip to a hosted database, since a hit skips the API call and its queries altogether.

## Catalog items on the public site

A module that sells or hires things registers a catalog source (`registerCatalogSource` in `src/server/catalog.ts`) with
`options`, `resolve`, `find` and `listed`. The page builder shows each item on its own page, `/catalog/<source>/<id>`,
and needs no SEO fields of its own for it:

- **Title, description and picture** come from the item's name, description and photo. The address of the page is its canonical address, so the buttons and `?item=` links it can be reached from do not count as other pages.
- **Structured data:** `Service` for the `service` source, `Product` for the others, with the price in the site's currency.
- **Sitemap:** `listed` returns every item that `find` would show, with its last change, and `GET /pages/public/catalog-sitemap` feeds them to `/sitemap.xml`. A new source must implement it with the same rule as `find`, or hidden items would be listed.

## System pages

A system page is a page the website needs for itself, such as the 404 page. It is an ordinary row of `pages` (page-builder) with a `system_role` (`SYSTEM_PAGE_ROLES`, today only `not-found`), one per language, so the page editor, versions and publishing work on it unchanged.

- **Made by** `ensureSystemPages`, from page-builder upgrade 8 and from the seed. It is safe to repeat. Every version starts as a **draft**, so a site keeps its built-in 404 until someone publishes one.
- **Kept apart:** system pages are left out of the page list, menu targets, the sitemap, public lookups by address and the dashboard counts. They are listed on the Pages screen under "System pages", and `GET /pages/system` returns them.
- **Fixed:** the slug (`system-<role>`) and the language cannot change, nobody can delete one, and it has no translations to add. To show the built-in page again, unpublish it.
- **Shown by:** `src/app/(landing)/not-found.tsx`, inside the public header and footer, through the module's `not-found.tsx` (`MODULE_NOT_FOUND`). The visitor's language is used, else the default one, else any published version. The answer is still HTTP 404. Addresses with more than one segment (`/a/b`) are answered by the framework before the public layout, so they show the built-in page.
- **Not yet:** a 403 page.

## Redirects

An old address that leads to a new one is a row of `redirects` (page-builder): the language, the address without its language prefix (`/about`, `/posts/news`), where it leads (an address of this site or a full link) and whether it is permanent (308) or temporary (307).

- **Automatic:** changing the address of a page or post that was once published adds a permanent redirect from the old one, in the transaction of the change. The switch "Redirect the old address" in the form turns it off (`create_redirect: false`). A draft never public has no old address worth keeping. Moving a page again points every earlier redirect straight at the newest address, and moving it back to an old address removes the redirect from it.
- **Used only on a miss:** the public page and post routes ask for a redirect after they found nothing, then answer 404 as before (`followRedirect`). Redirects therefore cost the normal pages nothing, and the answer is cached like the rest of the public site.
- **Safe:** a redirect cannot lead to its own address, cannot make a circle, and cannot start at an address where a page lives (it would never be used). A visitor is followed along at most five redirects, and nowhere when they loop.
- **Reach:** only addresses that the page and post routes serve (`/<slug>` and `/posts/<slug>`) can be redirected. Other paths get the framework's own 404 before any of our code runs.
- **Rights and log:** `menu.redirect.view` and `menu.redirect.manage`; every change is in the audit log as `redirect`.

## Form submissions

What visitors send through a form is kept in `form_submissions` and read from the form that received it: `/forms/<id>` in the admin. There is no screen with the submissions of every form, and no dashboard count; the list of forms shows how many submissions each form holds and how many nobody has opened (`unread`), as a link to them. The old address `/submissions` leads to the list of forms.

- **Narrowing** (`GET /forms/submissions`): `form_id`, `status` (`read` or `unread`), `from` and `to` (`YYYY-MM-DD`, the last day counts to its end), and `search`, which looks in the values of the answers, not in the labels, and treats `%` and `_` as plain characters. A value that does not fit is ignored. The screen keeps the choices in the address.
- **Export** (`GET /forms/<id>/export`, permission `menu.form.export`): the same filters, as CSV with a byte order mark, one column for each field of the form and one for each answer whose field was taken out since. A cell that a spreadsheet would run as a formula starts with `'`, except plain numbers and phone numbers. At most `MAX_EXPORT_ROWS` (10,000) submissions go in one file. Every export is written to the audit log, with the filters and the number of rows but not the answers. Run `npm run db:sync-permissions` after adding the permission, or only admins see the button.
- **Save as contact** (`POST /forms/submissions/<id>/contact`): the screen fills name, email and phone from the answers (`leadFromAnswers`) and the person checks them. The form module does not know the contact module: it emits `leadCaptured` (`src/server/lead-events.ts`, declared in the core for that reason), and whichever module keeps contacts listens. The contact module saves a contact "from the form" and checks that the person has `menu.contact.manage`; an email that is already a contact is reused and left as it is, and a lead without an email always becomes a new contact. `GET /forms/lead-target` tells the screen whether anyone listens, so the button is shown only then.

## Shared data

| Data | Notes |
|---|---|
| Contacts | Module `contact`, with `is_customer` and `is_supplier` flags. Invoices, rentals and appointments point to a customer with `customer_id`; purchase documents will use `supplier_id` |
| Multiple currencies | Postponed until a project needs them |

Several addresses per contact and contact persons under a company are postponed.

## Search engine verification

Google, Bing, Yandex and Pinterest codes are core settings (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`, `YANDEX_SITE_VERIFICATION`, `PINTEREST_SITE_VERIFICATION`, group SEO), so adding a key needs no migration. Each holds only the code, never the whole tag (the schema rejects quotes and angle brackets). `verificationOf` (`src/libs/site-verification.ts`) turns them into the `verification` metadata of the root layout.
