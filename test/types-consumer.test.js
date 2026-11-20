// The published .d.ts (npm run types) work in a strict TypeScript project that installed no @types of its
// own ("types": []), reached through package exports as a user would: no error on right use, an error on a
// typo (so the types really load, not any).

import test from 'brittle'

if (typeof Bare !== 'undefined') {
  test('types consumer: skipped on Bare (a Node script)', t => t.pass('skipped on Bare'))
} else {
  const fs = await import('fs')
  const os = await import('os')
  const path = await import('path')
  const { spawnSync } = await import('child_process')
  const { createRequire } = await import('module')
  const { fileURLToPath } = await import('url')
  const root = fileURLToPath(new URL('..', import.meta.url))

  const GOOD = `import { parse, renderPage, applyLayout, siteMenu, resolveExternals, interpolate, type HyperNode, type ParsedDocument } from 'hypermd'
import { build, pageHref } from 'hypermd/src/build.js'

export async function main (): Promise<string> {
  const doc: ParsedDocument = parse('# Hi')
  const first: HyperNode = doc.nodes[0]
  await resolveExternals(doc, async (src, kind) => kind === 'style' ? '{}' : src)
  const menu = siteMenu([{ path: 'index.hmd', doc }])
  const page = applyLayout(doc, doc, { menu, current: 'index.hmd' })
  const { pages } = build('site', undefined, { url: 'https://x/' })
  return renderPage(page, { title: first.type, href: url => pageHref(url) }) + interpolate('{{a}}', { a: 1 }) + pages.join()
}
`
  const BAD = `import { parse } from 'hypermd'

export function typo (): void {
  parse('# Hi').nodez.length
}
`

  test('types consumer: no @types installed, strict, node16; right use passes, a typo fails', { timeout: 300000 }, t => {
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
    const node = args => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
    const built = node([tsc, '-p', 'jsconfig.json', '--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir', 'dist/types'])
    t.is(built.status, 0, 'npm run types: ' + built.stdout.slice(0, 2000))

    const dir = fs.mkdtempSync(path.join(process.env.HG_TEST_TMP || os.tmpdir(), 'hmd-types-'))
    const link = path.join(dir, 'node_modules', 'hypermd')
    fs.mkdirSync(path.dirname(link))
    fs.symlinkSync(root, link, 'junction')
    t.teardown(() => {
      // Only the link itself goes (rmdir on a junction leaves its target alone); the folder only once it's gone.
      try { process.platform === 'win32' ? fs.rmdirSync(link) : fs.unlinkSync(link) } catch {}
      if (!fs.existsSync(link)) fs.rmSync(dir, { recursive: true, force: true })
    })

    fs.writeFileSync(path.join(dir, 'package.json'), '{ "type": "module" }')
    fs.writeFileSync(path.join(dir, 'good.mts'), GOOD)
    fs.writeFileSync(path.join(dir, 'bad.mts'), BAD)
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({
      compilerOptions: { strict: true, module: 'node16', moduleResolution: 'node16', target: 'ES2022', types: [], noEmit: true },
      files: ['good.mts', 'bad.mts'],
    }))

    const res = spawnSync(process.execPath, [tsc, '-p', path.join(dir, 'tsconfig.json')], { cwd: dir, encoding: 'utf8' })
    const errors = res.stdout.split('\n').filter(line => line.includes('error TS'))
    t.alike(errors.filter(line => !line.startsWith('bad.mts')), [], 'no error in good.mts or in the published types')
    t.ok(errors.some(line => line.startsWith('bad.mts') && line.includes('nodez')), 'doc.nodez is an error: ' + errors.join('\n'))
  })
}
