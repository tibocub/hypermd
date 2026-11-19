# HyperMD syntax reference

A `.hmd` file is CommonMark plus a few GitHub extensions, plus **directives**.
`parse(source)` turns it into a tree of HyperDOM nodes; this page lists what each piece of syntax
becomes.

## Contents

- [Directive forms](#directive-forms)
- [Attributes](#attributes)
- [Markdown](#markdown)
- [Headings and ids](#headings-and-ids)
- [Containers](#containers)
- [Widgets and effects](#widgets-and-effects)
- [Inline color](#inline-color)
- [Media](#media)
- [Query and template](#query-and-template)
- [Scripts](#scripts)
- [Styles](#styles)
- [Site pages: `::page`, `::toc`, layouts](#site-pages)
- [Fence rules and pitfalls](#fence-rules-and-pitfalls)
- [The HyperDOM node](#the-hyperdom-node)

## Directive forms

```md
:::container{attr=value}
Body, parsed as normal HyperMD.
:::

::leaf[optional label]{attr=value attr2="quoted value"}

Inline :name[label]{attr=value} inside a paragraph.
```

The parser is [`micromark-extension-directive`](https://github.com/micromark/micromark-extension-directive).

- An unknown `:::name` or `::name` is dropped with a `console.warn`.
- An unknown inline `:name` is kept as plain text, so `Note:abc` and `:smile` survive.

## Attributes

Attributes become the node's `props`. Most directives accept any attribute and pass it through;
what a prop means is up to the renderer. The tables below list the props HyperMD itself reads,
and those the HTML renderer uses.

Conversion:

| Written             | Becomes          |
|---------------------|------------------|
| `limit=10`, `x=-1.5`| number           |
| `on=true`, `on=false` | boolean        |
| anything else       | text (`placeholder=""` stays `""`, `hex=0x10` stays `"0x10"`) |
| `id=…`              | always text (`id=007` stays `"007"`) |

`src` and `type` on media, and `title` and `description` on `::page`, are always text too.

`id` is also copied to `node.id`.

## Markdown

| Syntax                         | Node                                   |
|--------------------------------|----------------------------------------|
| `# …` to `###### …`            | `Heading` (`props.depth`)              |
| paragraph                      | `Paragraph`                            |
| text                           | `Text` (`props.value`)                 |
| `**strong**`                   | `Strong`                               |
| `*emphasis*`                   | `Emphasis`                             |
| `` `code` ``                   | `InlineCode` (`props.value`)           |
| fenced code                    | `CodeBlock` (`props.value`, `props.lang`) |
| `[text](url "title")`, `[text][ref]` | `Link` (`props.url`, `props.title`) |
| lists                          | `List` (`props.ordered`) / `ListItem`  |
| `- [ ] task`, `- [x] done`     | `ListItem` with `props.checked`        |
| hard line break                | `Break`                                |
| `---`                          | `DividerNode`                          |
| `> quote`                      | `Blockquote`                           |
| `~~struck~~`                   | `Strikethrough`                        |
| tables                         | `Table` (`props.align`) / `TableRow` / `TableCell` (`props.header`, `props.align`) |
| `[^note]` and `[^note]: text`  | `FootnoteReference` (`props.identifier`, `props.number`), plus one `Footnotes` node of `FootnoteDefinition`s at the end of the page |
| `![alt](src "title")`          | `ImageNode`, see [Media](#media)       |

- Raw HTML in the source is dropped.
- Bare URLs are **not** turned into links (only the table, strikethrough, task list and footnote
  GitHub extensions are on).
- Footnotes are numbered in order of first use. A reference with no definition stays as the text
  `[^label]`.
- A `[ref]: url` definition can sit anywhere on the page, before or after its use.

## Headings and ids

Every heading gets an id from its text: `## Get started` → `get-started`. Repeats get `-1`, `-2`;
an id already used elsewhere on the page is skipped. Links like `[x](#get-started)` and
`[x](guide.hmd#get-started)` work, and so does the style selector `h2#get-started`.

Ids keep letters and digits in any script, `_` and `-`; spaces become `-`; a heading with none of
those gets `section`.

## Containers

| Directive     | Node               | Props read                    | HTML                          |
|---------------|--------------------|-------------------------------|-------------------------------|
| `:::panel`    | `ContainerPanel`   | –                             | `<section>`                   |
| `:::form`     | `ContainerForm`    | –                             | `<div role="form">`           |
| `:::columns`  | `ContainerColumns` | –                             | `<div>`                       |
| `:::note`, `:::tip`, `:::warning` | `NoteBox` | `props.kind` is set to the directive name | `<aside role="note" class="hmd-NoteBox hmd-<kind>">` |
| `:::header`   | `HeaderNode`       | –                             | `<header>`                    |
| `:::footer`   | `FooterNode`       | –                             | `<footer>`                    |

The body of a container is parsed as normal HyperMD. Terminal props such as `border`,
`borderStyle`, `width`, `padding` and `title` are passed through for the terminal renderer
(HyperBBS); the HTML renderer leaves layout to your CSS.

## Widgets and effects

| Directive    | Node           | Props                                                                 | HTML |
|--------------|----------------|-----------------------------------------------------------------------|------|
| `::input`    | `InputNode`    | `id` (also the field name), `type` (default `text`), `placeholder`, `maxlength`, `value`, label → `aria-label` | `<input>` |
| `::button`   | `ButtonNode`   | `label`, or the `[label]` text                                         | `<button type="button">` |
| `::select`   | `SelectNode`   | `id`, `options` (JSON array of `{ name, value }`), `selectedIndex` (default 0) | `<select>` |
| `::marquee`  | `MarqueeNode`  | `[text]`; terminal: `speed`, `color`                                   | `<div>` (does not scroll) |
| `::bigtext`  | `BigTextNode`  | `[text]`; terminal: `font`                                             | `<div role="heading" aria-level="1">` |
| `::hr`       | `DividerNode`  | –                                                                      | `<hr>` |

A leaf's `[label]` text goes to `props.label`.

```md
::input{id=name placeholder="Your name"}
::select{id=size options='[{"name":"Small","value":"s"},{"name":"Large","value":"l"}]'}
::button[Send]{id=send}
```

## Inline color

```md
Some :color[highlighted]{fg=teal bg=black} text.
```

`ColorSpan` with `props.fg` and `props.bg`. In HTML only a plain color word or hex code
(`teal`, `#0aa`) reaches the `style` attribute; anything else is kept only as `data-fg` / `data-bg`.

## Media

```md
::audio[Theme song]{src=music/theme.mp3}
::video[Trailer]{src=clips/trailer.mp4 type=video/mp4}
::image[Logo]{src=logo.png}
::img[Logo]{src=logo.png}
![A photo](photos/sea.jpg "Title")
```

| Syntax                         | Node        |
|--------------------------------|-------------|
| `::audio`                      | `AudioNode` |
| `::video`                      | `VideoNode` |
| `::image`, `::img`, `![alt](src)` | `ImageNode` |

Props on every media node:

| Prop     | Value |
|----------|-------|
| `src`    | the address, always text; `null` if missing or blank |
| `type`   | MIME type, or `null` |
| `label`  | the `[caption]` or image alt text, or `null` |
| `title`  | the Markdown image title, or `null` |
| `origin` | `'directive'` or `'markdown-image'` |
| `error`  | `'missing-src'` when there is no `src`, else `null` |

- A media node with no `src` is still produced, with `error: 'missing-src'`, so the reader sees a
  notice. (Other directives with a missing required attribute are dropped.)
- An image directly inside a paragraph is lifted out of it, splitting the paragraph around it.
  Images nested deeper, for example inside a link, stay inline.
- HyperMD never fetches media.
- HTML: `<img>`, or `<figure>` with `<audio>` / `<video controls preload="none">`, a download link
  as fallback and the caption as `<figcaption>`. A missing `src` renders
  `<span class="… hmd-media-error">Missing media: caption</span>`.

## Query and template

A page can list data and render each item with a template. HyperMD only parses both blocks; the
host (HyperBBS's query resolver) runs the query and fills the template.

```md
::query{type=post tag=sub:programming sort=createdAt:desc limit=20 as=posts}

:::template{for=posts}
### {{entity.author|short}} · {{entity.createdAt|date:relative}}
{{content.body|truncate:200}}
:::
```

### `::query` → `QueryBlock`

| Attribute  | Meaning |
|------------|---------|
| `as`       | **required**; names the result set. Without it the query is dropped with a warning. |
| `type`, `tag`, `from`, `relation`, `limit` | filters, passed to the host |
| `sort`     | `field` or `field:desc`; also split into `props.sortField` and `props.sortDir` (`asc` / `desc`) |

`::query` is a leaf, not a container: a container form would swallow the following `:::template`
as its child.

The query is also listed in `doc.queries`. Until resolved, `props._resolved` is `false` and it
renders nothing.

### `:::template` → `TemplateBlock`

| Attribute | Meaning |
|-----------|---------|
| `for`     | **required**; the `as` name of a query. Without it the template is dropped with a warning. |

The body is kept verbatim in `props.templateSource` (not parsed as Markdown). The host runs
`interpolate(templateSource, item)` for each item and parses the result, so any HyperMD works
inside a template, including in attributes: `:::panel{id=post-{{entity.id}}}`.
The template is also listed in `doc.templates`, and renders nothing until resolved.

### Interpolation: `{{path|filter|filter:arg}}`

Paths are dotted lookups in the item, for example `entity.author`, `content.body`,
`relations.reply.count`, `route.id`, `index`. A missing value is an empty string. Two special paths:

| Path          | Value |
|---------------|-------|
| `tags`        | all tags, joined by spaces |
| `tag:prefix`  | the first tag starting with `prefix`, without the prefix |

Filters, applied left to right:

| Filter            | Effect |
|-------------------|--------|
| `truncate:N`      | cut to N characters and add `…` (default 100) |
| `short`, `pubkey` | cut to 8 characters and add `…` |
| `date`            | local date and time; `date:relative` ("5m ago", "yesterday", "3 weeks ago", "… from now"), `date:iso`, `date:short` (date only), `date:time` (hours and minutes). Numbers are read as milliseconds. An empty value stays empty; an unreadable date is left as is. |
| `uppercase`, `lowercase` | change case |
| `default:text`    | `text` when the value is empty |
| `prefix:text`, `suffix:text` | add text before or after |
| anything else     | ignored |

The item shape HyperBBS passes: `entity` (`id`, `type`, `author`, `createdAt`), `content`
(`body`, `contentType`), `tags` (array), `relations` (`{ [type]: { count, items } }`), `index`,
`route`.

## Scripts

```md
:::script
const name = `hello ${who}`
:::

::script{src=utils.js}
```

Both forms produce a `ScriptBlock` in `doc.scripts` and nothing in the page tree.

- Inline: the body is kept verbatim in `props.source`, so backticks and `${}` survive.
- External: `props.src` holds the address and `props.source` is `''` until
  `resolveExternals(doc, loader)` fills it. Without `src` the leaf is dropped with a warning.

HyperMD never runs scripts. HyperBBS runs inline scripts in a sandbox (its README documents that
API). `renderHTML` never writes `<script>`; `hypermd build` turns `::script{src=…}` into
`<script type="module">` and ignores inline scripts.

## Styles

```md
:::style
{
  "ButtonNode":  { "fg": "amber", "bold": true },
  "h1":          { "render": "BigTextNode" },
  "#sidebar":    { "width": 30 },
  "h2#intro":    { "fg": "teal" }
}
:::

::style{src=theme.json}
```

A `StyleBlock` in `doc.styles` holds `props.rules`, a JSON object of selector → props. Invalid JSON,
or anything other than an object, gives `{}` and a warning. The external form works like
`::script{src}`: `resolveExternals` loads it as JSON.

`applyStyles(doc.nodes, doc.styles)` merges the rules into each matching node's `props`.
Selectors, applied in this order (later wins for the same prop):

1. `Type` — node type, for example `ButtonNode`, `Heading`
2. `h1` … `h6` — headings of that depth
3. `#id`
4. `Type#id`
5. `h2#id`

Later `:::style` blocks override earlier ones for the same selector.

The props are terminal props (`fg`, `bg`, `bold`, `borderStyle`, …). The key `render` asks the
renderer to draw the node as another type. The HTML renderer ignores style rules; style HTML with
CSS and the `hmd-<NodeType>` classes.

## Site pages

### `::page`

```md
::page{title="Getting started" description="Install and first page" order=2}
```

Not rendered. Its attributes go to `doc.meta` (`title` and `description` stay text). `renderPage`
uses `title` (falling back to the first heading) and `description`; `siteMenu` sorts by `order`.

### `::toc`

`TocNode`, filled with a nested `List` of links to the page's h2 and h3 headings.
`::toc{depth=4}` goes down to h4. It lists only the page it is in, not the layout.

### Layouts: `::content` and `::menu`

A layout is a page with a `::content` slot (`ContentSlot`) where each page goes, and optionally a
`::menu` (`MenuNode`), usually inside `:::header` / `:::footer`.

```md
:::header
[My docs](index.hmd)
::menu
:::

::content

:::footer
MIT licensed
:::
```

`applyLayout(layout, page, { menu, current })` copies the layout, puts the page's nodes in the
slot (or at the end, if there is no slot), fills each `::menu` with a list of links (the current
page's link gets `props.current`, rendered as `aria-current="page"`), and makes the layout's
relative addresses root-relative (`index.hmd` → `/index.hmd`) so the same layout works in any
folder. With a layout, `renderPage` uses the slot as `<main>`.

## Fence rules and pitfalls

**Nested containers need longer fences on the outside:**

```md
::::panel{id=outer}
:::panel{id=inner}
content
:::
::::
```

With `:::` at every level, the first closing `:::` ends both blocks, and whatever follows it
lands outside the outer one.

**Unbalanced fences.** A stray `:::` on its own line is dropped. One written right after text, with
no blank line, becomes part of that paragraph's text.

**Templates repeat ids.** Headings inside a template get ids per item, so repeated items repeat ids.

## The HyperDOM node

```js
{
  type: 'ButtonNode',   // one of the NodeTypes constants
  id: 'submit',         // or null
  props: { label: 'Click me', fg: 'amber', bold: true },
  children: [],
  _tuiRef: null,        // free slot for a renderer's own handle
}
```

The node types are the string constants exported by `hypermd` (`NodeTypes`), defined in
`src/nodes.js`. `DIRECTIVE_MAP` maps each directive name to its type.
