/**
 * HyperDOM node types. A node is a plain object:
 *   { type, id, props, children, _tuiRef }
 * `_tuiRef` is a free slot where a renderer may keep its own handle.
 * docs/syntax.md lists what each type carries in `props`.
 */

/** :::panel */
export const CONTAINER_PANEL = 'ContainerPanel'

/** :::form */
export const CONTAINER_FORM = 'ContainerForm'

/** :::columns */
export const CONTAINER_COLUMNS = 'ContainerColumns'

/** ::input */
export const INPUT_NODE = 'InputNode'

/** ::button */
export const BUTTON_NODE = 'ButtonNode'

/** ::select */
export const SELECT_NODE = 'SelectNode'

/** ::marquee: scrolling text */
export const MARQUEE_NODE = 'MarqueeNode'

/** ::bigtext: large ASCII-art text */
export const BIGTEXT_NODE = 'BigTextNode'

/** ::hr and `---` */
export const DIVIDER_NODE = 'DividerNode'

/** ::query{as=name …}: a data query the host runs; also listed in doc.queries */
export const QUERY_BLOCK = 'QueryBlock'

/** :::template{for=name}: body kept verbatim in props.templateSource; also listed in doc.templates */
export const TEMPLATE_BLOCK = 'TemplateBlock'

/** :::script (props.source) or ::script{src}; collected into doc.scripts, never in the tree */
export const SCRIPT_BLOCK = 'ScriptBlock'

/** :::style (props.rules) or ::style{src}; collected into doc.styles, never in the tree */
export const STYLE_BLOCK = 'StyleBlock'

/** props.depth: 1–6 */
export const HEADING = 'Heading'

export const PARAGRAPH = 'Paragraph'

/** props.value */
export const TEXT = 'Text'

export const STRONG = 'Strong'

export const EMPHASIS = 'Emphasis'

/** props.value */
export const INLINE_CODE = 'InlineCode'

/** props.value, props.lang */
export const CODE_BLOCK = 'CodeBlock'

/** props.url, props.title */
export const LINK = 'Link'

/** props.ordered */
export const LIST = 'List'

/** props.checked for task list items */
export const LIST_ITEM = 'ListItem'

/** Hard line break */
export const BREAK = 'Break'

/** :color[text]{fg bg} */
export const COLOR_SPAN = 'ColorSpan'

export const BLOCKQUOTE = 'Blockquote'

/** ~~text~~ */
export const STRIKETHROUGH = 'Strikethrough'

/** props.align: per column 'left' | 'center' | 'right' | null. The first row is the header. */
export const TABLE = 'Table'
export const TABLE_ROW = 'TableRow'
/** props.header, props.align */
export const TABLE_CELL = 'TableCell'

/** [^label]: props.identifier, props.number (in order of first use) */
export const FOOTNOTE_REFERENCE = 'FootnoteReference'

/** Added once at the end of the page; children are FootnoteDefinition */
export const FOOTNOTES = 'Footnotes'

/** props.identifier, props.number */
export const FOOTNOTE_DEFINITION = 'FootnoteDefinition'

/** :::note, :::tip, :::warning; props.kind is the directive name */
export const NOTE_BOX = 'NoteBox'

/** ::toc; children are a List of links to the page's headings */
export const TOC_NODE = 'TocNode'

/** ::page{title description order}; goes to doc.meta, never in the tree */
export const PAGE_META = 'PageMeta'

/** :::header */
export const HEADER_NODE = 'HeaderNode'
/** :::footer */
export const FOOTER_NODE = 'FooterNode'

/** ::menu; filled by applyLayout() */
export const MENU_NODE = 'MenuNode'

/** ::content: where a layout puts the page; filled by applyLayout() */
export const CONTENT_SLOT = 'ContentSlot'

/** ::audio[caption]{src} */
export const AUDIO_NODE = 'AudioNode'

/** ::video[caption]{src} */
export const VIDEO_NODE = 'VideoNode'

/** ::image, ::img and ![alt](src) */
export const IMAGE_NODE = 'ImageNode'

/** Directive name → node type. */
export const DIRECTIVE_MAP = {
  // containers (:::name)
  panel:    CONTAINER_PANEL,
  form:     CONTAINER_FORM,
  columns:  CONTAINER_COLUMNS,
  script:   SCRIPT_BLOCK,
  style:    STYLE_BLOCK,
  template: TEMPLATE_BLOCK,
  note:     NOTE_BOX,
  tip:      NOTE_BOX,
  warning:  NOTE_BOX,
  header:   HEADER_NODE,
  footer:   FOOTER_NODE,

  // leaves (::name)
  input:    INPUT_NODE,
  button:   BUTTON_NODE,
  select:   SELECT_NODE,
  marquee:  MARQUEE_NODE,
  bigtext:  BIGTEXT_NODE,
  hr:       DIVIDER_NODE,
  query:    QUERY_BLOCK,
  toc:      TOC_NODE,
  page:     PAGE_META,
  menu:     MENU_NODE,
  content:  CONTENT_SLOT,
  audio:    AUDIO_NODE,
  video:    VIDEO_NODE,
  image:    IMAGE_NODE,
  img:      IMAGE_NODE,

  // inline (:name)
  color:   COLOR_SPAN,
}

/**
 * Text of a node and all its descendants (`props.value` or `props.label`).
 * @param {object} node
 * @returns {string}
 */
export function plainText(node) {
  return (node.props?.value ?? node.props?.label ?? '') + (node.children ?? []).map(plainText).join('')
}

/**
 * Make a HyperDOM node. `props.id`, if any, also becomes `node.id`.
 * @param {string} type - a node type constant
 * @param {object} [props] - copied
 * @param {object[]} [children]
 * @returns {{ type: string, id: string|null, props: object, children: object[], _tuiRef: null }}
 */
export function createNode(type, props = {}, children = []) {
  return {
    type,
    id: props.id ?? null,
    props: { ...props },
    children,
    _tuiRef: null,
  }
}
