// The only module that touches the filesystem, so it is not exported from index.js.
// Documented in docs/build.md.

import fs from 'fs'
import path from 'path'
import { parse } from './parser.js'
import { createNode, plainText } from './nodes.js'
import { renderPage, escapeHTML } from './html.js'
import { applyLayout, siteMenu } from './site.js'

/** @import { HyperNode, HyperDocument } from './nodes.js' */

const MANIFEST = '.hypermd-build'

/**
 * Build a folder of .hmd pages into a static HTML site: pages become .html,
 * other files are copied, `_layout.hmd` wraps every page, and index.html,
 * 404.html, sitemap.xml and .nojekyll are added as needed. Files the previous
 * build wrote and this one did not are deleted; nothing else in outDir is touched.
 *
 * @param {string} inDir - source folder
 * @param {string} [outDir] - default `<inDir>/_site`
 * @param {object} [opts]
 * @param {string} [opts.url] - the site's public address; enables sitemap.xml
 *   and a <base href> in 404.html
 * @returns {{ pages: string[], files: string[], removed: string[] }} site-relative
 *   paths of the pages written, files copied and old files deleted
 * @throws if inDir is not a folder, or on a read or write error
 */
export function build(inDir, outDir = path.join(inDir, '_site'), opts = {}) {
  if (!fs.statSync(inDir).isDirectory()) throw new Error(`not a folder: ${inDir}`)
  const skip = path.resolve(outDir)
  const sources = walk(inDir, '', skip)
  const css = sources.filter(rel => !rel.includes('/') && rel.endsWith('.css')).sort()
  const base = opts.url ? String(opts.url).replace(/\/?$/, '/') : null
  /** @type {string[]} */
  const written = []
  /** @type {string[]} */
  const files = []
  /** @type {(rel: string, data: string | Uint8Array) => void} */
  const out = (rel, data) => { write(outDir, rel, data); written.push(rel) }

  /** @param {string} rel */
  const isPartial = rel => rel.endsWith('.hmd') && /** @type {string} */ (rel.split('/').pop()).startsWith('_') // split gives at least one part


  /** @type {{ path: string, doc: HyperDocument }[]} */
  const entries = []
  for (const rel of sources) {
    if (isPartial(rel)) continue
    if (rel.endsWith('.hmd')) {
      entries.push({ path: rel, doc: parse(fs.readFileSync(path.join(inDir, rel), 'utf8')) })
    } else {
      out(rel, fs.readFileSync(path.join(inDir, rel)))
      files.push(rel)
    }
  }

  // Made as nodes, not markdown, so odd file names can't break them
  /** @param {string} value */
  const text = value => createNode('Text', { value })
  /** @param {string} url @param {string} label */
  const link = (url, label) => createNode('Link', { url }, [text(label)])
  if (!entries.some(e => e.path === 'index.hmd')) {
    const items = entries.filter(e => e.path !== '404.hmd')
      .map(e => createNode('ListItem', {}, [link('/' + e.path, e.path.replace(/\.hmd$/, ''))]))
    const title = path.basename(path.resolve(inDir))
    entries.push({ path: 'index.hmd', doc: doc([createNode('Heading', { depth: 1 }, [text(title)]), createNode('List', {}, items)]) })
  }
  if (!entries.some(e => e.path === '404.hmd')) {
    entries.push({ path: '404.hmd', doc: doc([
      createNode('Heading', { depth: 1 }, [text('Page not found')]),
      createNode('Paragraph', {}, [link('/index.hmd', 'Back to the home page')]),
    ]) })
  }

  const layoutFile = path.join(inDir, '_layout.hmd')
  const layout = sources.includes('_layout.hmd') ? parse(fs.readFileSync(layoutFile, 'utf8')) : null
  const listed = entries.filter(e => e.path !== '404.hmd')
  const menu = siteMenu(listed)

  /** @type {string[]} */
  const pages = []
  for (const { path: rel, doc: page } of entries) {
    const up = '../'.repeat(rel.split('/').length - 1)
    const full = layout ? applyLayout(layout, page, { menu, current: rel }) : page
    const html = renderPage(full, {
      styles: css.map(c => up + c),
      scripts: full.scripts.filter(s => s.props.src).map(s => pageHref(String(s.props.src), up)),
      href: url => pageHref(url, up),
      // GitHub Pages serves 404.html at any depth: its relative links need the site root
      base: rel === '404.hmd' && base ? base : undefined,
    })
    out(htmlPath(rel), html)
    pages.push(htmlPath(rel))
  }

  if (base) {
    /** @param {string} rel */
    const loc = rel => base + encodeURI(htmlPath(rel).replace(/(^|\/)index\.html$/, '$1'))
    const urls = menu.map(m => `<url><loc>${escapeHTML(loc(m.path))}</loc></url>`)
    out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
  }

  // GitHub Pages: serve files and folders starting with `_` as they are
  out('.nojekyll', '')
  const removed = removeStale(outDir, written)
  write(outDir, MANIFEST, JSON.stringify(written, null, 1))
  return { pages, files, removed }
}

/**
 * Rewrite an address for the built site: `.hmd` → `.html`, and `/x` → `up + x`.
 * Addresses with a scheme, `//host` and `#anchor` are left alone.
 * @param {string} url
 * @param {string} [up] - `../` per folder level of the page
 * @returns {string}
 */
export function pageHref(url, up = '') {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//') || url.startsWith('#')) return url
  const [, file, rest] = /** @type {RegExpMatchArray} */ (url.match(/^([^?#]*)(.*)$/s)) // matches any string
  const target = file.startsWith('/') ? up + file.slice(1) : file
  return (target.endsWith('.hmd') ? htmlPath(target) : target) + rest
}

/** @param {string} rel */
function htmlPath(rel) {
  return rel.replace(/\.hmd$/, '.html')
}

/**
 * @param {HyperNode[]} nodes - the first is the title heading
 * @returns {HyperDocument}
 */
function doc(nodes) {
  return { nodes, styles: [], scripts: [], queries: [], templates: [], meta: { title: plainText(nodes[0]) } }
}

/**
 * Delete what the previous build wrote and this one did not, and folders left empty.
 * @param {string} outDir
 * @param {string[]} written
 * @returns {string[]}
 */
function removeStale(outDir, written) {
  const root = path.resolve(outDir)
  /** @type {unknown} */
  let before = []
  try {
    before = JSON.parse(fs.readFileSync(path.join(outDir, MANIFEST), 'utf8'))
  } catch {}
  if (!Array.isArray(before)) return []
  const keep = new Set(written)
  const removed = []
  for (const rel of before) {
    if (typeof rel !== 'string' || keep.has(rel)) continue
    const file = path.resolve(root, ...rel.split('/'))
    if (!file.startsWith(root + path.sep)) continue // a hand-edited manifest can't reach outside
    try {
      if (!fs.lstatSync(file).isFile()) continue
      fs.unlinkSync(file)
      removed.push(rel)
    } catch {
      continue // already gone
    }
    for (let dir = path.dirname(file); dir.startsWith(root + path.sep); dir = path.dirname(dir)) {
      try { fs.rmdirSync(dir) } catch { break } // not empty
    }
  }
  return removed
}

/**
 * Site-relative file paths, always with `/`.
 * @param {string} root
 * @param {string} rel
 * @param {string} skip - resolved folder to leave out
 * @returns {string[]}
 */
function walk(root, rel, skip) {
  /** @type {string[]} */
  const out = []
  for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const child = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      if (path.resolve(root, child) !== skip) out.push(...walk(root, child, skip))
    } else {
      out.push(child)
    }
  }
  return out
}

/**
 * @param {string} outDir
 * @param {string} rel
 * @param {string | Uint8Array} data
 */
function write(outDir, rel, data) {

  const to = path.join(outDir, ...rel.split('/'))
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.writeFileSync(to, data)
}
