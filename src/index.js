/**
 * Public API. Files under src/ other than this one are internal, except
 * src/build.js, which is kept out of here because it needs a filesystem.
 */

/** @typedef {import('./nodes.js').HyperNode} HyperNode */
/** @typedef {import('./nodes.js').Props} Props */
/** @typedef {import('./nodes.js').HyperDocument} HyperDocument */
/** @typedef {import('./nodes.js').PageMeta} PageMeta */
/** @typedef {import('./parser.js').ParsedDocument} ParsedDocument */
/** @typedef {import('./html.js').RenderOptions} RenderOptions */
/** @typedef {import('./html.js').PageOptions} PageOptions */
/** @typedef {import('./resolve.js').ExternalLoader} ExternalLoader */
/** @typedef {import('./site.js').MenuEntry} MenuEntry */
/** @typedef {import('./template-engine.js').TemplateContext} TemplateContext */

export { parse, applyStyles } from './parser.js'

export { transform } from './transformer.js'
export { resolveExternals } from './resolve.js'
export { interpolate } from './template-engine.js'
export { renderHTML, renderPage, escapeHTML, safeURL, plainText, pageTitle } from './html.js'
export { applyLayout, siteMenu } from './site.js'
export { slug } from './transformer.js'

export {
  createNode,
  DIRECTIVE_MAP,

  CONTAINER_PANEL,
  CONTAINER_FORM,
  CONTAINER_COLUMNS,

  INPUT_NODE,
  BUTTON_NODE,
  SELECT_NODE,

  MARQUEE_NODE,
  BIGTEXT_NODE,
  DIVIDER_NODE,

  QUERY_BLOCK,
  TEMPLATE_BLOCK,

  SCRIPT_BLOCK,
  STYLE_BLOCK,

  HEADING,
  PARAGRAPH,
  TEXT,
  STRONG,
  EMPHASIS,
  INLINE_CODE,
  CODE_BLOCK,
  LINK,
  LIST,
  LIST_ITEM,
  BREAK,
  COLOR_SPAN,
  BLOCKQUOTE,
  STRIKETHROUGH,
  TABLE,
  TABLE_ROW,
  TABLE_CELL,
  FOOTNOTE_REFERENCE,
  FOOTNOTES,
  FOOTNOTE_DEFINITION,

  NOTE_BOX,
  TOC_NODE,
  PAGE_META,
  HEADER_NODE,
  FOOTER_NODE,
  MENU_NODE,
  CONTENT_SLOT,

  AUDIO_NODE,
  VIDEO_NODE,
  IMAGE_NODE,
} from './nodes.js'

/** Every node type constant, plus `createNode`, `DIRECTIVE_MAP` and `plainText`. */
export * as NodeTypes from './nodes.js'

/** Package version. */
export const VERSION = '0.1.0'