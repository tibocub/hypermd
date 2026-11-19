/**
 * Where a ::script{src} or ::style{src} comes from is up to the host
 * (a Hypergraph read in HyperBBS, a file or a fetch elsewhere).
 *
 * @callback ExternalLoader
 * @param {string} src - the `src` attribute, as written
 * @param {"script" | "style"} kind
 * @returns {Promise<string>} the source text; JSON for a style, in the shape
 *   of a :::style body
 */

/**
 * Load every external script and style of a document through `loader`, all
 * at once, filling `props.source` (scripts) or `props.rules` (styles) in place.
 * Run it before applyStyles().
 *
 * A failed load does not throw: it warns, leaves that node empty and sets
 * `props._loadError`, so one broken file doesn't break the page.
 *
 * @example
 * const doc = parse(source)
 * await resolveExternals(doc, src => readFile(src, 'utf8'))
 * applyStyles(doc.nodes, doc.styles)
 *
 * @param {{ scripts: object[], styles: object[] }} doc - from parse()
 * @param {ExternalLoader} loader
 * @returns {Promise<void>}
 */
export async function resolveExternals(doc, loader) {
  const scriptJobs = doc.scripts
    .filter(node => node.props.src && !node.props.source)
    .map(node => resolveScript(node, loader))

  const styleJobs = doc.styles
    .filter(node => node.props.src && isEmptyRules(node.props.rules))
    .map(node => resolveStyle(node, loader))

  await Promise.all([...scriptJobs, ...styleJobs])
}

async function resolveScript(node, loader) {
  try {
    node.props.source = await loader(node.props.src, 'script')
  } catch (e) {
    console.warn(`[hypermd] failed to load external script "${node.props.src}":`, e.message)
    node.props.source = ''
    node.props._loadError = e.message
  }
}

async function resolveStyle(node, loader) {
  try {
    const raw = await loader(node.props.src, 'style')
    const parsed = JSON.parse(raw.trim())
    if (typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('external style source must be a JSON object')
    }
    node.props.rules = parsed
  } catch (e) {
    console.warn(`[hypermd] failed to load external style "${node.props.src}":`, e.message)
    node.props.rules = {}
    node.props._loadError = e.message
  }
}

function isEmptyRules(rules) {
  return !rules || Object.keys(rules).length === 0
}