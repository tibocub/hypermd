// No filesystem here: HyperBrowser and `hypermd build` both use this.

import { createNode, CONTENT_SLOT, MENU_NODE, LIST, LIST_ITEM, LINK, TEXT } from './nodes.js'
import { pageTitle } from './html.js'

/** @import { HyperNode, HyperDocument } from './nodes.js' */

/**
 * A site menu entry.
 * @typedef {object} MenuEntry
 * @property {string} url - `/` + path
 * @property {string} title
 * @property {string} path - site-relative, e.g. `guide/start.hmd`
 */

/**
 * Menu entries for a site's pages, in menu order: ::page{order=N} first
 * (lowest first), then the rest by path. The root index.hmd is first unless
 * it sets an order. The title is the page's title (see pageTitle), else its
 * path without `.hmd`.
 *
 * @param {{ path: string, doc: HyperDocument }[]} pages - `path` is site-relative,
 *   e.g. `guide/start.hmd`; `doc` is from parse()
 * @returns {MenuEntry[]}
 */
export function siteMenu(pages) {
  /** @param {{ path: string, doc: HyperDocument }} p */
  const order = p => Number(p.doc.meta?.order ?? (p.path === 'index.hmd' ? -Infinity : Infinity))
  return [...pages]
    .sort((a, b) => order(a) - order(b) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map(p => ({ url: '/' + p.path, title: pageTitle(p.doc) || p.path.replace(/\.hmd$/, ''), path: p.path }))
}

/**
 * Put a page into a layout. The page's nodes go in the layout's first
 * ::content (or at the end without one), every ::menu gets a list of links,
 * and the layout's relative addresses become root-relative (`a.hmd` → `/a.hmd`)
 * so one layout works for pages in any folder. Neither input is changed.
 *
 * @param {HyperDocument} layout - parse() of the layout
 * @param {HyperDocument} page - parse() of the page
 * @param {object} [opts]
 * @param {{ url: string, title: string }[]} [opts.menu] - e.g. from siteMenu()
 * @param {string} [opts.current] - the page's site path; its menu link gets `props.current`
 * @returns {HyperDocument} a document like parse()'s, with the layout's and page's
 *   styles, scripts, queries and templates, the page's meta, and `layout: true`
 *   (renderPage then uses the slot as <main>)
 */
export function applyLayout(layout, page, opts = {}) {
  const nodes = JSON.parse(JSON.stringify(layout.nodes)) // plain data; a layout is reused for every page
  /** @type {HyperNode | null} */
  let slot = null
  walk(nodes, n => {
    if (n.type === CONTENT_SLOT && !slot) slot = n
    if (n.type === MENU_NODE) n.children = [menuList(opts.menu ?? [], opts.current)]
    else if (n.type === LINK) n.props.url = fromRoot(n.props.url)
    else if (n.props?.src != null) n.props.src = fromRoot(n.props.src)
  })
  if (!slot) nodes.push(slot = createNode(CONTENT_SLOT)) // no ::content: page goes last
  slot.children = page.nodes

  return {
    nodes,
    styles: [...layout.styles, ...page.styles],
    scripts: [...layout.scripts.map(s => s.props.src ? { ...s, props: { ...s.props, src: fromRoot(s.props.src) } } : s), ...page.scripts],
    queries: [...layout.queries, ...page.queries],
    templates: [...layout.templates, ...page.templates],
    meta: page.meta ?? {},
    layout: true,
  }
}

/**
 * @param {{ url: string, title: string }[]} menu
 * @param {string} [current]
 */
function menuList(menu, current) {
  const at = current == null ? null : '/' + String(current).replace(/^\//, '')
  return createNode(LIST, { ordered: false }, menu.map(item =>
    createNode(LIST_ITEM, {}, [createNode(LINK, { url: item.url, title: null, current: item.url === at }, [createNode(TEXT, { value: item.title })])])))
}

/** @param {unknown} url */
function fromRoot(url) {
  const s = String(url)
  return /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('/') || s.startsWith('#') || s === '' ? s : '/' + s.replace(/^\.\//, '')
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
