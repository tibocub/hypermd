/**
 * Fill the `{{path|filter:arg}}` holes of a template with one data item.
 * Runs on the source, before parsing, so holes work anywhere, attributes
 * included. A missing value becomes an empty string. Paths and filters are
 * listed in docs/syntax.md.
 *
 * @param {string} templateSource - a :::template body (props.templateSource)
 * @param {object} context - one item, e.g. { entity, content, tags, relations, index, route }
 * @returns {string} HyperMD source, ready for parse()
 */
export function interpolate(templateSource, context) {
  return templateSource.replace(/\{\{([^}]+)\}\}/g, (_, expr) => {
    const [path, ...filterParts] = expr.trim().split('|')
    const raw = resolvePath(path.trim(), context)
    return applyFilters(raw, filterParts.map(f => f.trim()))
  })
}

/** Dotted path in the context, plus `tags` (joined) and `tag:prefix` (first match, prefix removed). */
function resolvePath(path, context) {
  if (path.startsWith('tag:')) {
    const prefix = path.slice(4)
    const match = (context.tags ?? []).find(t => t.startsWith(prefix))
    return match ? match.slice(prefix.length) : ''
  }

  if (path === 'tags') {
    return (context.tags ?? []).join(' ')
  }

  const parts = path.split('.')
  let val = context
  for (const part of parts) {
    if (val == null) return ''
    val = val[part]
  }

  if (val == null) return ''
  return String(val)
}

function applyFilters(value, filters) {
  let out = value
  for (const filter of filters) {
    out = applyFilter(out, filter)
  }
  return out
}

function applyFilter(value, filter) {
  const colonIdx = filter.indexOf(':')
  const name = colonIdx >= 0 ? filter.slice(0, colonIdx) : filter
  const arg  = colonIdx >= 0 ? filter.slice(colonIdx + 1) : ''

  switch (name) {
    case 'truncate': {
      const n = parseInt(arg, 10) || 100
      return value.length > n ? value.slice(0, n) + '…' : value
    }

    case 'pubkey':
    case 'short': {
      return value.length > 8 ? value.slice(0, 8) + '…' : value
    }

    case 'date': {
      if (value === '') return '' // a missing date is not 1970
      const ts = Number(value)
      const d  = new Date(isNaN(ts) ? value : ts)
      if (isNaN(d.getTime())) return value

      switch (arg) {
        case 'relative': return formatRelative(d)
        case 'iso':      return d.toISOString()
        case 'short':    return d.toLocaleDateString()
        case 'time':     return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        default:         return d.toLocaleString()
      }
    }

    case 'uppercase':   return value.toUpperCase()
    case 'lowercase':   return value.toLowerCase()

    case 'default':
      return value.trim() ? value : arg

    case 'prefix':
      return arg + value

    case 'suffix':
      return value + arg

    default:
      return value
  }
}

function formatRelative(date) {
  const diff = Date.now() - date.getTime()
  const abs  = Math.abs(diff)
  const future = diff < 0

  const seconds = Math.floor(abs / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours   = Math.floor(minutes / 60)
  const days    = Math.floor(hours / 24)
  const weeks   = Math.floor(days / 7)
  const months  = Math.floor(days / 30)
  const years   = Math.floor(days / 365)

  let label
  if (seconds < 10)       label = 'just now'
  else if (seconds < 60)  label = `${seconds}s ago`
  else if (minutes < 60)  label = `${minutes}m ago`
  else if (hours < 24)    label = `${hours}h ago`
  else if (days === 1)    label = 'yesterday'
  else if (days < 7)      label = `${days} days ago`
  else if (weeks < 5)     label = `${weeks} weeks ago`
  else if (months < 12)   label = `${months} months ago`
  else                    label = `${years} year${years > 1 ? 's' : ''} ago`

  return future ? label.replace('ago', 'from now') : label
}