import { fromMarkdown } from 'mdast-util-from-markdown'
import { directiveFromMarkdown } from 'mdast-util-directive'
import { directive } from 'micromark-extension-directive'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough'
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough'
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item'
import { gfmTaskListItemFromMarkdown } from 'mdast-util-gfm-task-list-item'
import { gfmFootnote } from 'micromark-extension-gfm-footnote'
import { gfmFootnoteFromMarkdown } from 'mdast-util-gfm-footnote'
import { transform } from './transformer.js'

/** @import { HyperDocument, HyperNode, Props } from './nodes.js' */

/**
 * parse()'s result: the document plus the Markdown syntax tree it came from.
 * @typedef {HyperDocument & { _mdast: import('mdast').Root }} ParsedDocument
 */

/**
 * Parse HyperMD source into a document.
 *
 * @param {string} source - .hmd text
 * @param {Record<string, unknown>} [opts] - unused

 * @returns {ParsedDocument} `nodes` is the HyperDOM tree. `styles` and `scripts` are the StyleBlock and
 *   ScriptBlock nodes, which are not in the tree. `queries` and `templates` are
 *   the QueryBlock and TemplateBlock nodes, which are. `meta` holds the
 *   ::page{…} attributes ({} without one). `_mdast` is the Markdown syntax tree.
 */
export function parse(source, opts = {}) {
  // Not the whole GFM bundle: its bare-URL autolinks would change existing pages' text
  const mdast = fromMarkdown(source, {
    extensions: [directive(), gfmTable(), gfmStrikethrough(), gfmTaskListItem(), gfmFootnote()],
    mdastExtensions: [
      directiveFromMarkdown(), gfmTableFromMarkdown(), gfmStrikethroughFromMarkdown(),
      gfmTaskListItemFromMarkdown(), gfmFootnoteFromMarkdown(),
    ],
  })

  const { nodes, styles, scripts, queries, templates, meta } = transform(mdast, source)

  return {
    nodes,
    styles,
    scripts,
    queries,
    templates,
    meta,
    _mdast: mdast,
  }
}

/**
 * Merge style rules into the props of matching nodes, in place.
 *
 * Selectors, applied in this order so later ones win for the same prop:
 * `Type`, `h1`…`h6`, `#id`, `Type#id`, `h2#id`. Later style blocks override
 * earlier ones for the same selector. A rule's `render` key is passed through
 * for the renderer, which draws the node as that type instead.
 *
 * @param {HyperNode[]} nodes - doc.nodes
 * @param {HyperNode[]} styles - doc.styles
 */
export function applyStyles(nodes, styles) {
  /** @type {Record<string, Props>} */
  const rules = {}
  for (const styleBlock of styles) {
    Object.assign(rules, styleBlock.props.rules ?? {})
  }

  walkNodes(nodes, node => {
    const selectors = selectorsFor(node)
    for (const selector of selectors) {
      if (rules[selector]) {
        Object.assign(node.props, rules[selector])
      }
    }
  })
}

/**
 * Selectors that match a node, least specific first.
 * @param {HyperNode} node
 */
function selectorsFor(node) {
  const selectors = [node.type]

  if (node.type === 'Heading' && node.props?.depth >= 1 && node.props?.depth <= 6) {
    selectors.push(`h${node.props.depth}`)
  }

  if (node.id) {
    selectors.push(`#${node.id}`)
    selectors.push(`${node.type}#${node.id}`)
    if (node.type === 'Heading' && node.props?.depth >= 1 && node.props?.depth <= 6) {
      selectors.push(`h${node.props.depth}#${node.id}`)
    }
  }

  return selectors
}

/**
 * @param {HyperNode[]} nodes
 * @param {(node: HyperNode) => void} fn
 */
function walkNodes(nodes, fn) {
  for (const node of nodes) {
    fn(node)
    if (node.children?.length) walkNodes(node.children, fn)
  }
}