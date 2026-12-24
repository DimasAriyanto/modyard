# Page settings: what is set where

A page is a tree: **page → section → column → element**, and inside a text element, the words. Every setting lives at
exactly one level. Before adding a setting, find its row here; if it does not fit, change this table first.

## Which control a setting gets

People who do not know the words should be able to see what a choice does, so a choice is drawn, not listed.

| Choices | Control |
|---|---|
| Up to about five that fit in a row | `ChoiceField` with `buttons`: icons for direction and position, text or numbers otherwise. The names are in the tooltips |
| Choices that look like something (shapes, shades, layouts) | `PreviewField`: a button with the chosen tile, and a grid of named tiles |
| Where in a frame (the part of a picture to keep) | `FocusField`: a dot on a small frame |
| The width of a column | `ColumnWidthField`: usual widths drawn as bars (full, 3/4, 2/3, 1/2, 1/3, 1/4) and 12 parts for any other width. The screen being previewed comes first, the others are folded away |
| A list that comes from data (forms, categories, albums) | `ChoiceField` as a list. Over eight entries it gets a search box, and an empty list says so through `empty` |

Names are in plain words ("Layer over the image", not "Overlay"). A list is only for what cannot be drawn: the stored
values do not change with the control.


| Level | Owns | Does not own |
|---|---|---|
| **Section** | The band across the page: background colour or picture (with its focus and overlay, and the photographer's credit when the picture is a stock photo), minimum height and content position (top, middle, bottom, or *Stretch*, which makes the columns as tall as the section; not in a grid), top and bottom border, space between bands, page width (contained, *Narrow* for long reading such as an article or a legal page, or full), layout (columns, or a grid with its row height and space between cells), animation, hide on | What is inside it |
| **Column** | The box: width per device, background colour or picture (with its focus and overlay, and the photographer's credit when the picture is a stock photo), minimum height (in a grid: its height in rows), border, corners (rounded, leaf, arch or pill), shadow, inner space, vertical alignment, whether its elements stack or sit in a row (with the space between them and where the row sits), animation, hide on | Anything about a single piece of content |
| **Element** | One piece of content: alignment, space to its neighbours, content width, hide on, and what is specific to its type (for a picture: its shape, drawn with rounded corners or a clip-path, so no border or shadow on it, and *Fill the column*, which makes it cover the room its column has, keeping the outline of its shape but not its proportions); for an icon: its name, size, the shape behind it and how that shape is filled, with the colour being the element's own colour; for a button element: up to five more buttons, each with its own style (filled, soft, outline, ghost, link) and an optional file to save instead of open (a file chosen from the media library), while the size, the direction and the space between buttons are the element's; for cards: the kind (standard, or feature with an icon and a badge), the look, the picture shape, whether the link is a text link or a button, and a colour of the theme per card (never a hex value); for a table: its columns (text, long text, rich text, row number, or an action that copies or opens a link; each with a width), and what visitors can do with the rows (search, sort, pages of 5, 10, 25 or 50). A table without `columns` or `view` is plain text and a plain table, so saved pages look as they did. Rich text and link cells are cleaned when the page is saved, and every row stays in the page when it is not shown | Boxes, animation |
| **Text** (words inside a text element) | Style, bold, italic, colour, link, and icons that take the size and colour of the words around them (no shape or background; use an Icon element for those). Typing "/" in any text opens the menu: every format in a Text, and only Icon and Emoji in the plain texts of other elements (badge, button, quote, cards and so on). An icon is kept inside the words as `[[icon:Name]]`; an emoji is a plain character | Layout |

## Rules

1. **One setting, one level.** The same meaning is never set in two places.
2. **The inner level wins**, except *hide on*: a hidden parent hides everything in it, and the panel of a child says so.
3. **Different things get different names.** Three kinds of width: *Page width* (section), *Column width* (the share of the
   12-column row), *Content width* (the element inside its column).
   *Content width* is *Auto* (the box is as wide as its column and the content is aligned inside it), *Fit* (the box is as
   small as its content, and sits at the side it is aligned to; long text still wraps at the column), *Narrow* or *Full*.
   *Fit* is offered only for small things and text (badge, button, icon, quote and text), never for pictures, videos, forms,
   tables and cards. It is the starting value of a new badge, button, icon or quote; text keeps *Auto*. A saved page that
   says nothing is *Auto*, so it looks as it always did. In a row, a fit element is positioned by the row, not by its own margins.
4. **Space has three owners**: the section owns the space above and below its band, the column owns the space inside its
   box (padding), the element owns the space to its neighbours. The column adds no gap of its own between elements: an
   element leaves a medium space below it unless set otherwise (the last one leaves none), so *None* really is none.
   The exception is a column set to *Side by side*: it then owns the gap between its elements (none, tiny, small, mid, large or huge)
   and the elements' own space above and below is ignored. The row position is left, center or right, or *Space between* and *Space around*, which spread the elements over the width (a logo on the left and a button on the right). A row wraps onto the next line when it is too wide; *Keep on one line* turns that off. How a column or group lays out its elements can differ per screen: the values set on desktop are the base, a tablet
   or a mobile may set its own, and what a screen leaves out it takes from the larger one. It also sets where elements of unequal height sit (top, middle,
   bottom or stretched), which is the middle when unset.
   A *Group* element does the same for the elements inside it: it has its own direction (stack or row), gap, wrapping and row
   position, and may hold other groups, two deep at most. Where an element's space is owned depends on the box that holds it.
5. **Animation only on columns and sections.** Stacked animations are noisy.
6. **A background brings its text colour.** Every background choice is paired with a readable text colour, so text never
   disappears on it. A picture wins over a background colour, and its overlay decides the text colour: light on the dark
   washes, dark on *Bright*.
7. **Presets, not numbers.** Choices are named steps and theme colours, so a page keeps its look when the theme changes.
8. **Optional and additive.** A new setting is optional and an unset value looks like before, so saved pages stay valid
   and need no migration.

## Items on the canvas

A selected List, Accordion, Info grid, Card grid, Steps, Testimonials or Milestones shows a button to add an item after
the last one, and a "+" and an "x" on each item. A new item takes the cursor. In a List, Enter adds an item after the
current one and Backspace in an empty item takes it out.

The work is done by `changeItems` (elements) and `changeBlockItems` (blocks) in `ui/document.ts`: a new item copies the
shape of the one before it with its texts cleared, the last item cannot be removed (the element would vanish from the
canvas), and the limit is `MAX_ITEMS`. To give another element or block this, add its type to `ITEM_TYPES` or
`BLOCK_ITEM_TYPES`, render `AddItem` and `ItemTools` (`render/item-controls.tsx`) in its view, and pass `focusOf` (or
`listKeys` for a one-line list) to the text that should take the cursor. Items have no ids, so a text editor that holds
the cursor can end up standing for another item after a change; `InlineText` puts the right text back when it is asked
for the cursor and when it loses it.

## Column width on the canvas

A selected column has a handle on its right edge. Pulling it moves the border between this column and the next one on
the same line, in steps of 1/12, for the screen size that is shown on the canvas (`width.desktop`, `.tablet` or
`.mobile`). The arrow keys do it one part at a time, and the width panel stays for touch screens. A label and 11 guide
lines show the new widths while pulling.

- The pure part is `neighbourColumn` and `resizeColumn` in `ui/document.ts`. A line holds 12 parts, so a column that
  wraps to the next line at that screen size has no neighbour and no handle, and neither column goes under one part.
  Grid sections and blocks place their columns themselves and have no handle.
- The handle is `ColumnResizer` (`editor/column-resizer.tsx`), given to the renderer as `editor.resizer`. It measures the
  row on the screen, so a canvas that is shrunk to fit still counts right, and it draws its guides in a portal for the
  same reason. It turns off the column's own dragging while it is held.
- One pull is one undo step (a shared merge key), as long as it is not paused for over a second.

## Shapes along the edge of a section

A section can have a shape on its top and bottom edge (`dividerTop`, `dividerBottom`: `shape`, `height`, `flip`), all optional,
so saved pages stay valid and need no migration. The shapes are our own paths on a 1200 x 120 canvas in `dividers.ts`;
`render/divider.tsx` draws them and has no hooks, so they render on the server too.

- **Colour:** a shape is filled with the background of the section on the other side of the edge (`fillOf` in
  `page-renderer.tsx`), so the two blend. At the top of the page, at the end of it, or next to a section with a picture,
  it is the page's own background.
- **Space:** the shape sits inside the section. A section with little space of its own (`none` or `sm` padding) gets
  `DIVIDER_CLEARANCE` so the content stays clear of it; heights are small enough for the larger paddings.
- **Adding a shape:** add it to `DIVIDER_SHAPES` in `contracts.ts` and to `DIVIDERS` in `dividers.ts` with a name, a
  category and a path that is filled from the shape down to the bottom edge. Nothing else changes: the picker lists it.

### The full-panel picker

`FullPagePicker` (`editor/full-picker.tsx`) is for choosing from many things that can be drawn, where the popover of
`PreviewField` (about 5 to 12 choices) is too small. It takes over the whole settings panel: a path back ("‹ Section /
Bottom shape"), the chosen value with a button to remove it, extra settings for that value, a search box (from 8 choices),
tabs by group, and named tiles on a checkerboard. Pointing at a tile shows it on the canvas without saving: the editor
keeps this in `preview`, which is never put in the history. Use it for the next long list, such as background patterns
or a library of pictures; `ShapePicker` is the example to copy.

## Social icons, Counter, Alert and Progress bar

Four small elements that store only text, numbers and addresses checked in `contracts.ts`, and are drawn by our own code,
so there is no raw HTML and no script from elsewhere. They add no table and need no migration.

- **Social icons** (`social`): up to 12 links, each a network from `SOCIAL_NETWORKS` and an address through `linkUrl`
  (so `javascript:` is turned down). Size, shape and fill are the icon's. An address that starts with http opens in a new tab
  with `rel="noopener noreferrer"`. The marks are in `render/social-glyphs.tsx`: this version of Lucide has no brand
  icons, so they are simple outlines drawn here that hint at the network instead of copying its logo. To add a network,
  add it to `SOCIAL_NETWORKS`, to `SOCIAL_NAMES` and to `STROKES`.
- **Counter** (`counter`): a whole number up to a billion, with text before and after. The markup holds the final
  number, so a page without script and a visitor who asks for less motion see it at once; `CountUp` (`render/count-up.tsx`)
  counts up from 0 when it first comes into view. The canvas shows the plain number.
- **Alert** (`alert`): four kinds (`info`, `success`, `warning`, `danger`) coloured with the theme tokens `primary`,
  `success`, `warning` and `destructive`. An empty one is not drawn on the page.
- **Progress bar** (`progress`): a percent from 0 to 100 and an optional label, with `role="progressbar"`.

## Text elements: Heading, List, Quote, Accordion, Contents and Video

Every setting below is optional, so a page saved before it existed is drawn exactly as it was. None needs a migration.

- **Heading** (`heading`): `icon` (shown before the words), `highlight` (words of the text drawn in the main colour; the first match counts, and words that are not in the text change nothing) and `lineHeight`. The canvas edits the plain text, so the highlight shows on the page.
- **List** (`list`): `marker` (dot, circle, square, 1 2 3, a b c, i ii iii) and `spacing`. A list without a `marker` follows `ordered`; choosing a marker in the editor sets `ordered` too, so the two never disagree. Numbered markers use `<ol>`.
- **Quote** (`quote`): `variant` (a line or a card), `side` of the line, and `hideAuthor`, which keeps the author in the document but off the page.
- **Accordion** (`accordion`): each item may carry `html`, the answer with formatting, which replaces its `text` when it has words. The server cleans it like a Text (`sanitizeDocument`), and the answers are written on the canvas with the same editor as a Text. Also `variant` (one frame, lines only, a box each), `mode` (`single` groups the `<details>` by the element's id, so the browser closes the others; no script) and `openFirst`.
- **Contents** (`table-of-contents`): `fromLevel` and `toLevel` (H1 to H4, H2 to H4 when unset), `numbered` (1, 1.1, 1.1.1; each level restarts under a new parent), `collapsible` with `openByDefault` (a `<details>`), and `variant`. The headings are found by `outlineOf`.
- **Video** (`video`): `poster` (for video files; YouTube and Vimeo players bring their own), `ratio`, and `title`, used as the player's title or the file's `aria-label`. A file picked from the library is an ordinary address, so the media usage scan finds it and its poster without anything added here.

## Tabs, Pricing table and Logo strip

Like the elements above, every setting is optional and none needs a migration.

- **Tabs** (`tabs`): up to 12 items, each a `title` and `html`, the content with formatting. The server cleans the `html` like a Text (`sanitizeDocument`). The shadcn `Tabs` draws it, so the arrow keys, Home, End and the `tablist`, `tab` and `tabpanel` roles come with it; the first tab is drawn on the server. A tab without a title is left out of the page. `variant` is `pills` (a strip) or `underline`. On the canvas every tab is open one under the other, to be typed into.
- **Pricing table** (`pricing-table`): up to 6 plans in 1 to 4 `columns`. A plan has `name`, `price` (free text, not a sum), `period`, `text`, `features` (up to 20 lines), one button (`buttonLabel`, `buttonUrl`), `highlighted` and `badge`. A plan with neither a name nor a price is left out, and one without a `buttonLabel` has no button. Only theme tokens are used (`primary`), so the look follows the theme. A plan added on the canvas starts empty: lists and switches of the one before it are not copied (`changeList`).
- **Logo strip** (`logo-strip`): up to 30 logos (`url`, `alt`, `linkUrl`), `grayscale` (grey until the pointer is over one) and `scroll`. Scrolling is CSS only (`animate-logo-scroll` in `globals.css`): the logos are held twice, the copy is `aria-hidden`, and it pauses on hover. With `prefers-reduced-motion` the animation and the copy are gone and the logos wrap. On the canvas nothing moves. It has no canvas item controls yet: logos are added in the panel.

## Embed

`embed` shows a frame of another service, and only of a provider on the list in `src/modules/page-builder/embed-providers.ts`: Google Maps, Spotify, Google Calendar, Calendly and Google Forms. There is no free address and no raw HTML.

- **One list, three readers.** The schema (`embedContent`), the page and `next.config.ts` all read `EMBED_PROVIDERS`, so a request that skips the editor cannot save a link the page would refuse, and the `frame-src` of the site always matches the list. The file must stay free of React and of the `@` alias for that reason.
- **The link is never used as pasted.** `embedOf` matches it against a provider (https only, exact host, no login, port, space, control or non-ASCII character) and builds the frame address again from the parts it matched (a Spotify link becomes `/embed/<kind>/<id>`, a Google Form gets `?embedded=true`). A link that was saved and later stops matching draws nothing.
- **The frame is locked down:** `sandbox` holds what the provider needs (scripts, same origin, popups, and forms for Calendly and Google Forms) and never `allow-top-navigation`; `referrerpolicy="strict-origin-when-cross-origin"`, `loading="lazy"`, `allow` only for Spotify's `encrypted-media`. The address goes in `src`; there is no `dangerouslySetInnerHTML`.
- **Settings:** `url`, `height` (200 to 1200 px; without one the provider's own height is used) and `title` for screen readers. An empty `url` is a draft. On the canvas a note stands in for the frame, so the editor loads nothing from outside.
- **Second lock:** every page sends `Content-Security-Policy: frame-src ...` (`FRAME_POLICY`): the providers, YouTube and Vimeo (the Video element), the Google sign-in button and Tag Manager's fallback, and the site itself. Only frames are limited; do not add `script-src` or `default-src` here without testing the whole site. **To add a provider:** add an entry to `EMBED_PROVIDERS` with its `origin`, its `build` and a test with links that only look like it; the policy follows.
- **Not done:** free embeds and custom HTML with scripts (see ClickUp 2.10 for the minimum they would need), and loading an embed only after the visitor agrees to cookies.

## Dynamic blocks: Latest posts, Gallery, Album, Downloads and the two carousels

Every setting below is optional, so a page saved before it existed is drawn exactly as it was. None needs a migration.

- **Latest posts** (`latest-posts`): `variant` (grid, featured with the first post large, list with a small picture), `showCategory`, `showDate`, `showCover` and `showSummary` (all shown when unset), and `moreLabel` with `moreUrl`, a link under the posts. The link is drawn only when it has a label, and leads to `/posts` without a `moreUrl`. `moreUrl` is one of the keys `localizeLinks` turns into the page's language.
- **Gallery** (`gallery`) and **Album** (`album`): `gap` (small, medium, large) and `limit`, which only cuts what is shown: the other pictures stay in the document. A gallery picture may also carry a `description`, drawn under its caption when `showDescriptions` is on and in the enlarged view. The old `alt` field is the text for screen readers.
- **Downloads** (`downloads`): `layout` (rows or boxes), `buttonLabel` ("Download" when blank), `showSize` (shown unless turned off) and `showType`, the kind of file such as PDF, taken from the file's extension.
- **Card carousel** (`card-carousel`): `autoplay` in seconds (0 is still, and it is also the time between moves), `loop`, `showArrows` (on unless turned off), `showDots` and `gap`. Autoplay pauses under the pointer and with focus, and never runs in the editor or for visitors who ask for less motion. Without a loop the last stop returns to the first. The number of dots is known only in the browser, so they do not appear in the server's markup.
- **Carousel** (`carousel`): `contentPosition` (left, middle, right or bottom), `textOrder` (small text above or under the title) and, on each slide, a second button (`secondaryLabel`, `secondaryUrl`). The order is set with CSS `order` on the words of the slide, so the markup inside a slide does not change.

## Post blocks: Related posts and Post list

Both are blocks that show posts, drawn by the same code as Latest posts (`PostCards`), and both need no migration.

- **Related posts** (`related-posts`): up to six posts of the same category and language as the post it sits in, never the post itself. The server learns which post it is from `resolveBlocks`, which is given the post only by the public post route. On a page that is not a post, and on the editor canvas, it has no data: visitors see nothing, the editor a hint. When a post's document holds the block, the fixed list of related posts under the article is left out.
- **Post list** (`post-list`): every published post a few at a time (`perPage`, 3 to 24), in a `view` of cards, rows or titles only. `showSearch` and `showCategories` are on unless turned off, `showSort` only when turned on. The first page and the categories that have readable posts come with the page (`listing` in the block data), so they are in the markup for search engines. The search, category, order and page are chosen in the browser: they are asked from `GET /posts/public` (`search`, `category`, `sort`, `page`, `per_page`) and kept in the address as `q`, `category`, `sort` and `page`, which is why a document can hold only one post list.

## Search

Visitors search the published words of pages and posts, and admins find a page by what it says. It needs migration 0042 and page-builder upgrade 9 (module version 9).

- **Where the words live.** Publishing stores the plain text of the version in `page_versions.search_text` (`searchTextOf` in `search-text.ts`), read through a GIN index on `to_tsvector('simple', search_text)`. Only a list of text keys is read from the document, so settings, ids and addresses are never searched; HTML, entities and icon marks are stripped, and the text stops at `MAX_SEARCH_TEXT`. The draft is never searched: what visitors find is what they read. Upgrade 9 fills the text of versions published before the column existed and can run again.
- **Matching.** The `simple` configuration does not stem words and suits every language of the site. What is typed is cut into letters and digits (`searchTerms`, at most six terms), every term must match, and each matches as the beginning of a word, so a part of a word finds the whole word. The terms go in as values, never as SQL.
- **Search block** (`search`): `heading`, `placeholder` and `perPage` (3 to 20). Results come from `GET /pages/public/search` (`q`, `locale`, `page`, `per_page`): published pages, and posts whose date has come, in the visitor's language, closest first, each with a snippet around the first match. System pages are never found. The query and page are kept in the address as `q` and `page`, so a document can hold one search block, and not together with a post list.
- **Admin lists.** The search box of the page and post lists matches the title, the address, or the words of the published version. A word that is only in a draft finds nothing.

## Templates

A template is an ordinary part of a page document, built new each time it is used, so nothing about it is stored and
no migration is needed. They live in `src/modules/page-builder/templates.ts`, which the server can import too.

- **Section templates** (`SECTION_TEMPLATES`): shown in the Templates dialog of the editor, with categories on the side and a scaled live preview. One is added after the selected section.
- **Page templates** (`PAGE_TEMPLATES`): a list of section template ids. "Add Page" opens the gallery first (`PageTemplateDialog`), then the form that names the page; the new page is created with the template's document (`createPageSchema` takes an optional `document`, which is cleaned like any saved one). "Blank page" starts empty.
- **Adding one:** write a `build()` that returns a section, using the element helpers in the file, and add it to the list. A page template only names section templates, so a new section template shows in both galleries as soon as a page uses it.
- **Rules:** text in English, pictures from `public/demo/` (our own SVGs), no content that depends on a module that may not be installed. An element that needs data, such as a form, is left empty for the person to choose.

## Site packages

A site package is a bundle for one kind of business: a set of pages (each made from a page template), a demo form and the
header menu that links them. They are data in `src/modules/page-builder/site-packages.ts` and need no migration.

- **Where:** "Site package" in the page list opens `SitePackageDialog`. It shows the plan first (what is new, what is already there), then applies it with `POST /pages/packages/apply`.
- **Safe to repeat:** a page whose slug exists is skipped, a form with the same name is reused, and the home page is only made when the language has none. Pages are always created as drafts, so nothing goes public by itself.
- **Menu:** pages are appended to the "Main menu" header menu (made when missing), linked by page id, without duplicates and within `MENU_MAX_ITEMS`. A hand-made menu is extended, never replaced.
- **Permissions:** the person needs `page.manage`, `navigation.manage` and `form.manage`, because the package touches all three.
- **Add to the menu:** the page form has a switch (off by default) that adds a new page to the header menu after it is created (`POST /pages/:id/menu`). A failure there only shows a toast; the page is kept.
- **Adding one:** add an entry to `SITE_PACKAGES` naming page templates by id; `site-package.test.ts` checks that every id and slug is valid.

## The look of the whole site

Some choices belong to the site, not to a page. They live in the theme (`Theme` screen, section *Look*) next to the colors, and
reach every public page. They are named steps, never free values, and the defaults add no CSS at all, so a site that was
never changed has the styles it always had (`lookStyles` in `src/modules/page-builder/site-style.ts`).

- **Font** (`font`): one of the few in `src/libs/site-fonts.ts`, all packaged with the app through `next/font` (`src/app/fonts.ts`), so a visitor never asks another service for a font. Only the default, Geist, is preloaded; the others cost nothing until the theme uses them. To add one, add it to both files. The choice replaces `--font-sans` on the public site only; the admin keeps Geist.
- **Buttons** (`buttonShape`): square, rounded (the default) or pill. It restyles every `data-slot="button"` on the public site, the buttons of a page and of the header alike, except icon buttons.
- **Space** (`spacing`): compact, normal or airy. It scales the space above and below each section (`--space`); the other space around elements keeps the steps of the element and column settings.
- **Colors** stay tokens in `globals.css`; the theme only changes their values.
- A theme saved before a choice existed has no value for it, so each is read with a default (`.default()` in `themeSchema`). Give every new theme field one, or the stored theme stops reading and the site falls back to the default theme.
- The font variables are set on `<html>`, not `<body>`: the theme names them in `:root`, where a variable that is only set further down does not exist.

## Breadcrumb and the missing-translation notice

Both belong to the site, so there is nothing to set on a page.

- **Breadcrumb** (`showBreadcrumb` in the theme, off by default; `.default(false)`, so older themes still read). On pages and posts it shows Home, the menu items above the page, then the page. The trail is read from the **header main menu** (`buildTrail` in `ui/breadcrumb-trail.ts`) by matching the page address; a page the menu does not hold sits right under Home, and the home page has none. It also writes `BreadcrumbList` structured data. `TSite.breadcrumb` carries the choice to the public layout.
- **Notice** (`TranslationNotice`): when a page or post is shown in a language other than the visitor's (the fallback version), a small alert says so, in the visitor's language (`en`, `id`). It is information only: no redirect. To add a language, add its words to `ui/translation-notice.ts`.
