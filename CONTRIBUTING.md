# Contributing

Start from current main on a focused branch. Link the tracking issue in a draft pull request. Explain API changes, compatibility, test results and pending checks. Obtain independent review and check CI on the latest commit before integration.

- Use the root lockfile and npm workspaces. Run `npm ci` and `npm run check` from the repository root. Update both apps when changing their workspace package version. Keep the root and package MIT licenses in sync.
- Write strict TypeScript with explicit .js relative imports and type-only imports. Export public APIs from `packages/paper/src/index.ts`. Add contract tests and a consumer example for new public entry points. Keep generated files out of Git.
- Keep browser and UI dependencies in the apps or explicit adapters. Check public package exports and licenses before adding dependencies. Use original synthetic fixtures in tests. Keep private references, credentials and unreviewed third-party assets out of commits and build artifacts.
- For UI changes compare the built routes to the reference or previous build at desktop, mobile and breakpoint boundaries. Cover both locales, supported themes, keyboard and focus, error and empty states. Record the commit, routes, screenshots and independent visual review.
- Publication and deployment are separate from development. Preserve the designated release approval process.
