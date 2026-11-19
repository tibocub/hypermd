# Contributing

1. Run the tests on both runtimes:

   ```bash
   npm test
   npm run test:bare
   ```

2. Add a test in `test/*.test.js` for any change in behaviour. A new node type also needs a case in
   `src/html.js`; `test/html.test.js` checks this.
3. Update [docs/syntax.md](docs/syntax.md) when you add or change syntax, and
   [docs/build.md](docs/build.md) when you change the builder.
4. Comment only the why that the code can't show.

The code must run on Node and on Bare, so don't rely on the `process` global or Node-only imports.
Only `src/build.js` may touch the filesystem.
