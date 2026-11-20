# HyperMD

> **Early-stage research prototype.** Not published, not stable; expect breaking changes.

HyperMD is Markdown plus a small directive syntax for pages and apps: panels, forms, buttons,
media, data queries, scripts and styles. `parse()` turns a `.hmd` file into a plain tree of
nodes called **HyperDOM**, which any renderer can draw.

Who uses it:

- **HyperBBS** draws HyperDOM in the terminal.
- **HyperBrowser** renders it to HTML for its sites and inside the Hyper IDE.
- **`hypermd build`** turns a folder of `.hmd` pages into a static HTML site, for example for
  GitHub Pages.

HyperMD only parses and renders. It does no networking, storage or script execution. It runs on
Node and on [Bare](https://github.com/holepunchto/bare).

## Syntax at a glance

```md
# Hello

:::note
Say :color[hi]{fg=teal}.
:::

::button[Click me]{id=go}
```

`renderHTML(parse(source).nodes)` gives:

```html
<h1 id="hello" class="hmd-Heading">Hello</h1>
<aside class="hmd-NoteBox hmd-note" role="note">
<p class="hmd-Paragraph">Say <span class="hmd-ColorSpan" style="color:teal" data-fg="teal">hi</span>.</p>
</aside>
<button id="go" class="hmd-ButtonNode" type="button">Click me</button>
```

Three directive forms:

| Form                         | Example                          | Used for |
|------------------------------|----------------------------------|----------|
| `:::name{…}` … `:::`         | `:::panel`, `:::form`, `:::note`, `:::script`, `:::style`, `:::template` | blocks with a body |
| `::name[label]{…}`           | `::button`, `::input`, `::image`, `::query`, `::toc`, `::page` | single elements |
| `:name[text]{…}`             | `:color[hi]{fg=teal}`            | inline |

Plus GitHub tables, strikethrough, task lists and footnotes. Every directive and option is in
**[docs/syntax.md](docs/syntax.md)**.

## API

```js
import { parse, applyStyles, renderHTML, renderPage } from 'hypermd'

const doc = parse(source)
doc.nodes      // HyperDOM tree
doc.styles     // :::style blocks
doc.scripts    // :::script blocks, source kept verbatim
doc.queries    // ::query blocks
doc.templates  // :::template blocks
doc.meta       // ::page{…} attributes

applyStyles(doc.nodes, doc.styles)                         // merge style rules into node props
renderHTML(doc.nodes)                                      // HTML fragment
renderPage(doc, { styles: ['site.css'], scripts: ['app.js'] }) // full HTML page
```

| Function | Does |
|----------|------|
| `parse(source)` | `.hmd` source → document (`nodes`, `styles`, `scripts`, `queries`, `templates`, `meta`) |
| `applyStyles(nodes, styles)` | merge `:::style` rules into matching nodes' props |
| `resolveExternals(doc, loader)` | load `::script{src}` and `::style{src}` through your `loader(src, kind)` |
| `interpolate(template, item)` | fill a template's `{{path\|filter}}` holes for one data item |
| `renderHTML(nodes, opts)` | nodes → HTML fragment |
| `renderPage(doc, opts)` | document → full HTML page |
| `applyLayout(layout, page, opts)` | put a page into a layout with `::content` and `::menu` |
| `siteMenu(pages)` | menu entries for a list of pages |
| `build(inDir, outDir, opts)` | static site builder; import from `hypermd/src/build.js` |

Also exported: `escapeHTML`, `safeURL`, `plainText`, `pageTitle`, `slug`, `transform`,
`createNode`, `DIRECTIVE_MAP`, the node type constants (also as `NodeTypes`) and `VERSION`.
Each has JSDoc in `src/`.

### HTML

- Safe for untrusted page text: everything is escaped, raw HTML in the source is dropped, and
  `javascript:`, `vbscript:` and `data:` links become `#`. `renderHTML` never writes `<script>`;
  `renderPage` adds only the script files you pass it, never a page's `:::script` blocks.
- Every element has a `hmd-<NodeType>` class for your CSS. `:::style` rules are terminal props
  and are not turned into CSS.
- `opts.href(url)` rewrites every link and media address.
- An unresolved `::query` or `:::template` renders nothing.
- `renderPage` takes `<title>` and the description from `::page{…}` (the title falls back to the
  first heading); `opts.title` and `opts.description` override them.

### Static sites

```bash
npx hypermd build <folder> [--out <dir>] [--url <site address>]
```

Pages become `.html`, other files are copied, `_layout.hmd` wraps every page with a menu, and
`index.html`, `404.html`, `sitemap.xml` and `.nojekyll` are made as needed. Details:
**[docs/build.md](docs/build.md)**.

## Types

`src/` is plain JavaScript typed with JSDoc and checked by TypeScript in strict mode
(`npm run typecheck`), with nothing to compile. Editors read those types: completion, hover docs
and errors as you type, in JavaScript too. TypeScript users get `.d.ts` files for `hypermd` and
`hypermd/src/build.js`, built by `npm run types` (into `dist/types/`, on `npm pack`), with no setup.
The main shapes are exported as types: `HyperNode`, `Props`, `HyperDocument`, `ParsedDocument`,
`PageMeta`, `RenderOptions`, `PageOptions`, `ExternalLoader`, `MenuEntry` and `TemplateContext`.

```ts
import { parse, type HyperNode } from 'hypermd'
const first: HyperNode = parse('# Hi').nodes[0]
```

`props` is loosely typed (`Record<string, any>`): what it holds depends on the node type and on
the page's own attributes, as listed in [docs/syntax.md](docs/syntax.md).

## Quick start

```bash
npm install
npm test           # tests on Node
npm run test:bare  # tests on Bare
npm run typecheck  # TypeScript, strict, over src/ and bin/
```


Tests use [brittle](https://github.com/holepunchto/brittle) and live in `test/*.test.js`;
`test/fixtures/site` is the sample site for the build test.

## Limits

- HyperMD never runs scripts or queries. `doc.scripts` is source text, and `::query` /
  `:::template` need a host to fill them (HyperBBS does).
- `::toc` lists the headings of its own page, not the layout's.
- Headings inside a `:::template` get ids per item, so repeated items repeat ids.

## Docs

- [docs/syntax.md](docs/syntax.md): every directive, attribute and node type
- [docs/build.md](docs/build.md): `hypermd build`
- [CONTRIBUTING.md](CONTRIBUTING.md)

## License

MIT
