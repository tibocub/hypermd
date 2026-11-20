# CLAUDE.md

HyperMD parses `.hmd` (Markdown plus directives) into a HyperDOM tree, renders it to HTML, and
builds static sites. See [README.md](README.md).

## Tests

```bash
npm test           # Node
npm run test:bare  # Bare: run both
```

- Code must run on Node and Bare. Bare has no `process` global; `fs` and `path` come through the
  `imports` map in `package.json`.
- `test/html.test.js` fails if a node type in `src/nodes.js` has no HTML case.
- **Types**: `npm run typecheck` (tsc strict over `src/` and `bin/`, `jsconfig.json`) must pass with
  no error; `test/typecheck.test.js` fails otherwise. Real types in JSDoc (`@typedef`), not `object`
  or `any`; a cast `/** @type {T} */ (x)` only where the checker can't see what the code knows, with
  a one-line reason. New public types are re-exported from `src/index.js`.

- HyperBBS links to this folder (`node_modules/hypermd`), so changes reach it at once. When you
  change the parser's output, also run HyperBBS's tests, including
  `test/brittle/media/hypermd-media-parse.js` for media.

## Comments

Keep a comment only when it explains why, and the code can't show it. No history, dates, names
or restated code. Public functions get complete JSDoc.

## Docs

- [README.md](README.md): overview and API
- [docs/syntax.md](docs/syntax.md): every directive and option. Update it with any syntax change.
- [docs/build.md](docs/build.md): `hypermd build`
- HyperBBS's README describes how the terminal renderer draws the format. Keep it in step when
  adding directives; its terminal renderer drops node types it has no mapping for.
