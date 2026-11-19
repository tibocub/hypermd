# `hypermd build`: static sites

Turns a folder of `.hmd` pages and their files into a plain HTML site, for example for GitHub Pages.

```bash
npx hypermd build <folder> [--out <dir>] [--url <site address>]          # Node
bare bin/hypermd.js build <folder> [--out <dir>] [--url <site address>]  # Bare
```

| Option        | Default          | Meaning |
|---------------|------------------|---------|
| `<folder>`    | required         | the site's source folder |
| `--out <dir>` | `<folder>/_site` | output folder |
| `--url <address>` | none         | the site's public address, for example `https://me.github.io/docs/`. Enables `sitemap.xml` and a `<base href>` in `404.html`. |

It prints how many pages it built, files it copied and old files it removed, and exits with
code 1 on a usage error or a failed build.

From code (not exported from `hypermd`, since the rest of the package needs no filesystem):

```js
import { build } from 'hypermd/src/build.js'

const { pages, files, removed } = build('site', 'site/_site', { url: 'https://me.github.io/docs/' })
// site-relative paths: pages written, files copied, old files deleted
```

## What it does

- **Pages.** `page.hmd` → `page.html`, at the same path.
- **Links.** Links to `.hmd` become `.html`. Links starting with `/` are made relative to the page,
  so the site works under any base path (GitHub Pages serves project sites from `/<repo>/`).
  Addresses with a scheme (`https:`, `mailto:` …), `//host` and `#anchor` are left alone.
- **Other files** (JS, CSS, images, audio …) are copied as they are.
- **Skipped:** dotfiles, `node_modules`, the output folder, and `_*.hmd` files (partials such as
  the layout), which are neither pages nor copied.
- **CSS.** Every `*.css` file at the folder root is linked from every page, in name order.
- **Scripts.** `::script{src=…}` becomes `<script type="module" src=…>`. Inline `:::script` blocks
  are not included.
- **Layout.** `_layout.hmd` at the root wraps every page (see
  [layouts](syntax.md#layouts-content-and-menu)). Its `::menu` lists every page except `404`,
  ordered by `::page{order}`, then by path, with `index.hmd` first unless it sets an order. A
  page's menu title is its `::page{title}`, else its first heading, else its file name.
- **index.html.** Without `index.hmd`, an index page listing every page is made.
- **404.html.** Without `404.hmd`, a plain "Page not found" page is made.
- **sitemap.xml.** Written only with `--url`, listing the menu's pages.
- **.nojekyll** is always written, so GitHub Pages serves `_` files as they are.
- **Clean rebuilds.** The list of written files is kept in `<out>/.hypermd-build`. On the next
  build, files on that list that were not written again are deleted, with any folders that leaves
  empty. Nothing else in the output folder is touched, and nothing outside it.

Pages are rendered with `renderPage`, so the [HTML rules](../README.md#html) apply.
