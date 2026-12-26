# Paper documentation

Use Node 26.15.0 and the root workspace lockfile. From the repository root run `npm ci`, then `npm run check`. For local editing run `npm run build:package` followed by `npm run dev -w apps/docs`.

Keep matching MDX paths under `src/content/docs` and `src/content/docs-ja`. Write complete, trusted TypeScript examples in fenced ts blocks. The prebuild compares both locales, compiles each shared snippet against the workspace package and runs Node examples. Start browser blocks with `// browser` and the dedicated worker with `// paper-worker.ts`. These compile against DOM and WebWorker respectively and bundle in memory. GitHub Actions also executes them in Chromium. To repeat locally after building Paper, run `npm run test:examples -w apps/docs -- --browser`. Set `CHROME_PATH` to a Chromium executable if it is outside the standard Linux paths. Keep examples deterministic and free of network or filesystem effects. Never put external guest source in executable fences.

The workspace build runs `zfb build --strict-broken`. Inspect both homepages, the search index and the static output under `apps/docs/dist`. The guide at `/docs/reference/playground/` is separate from the interactive route reserved at `/docs/playground/`.
