// npm run typecheck: tsc in strict mode over src/ and bin/ (jsconfig.json) reports no error.

import test from 'brittle'

if (typeof Bare !== 'undefined') {
  test('typecheck: skipped on Bare (a Node script)', t => t.pass('skipped on Bare'))
} else {
  const { spawnSync } = await import('child_process')
  const { createRequire } = await import('module')
  const { fileURLToPath } = await import('url')
  const root = fileURLToPath(new URL('..', import.meta.url))

  test('typecheck: src/ and bin/ have no type error', { timeout: 120000 }, t => {
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
    const res = spawnSync(process.execPath, [tsc, '-p', 'jsconfig.json'], { cwd: root, encoding: 'utf8' })
    t.is(res.status, 0, res.stdout.split('\n').slice(0, 20).join('\n') || 'no error')
  })
}
