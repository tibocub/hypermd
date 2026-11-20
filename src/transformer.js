import {
  DIRECTIVE_MAP,
  createNode,
  HEADING, PARAGRAPH, TEXT, STRONG, EMPHASIS,
  INLINE_CODE, CODE_BLOCK, LINK, LIST, LIST_ITEM, BREAK,
  COLOR_SPAN, SCRIPT_BLOCK, STYLE_BLOCK, QUERY_BLOCK, TEMPLATE_BLOCK,
  AUDIO_NODE, VIDEO_NODE, IMAGE_NODE,
  BLOCKQUOTE, STRIKETHROUGH, TABLE, TABLE_ROW, TABLE_CELL,
  FOOTNOTE_REFERENCE, FOOTNOTES, FOOTNOTE_DEFINITION,
  NOTE_BOX, TOC_NODE, PAGE_META,
  plainText,
} from './nodes.js'

/** @import { HyperNode, HyperDocument, PageMeta, Props } from './nodes.js' */
/** @import { Nodes, Parents, Root, Heading, Paragraph, PhrasingContent, Table, ImageReference, Definition, FootnoteDefinition } from 'mdast' */
/** @import { ContainerDirective, LeafDirective, TextDirective } from 'mdast-util-directive' */

/**
 * State shared while transforming one document.
 * @typedef {object} Context
 * @property {HyperNode[]} styles
 * @property {HyperNode[]} scripts
 * @property {HyperNode[]} queries
 * @property {HyperNode[]} templates
 * @property {PageMeta} meta
 * @property {string} source
 * @property {Record<string, Definition>} definitions
 * @property {Record<string, FootnoteDefinition>} footnoteDefs
 * @property {Map<string, number>} footnotes - identifier → number, in order of first use
 */

/**
 * An image's address and text: from `![alt](url "title")`, or `![alt][ref]` through its definition.
 * @typedef {{ alt?: string | null, url: string | null, title?: string | null }} ImageLike
 */

/**
 * Turn a Markdown syntax tree (mdast, with directives) into a HyperDOM document.
 * parse() calls this; it is exported for callers that build mdast themselves.
 *
 * @param {Root} mdastRoot - root from mdast-util-from-markdown
 * @param {string} [source] - the text it was parsed from. Script, style and
 *   template bodies are cut from it verbatim; without it they fall back to
 *   their plain text.
 * @returns {HyperDocument} as parse(), without `_mdast`
 */
export function transform(mdastRoot, source = '') {
  /** @type {Context} */
  const ctx = {
    styles: [],
    scripts: [],
    queries: [],
    templates: [],
    meta: {},
    source,
    definitions: collectDefinitions(mdastRoot, {}),
    footnoteDefs: collectFootnotes(mdastRoot, {}),
    footnotes: new Map(),
  }

  const nodes = transformAll(mdastRoot.children, ctx).filter(n => !isStrayFence(n))

  if (ctx.footnotes.size) nodes.push(footnoteSection(ctx))
  linkHeadings(nodes)

  return { nodes, styles: ctx.styles, scripts: ctx.scripts, queries: ctx.queries, templates: ctx.templates, meta: ctx.meta }
}

/**
 * A `:::` with no opener comes through as a paragraph of that text.
 * @param {HyperNode} node
 */
function isStrayFence(node) {
  if (node.type !== 'Paragraph') return false
  if (node.children.length !== 1) return false
  const child = node.children[0]
  return child.type === 'Text' && child.props?.value?.trim() === ':::'
}

/**
 * @param {Nodes} node
 * @param {Context} ctx
 * @returns {HyperNode | HyperNode[] | null} several nodes for a paragraph containing images
 */
function transformNode(node, ctx) {
  if (node.type === 'containerDirective') return transformContainer(node, ctx)
  if (node.type === 'leafDirective')      return transformLeaf(node, ctx)
  if (node.type === 'textDirective')      return transformInlineDirective(node, ctx)

  switch (node.type) {
    case 'heading':   return transformHeading(node, ctx)
    case 'paragraph': return transformParagraph(node, ctx)
    case 'text':      return createNode(TEXT,        { value: node.value })
    case 'strong':    return createNode(STRONG,      {}, transformChildren(node, ctx))
    case 'emphasis':  return createNode(EMPHASIS,    {}, transformChildren(node, ctx))
    case 'inlineCode':return createNode(INLINE_CODE, { value: node.value })
    case 'code':      return createNode(CODE_BLOCK,  { value: node.value, lang: node.lang ?? null })
    case 'image':     return transformImage(node)
    case 'imageReference': return transformImage(resolveReference(node, ctx))
    case 'linkReference': {
      const def = ctx.definitions[node.identifier]
      const children = transformChildren(node, ctx)
      return def ? createNode(LINK, { url: def.url, title: def.title ?? null }, children) : children
    }
    case 'link':      return createNode(LINK,        { url: node.url, title: node.title ?? null }, transformChildren(node, ctx))
    case 'list':      return createNode(LIST,        { ordered: node.ordered ?? false }, transformChildren(node, ctx))
    case 'listItem':  return createNode(LIST_ITEM,   typeof node.checked === 'boolean' ? { checked: node.checked } : {}, transformChildren(node, ctx))
    case 'blockquote': return createNode(BLOCKQUOTE, {}, transformChildren(node, ctx))
    case 'delete':    return createNode(STRIKETHROUGH, {}, transformChildren(node, ctx))
    case 'table':     return transformTable(node, ctx)
    case 'footnoteReference': {
      if (!ctx.footnoteDefs[node.identifier]) return createNode(TEXT, { value: `[^${node.label ?? node.identifier}]` })
      if (!ctx.footnotes.has(node.identifier)) ctx.footnotes.set(node.identifier, ctx.footnotes.size + 1)
      return createNode(FOOTNOTE_REFERENCE, { identifier: node.identifier, number: ctx.footnotes.get(node.identifier) })
    }
    case 'break':     return createNode(BREAK,       {})
    case 'thematicBreak': return createNode('DividerNode', {})

    case 'html':
    case 'definition':
    case 'footnoteDefinition': // gathered at the end of the page, see footnoteSection()
      return null

    default:
      if (globalThis.process?.env?.HYPERMD_DEBUG) { // no `process` global on Bare
        console.warn(`[hypermd] unknown node type: ${node.type}`)
      }
      return null
  }
}

/**
 * @param {Nodes[]} list
 * @param {Context} ctx
 * @returns {HyperNode[]}
 */
function transformAll(list, ctx) {
  return /** @type {HyperNode[]} */ (list.map(n => transformNode(n, ctx)).flat().filter(Boolean)) // filter(Boolean) doesn't narrow
}

/**
 * Children of any mdast node, [] for a leaf or a caller's node without them.
 * @param {Nodes} node
 * @returns {Nodes[]}
 */
function childrenOf(node) {
  return /** @type {{ children?: Nodes[] }} */ (node).children ?? []
}

/**
 * @param {Nodes} node
 * @param {Context} ctx
 */
function transformChildren(node, ctx) {
  return transformAll(childrenOf(node), ctx)
}

/**
 * @param {ContainerDirective} node
 * @param {Context} ctx
 */
function transformContainer(node, ctx) {
  const nodeType = DIRECTIVE_MAP[node.name]

  if (!nodeType) {
    console.warn(`[hypermd] unknown container directive: :::${node.name}`)
    return null
  }

  const props = parseAttributes(node.attributes ?? {})
  if (nodeType === NOTE_BOX) props.kind = node.name
  const children = transformChildren(node, ctx)
  const hyperNode = createNode(nodeType, props, children)

  if (nodeType === SCRIPT_BLOCK) {
    hyperNode.props.source = extractRawBody(node, ctx.source)
    ctx.scripts.push(hyperNode)
    return null
  }

  if (nodeType === STYLE_BLOCK) {
    const raw = extractRawBody(node, ctx.source)
    hyperNode.props.rules = parseStyleRules(raw)
    ctx.styles.push(hyperNode)
    return null
  }

  if (nodeType === TEMPLATE_BLOCK) {
    // Kept verbatim: the host interpolates it per item, then parses the result
    if (!props.for) {
      console.warn('[hypermd] :::template block requires a for= attribute matching a :::query block\'s as= name')
      return null
    }
    hyperNode.props.templateSource = extractRawBody(node, ctx.source)
    ctx.templates.push(hyperNode)
    hyperNode.props._resolved = false
    return hyperNode
  }

  return hyperNode
}

/**
 * @param {LeafDirective} node
 * @param {Context} ctx
 */
function transformLeaf(node, ctx) {
  const nodeType = DIRECTIVE_MAP[node.name]

  if (!nodeType) {
    console.warn(`[hypermd] unknown leaf directive: ::${node.name}`)
    return null
  }

  if (nodeType === AUDIO_NODE || nodeType === VIDEO_NODE || nodeType === IMAGE_NODE) {
    return transformMediaLeaf(node, nodeType)
  }

  const props = parseAttributes(node.attributes ?? {})

  // title and description stay text even when they look like numbers
  if (nodeType === PAGE_META) {
    const raw = node.attributes ?? {}
    for (const k of ['title', 'description']) if (typeof raw[k] === 'string') props[k] = raw[k]
    Object.assign(ctx.meta, props)
    return null
  }

  // A leaf, not a container: a container would swallow the following :::template as its child
  if (nodeType === QUERY_BLOCK) {
    if (!props.as) {
      console.warn(`[hypermd] ::query requires an as= attribute to name the result set. Attributes received: ${JSON.stringify(node.attributes)}`)
      return null
    }
    if (props.sort) {
      const [field, dir = 'asc'] = String(props.sort).split(':')
      props.sortField = field
      props.sortDir   = dir === 'desc' ? 'desc' : 'asc'
    }
    const queryNode = createNode(nodeType, props)
    queryNode.props._resolved = false
    ctx.queries.push(queryNode)
    return queryNode
  }

  // ::script{src} and ::style{src}: resolveExternals() loads them later
  if (nodeType === SCRIPT_BLOCK) {
    if (!props.src) {
      console.warn(`[hypermd] ::script leaf form requires a src= attribute (use :::script ... ::: for inline code). Attributes received: ${JSON.stringify(node.attributes)}`)
      return null
    }
    props.source = ''
    ctx.scripts.push(createNode(nodeType, props))
    return null
  }

  if (nodeType === STYLE_BLOCK) {
    if (!props.src) {
      console.warn(`[hypermd] ::style leaf form requires a src= attribute (use :::style ... ::: for inline rules). Attributes received: ${JSON.stringify(node.attributes)}`)
      return null
    }
    props.rules = {}
    ctx.styles.push(createNode(nodeType, props))
    return null
  }

  const label = extractTextContent(node)
  if (label) props.label = label

  return createNode(nodeType, props)
}

/**
 * @param {TextDirective} node
 * @param {Context} ctx
 */
function transformInlineDirective(node, ctx) {
  const nodeType = DIRECTIVE_MAP[node.name]
  // Unknown `:word` is ordinary text ("Note:abc", ":smile"), keep it verbatim
  if (!nodeType) return createNode(TEXT, { value: sourceOf(node, ctx.source) })

  const props = parseAttributes(node.attributes ?? {})
  const children = transformChildren(node, ctx)

  if (!children.length) {
    const label = extractTextContent(node)
    if (label) children.push(createNode(TEXT, { value: label }))
  }

  return createNode(nodeType, props, children)
}

/**
 * @param {Heading} node
 * @param {Context} ctx
 */
function transformHeading(node, ctx) {
  const children = transformChildren(node, ctx)
  return createNode(HEADING, { depth: node.depth }, children)
}

/**
 * @param {Paragraph} node
 * @param {Context} ctx
 */
function transformParagraph(node, ctx) {
  // Images are lifted out: the terminal renderer flattens a paragraph to one
  // line of text, where an image would vanish. Deeper ones (in a link) stay.
  if (!node.children?.some(isImage)) {
    const children = transformChildren(node, ctx)
    return createNode(PARAGRAPH, {}, children)
  }

  /** @type {HyperNode[]} */
  const out = []
  /** @type {PhrasingContent[]} */
  let run = []
  const flush = () => {
    const children = transformAll(run, ctx)
    const blank = children.every(c => c.type === TEXT && !String(c.props.value ?? '').trim())
    if (children.length && !blank) out.push(createNode(PARAGRAPH, {}, children))
    run = []
  }
  for (const child of node.children) {
    if (isImage(child)) {
      flush()
      out.push(/** @type {HyperNode} */ (transformNode(child, ctx))) // an image gives one node
    } else {
      run.push(child)
    }
  }
  flush()
  return out
}

/**
 * @param {Table} node
 * @param {Context} ctx
 */
function transformTable(node, ctx) {
  const align = node.align ?? []
  const rows = (node.children ?? []).map((row, r) =>
    createNode(TABLE_ROW, {}, (row.children ?? []).map((cell, c) =>
      createNode(TABLE_CELL, { header: r === 0, align: align[c] ?? null }, transformChildren(cell, ctx)))))
  return createNode(TABLE, { align }, rows)
}

/**
 * One Footnotes node with every referenced definition, numbered in order of first use.
 * @param {Context} ctx
 */
function footnoteSection(ctx) {
  const defs = []
  // Map iteration also visits footnotes first referenced inside another footnote
  for (const [identifier, number] of ctx.footnotes) {
    defs.push(createNode(FOOTNOTE_DEFINITION, { identifier, number }, transformChildren(ctx.footnoteDefs[identifier], ctx)))
  }
  return createNode(FOOTNOTES, {}, defs)
}

/**
 * @param {Nodes} node
 * @param {Record<string, FootnoteDefinition>} out
 */
function collectFootnotes(node, out) {
  if (node.type === 'footnoteDefinition' && !(node.identifier in out)) out[node.identifier] = node
  for (const child of childrenOf(node)) collectFootnotes(child, out)
  return out
}

/**
 * Give every heading a stable id from its text ("Get started" → "get-started",
 * repeats → "-1", "-2"), never reusing an id set elsewhere on the page, then
 * fill each ::toc with links to those ids.
 * @param {HyperNode[]} nodes
 */
function linkHeadings(nodes) {
  const seen = new Set()
  /** @type {HyperNode[]} */
  const headings = []
  /** @type {HyperNode[]} */
  const tocs = []

  walk(nodes, n => {
    if (n.id != null) seen.add(String(n.id))
    if (n.type === HEADING) headings.push(n)
    if (n.type === TOC_NODE) tocs.push(n)
  })
  for (const h of headings) {
    if (h.id != null) continue
    const base = slug(plainText(h))
    let id = base
    for (let i = 1; seen.has(id); i++) id = `${base}-${i}`
    seen.add(id)
    h.id = h.props.id = id
  }
  for (const toc of tocs) {
    const max = Number(toc.props.depth) || 3
    toc.children = [tocList(headings.filter(h => h.props.depth >= 2 && h.props.depth <= max))]
  }
}

/**
 * Heading id from its text: lower case; letters, digits, `_` and `-` kept;
 * spaces become `-`. "section" when nothing is left.
 * @param {string} text
 * @returns {string}
 */
export function slug(text) {
  return text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s+/g, '-') || 'section'
}

/**
 * Nested List of links; a heading nests under the closest earlier heading of lower depth.
 * @param {HyperNode[]} headings
 */
function tocList(headings) {
  const root = createNode(LIST, { ordered: false })
  /** @type {{ depth: number, item?: HyperNode, list?: HyperNode }[]} */
  const stack = [{ depth: 0, list: root }]
  for (const h of headings) {
    while (stack.length > 1 && stack[stack.length - 1].depth >= h.props.depth) stack.pop()
    const top = stack[stack.length - 1]
    // Only the root entry has no item, and it always has a list
    if (!top.list) /** @type {HyperNode} */ (top.item).children.push(top.list = createNode(LIST, { ordered: false }))
    const item = createNode(LIST_ITEM, {}, [createNode(LINK, { url: '#' + h.id, title: null }, [createNode(TEXT, { value: plainText(h) })])])
    top.list.children.push(item)
    stack.push({ depth: h.props.depth, item })
  }
  return root
}

/**
 * @param {HyperNode[]} nodes
 * @param {(node: HyperNode) => void} fn
 */
function walk(nodes, fn) {
  for (const n of nodes) {
    fn(n)
    if (n.children?.length) walk(n.children, fn)
  }
}

/**
 * Unlike other directives, media with no `src` is kept, with
 * `error: 'missing-src'`, so the reader sees a notice instead of nothing.
 * `src` and `type` come from the raw attributes so `src=12345` stays text.
 * @param {LeafDirective} node
 * @param {string} nodeType
 */
function transformMediaLeaf(node, nodeType) {
  const raw = node.attributes ?? {}
  const props = parseAttributes(raw)
  const src = typeof raw.src === 'string' && raw.src.trim() !== '' ? raw.src : null

  props.src = src
  props.type = typeof raw.type === 'string' && raw.type !== '' ? raw.type : null
  props.label = extractTextContent(node) || null
  props.title = null
  props.origin = 'directive'
  props.error = src === null ? 'missing-src' : null

  return createNode(nodeType, props)
}

/**
 * @param {Nodes} node
 * @returns {node is import('mdast').Image | ImageReference}
 */
function isImage(node) {
  return node.type === 'image' || node.type === 'imageReference'
}

/**
 * `![alt][ref]` → the image node shape of `![alt](url "title")`, via its [ref]: definition.
 * @param {ImageReference} node
 * @param {Context} ctx
 * @returns {ImageLike}
 */
function resolveReference(node, ctx) {
  const def = ctx.definitions[node.identifier]
  return { alt: node.alt, url: def?.url ?? null, title: def?.title ?? null }
}

/**
 * `[ref]: url "title"` lines can sit anywhere, even after their first use.
 * @param {Nodes} node
 * @param {Record<string, Definition>} out
 */
function collectDefinitions(node, out) {
  if (node.type === 'definition' && !(node.identifier in out)) out[node.identifier] = node
  for (const child of childrenOf(node)) collectDefinitions(child, out)

  return out
}

/**
 * The exact source text of a node, or its plain text when positions are missing.
 * @param {TextDirective} node
 * @param {string} source
 */
function sourceOf(node, source) {
  const start = node.position?.start?.offset
  const end = node.position?.end?.offset
  if (!source || start == null || end == null) return ':' + node.name + extractTextContent(node)
  return source.slice(start, end)
}

/** @param {ImageLike} node */
function transformImage(node) {
  const src = typeof node.url === 'string' && node.url.trim() !== '' ? node.url : null
  return createNode(IMAGE_NODE, {
    src,
    label: node.alt || null,
    title: node.title ?? null,
    type: null,
    origin: 'markdown-image',
    error: src === null ? 'missing-src' : null,
  })
}

/**
 * Decimal numbers and true/false are converted; `id` always stays text, so id=007 is "007".
 * @param {Record<string, string | null | undefined>} raw
 * @returns {Props}
 */
function parseAttributes(raw) {
  /** @type {Props} */
  const out = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v === 'true')  { out[k] = true;  continue }
    if (v === 'false') { out[k] = false; continue }
    out[k] = k !== 'id' && typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v
  }
  return out
}

/**
 * A bad style block gives {} and a warning, not a broken page.
 * @param {string} source
 * @returns {Record<string, Props>}
 */
function parseStyleRules(source) {
  try {
    const raw = JSON.parse(source.trim())
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      console.warn('[hypermd] :::style block must contain a JSON object')
      return {}
    }
    return raw
  } catch (e) {
    console.warn('[hypermd] failed to parse :::style block:', /** @type {Error} */ (e).message) // JSON.parse throws only SyntaxError
    return {}
  }
}

/**
 * A container's body, sliced from the source so Markdown can't mangle it
 * (backticks and `${}` in scripts). Without positions, falls back to plain text.
 * @param {ContainerDirective} node
 * @param {string} source
 */
function extractRawBody(node, source) {
  if (!source || !node.children?.length) return extractTextContent(node)

  const first = node.children[0]
  const last = node.children[node.children.length - 1]
  if (!first.position || !last.position) return extractTextContent(node)

  const start = first.position.start.offset
  const end = last.position.end.offset
  if (start == null || end == null) return extractTextContent(node)

  return source.slice(start, end).trim()
}

/**
 * Text and inline code of a directive's label or body; other markup is dropped.
 * @param {Parents} node
 * @returns {string}
 */
function extractTextContent(node) {

  if (!node.children?.length) return ''
  return node.children
    .map(c => {
      if (c.type === 'text') return c.value
      if (c.type === 'inlineCode') return c.value
      if (c.type === 'paragraph') return extractTextContent(c)
      return ''
    })
    .join('')
    .trim()
}