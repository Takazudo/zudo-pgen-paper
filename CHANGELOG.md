# Changelog

## 0.1.0

### First release

- Build and validate Drawing v1 data with rectangles, ellipses and cubic Bézier paths. Use geometry queries and seeded randomness to create repeatable drawings.
- Render to Canvas, export SVG or convert a drawing to editable layers with `toPgen`.
- Run trusted callbacks with `runTrusted`. For external scripts, use `createGuestRunner` with a dedicated worker and QuickJS execution limits.

### Compatibility and migration

This is the first release, so no migration is required. The ESM package includes TypeScript declarations and loads without a DOM. The drawing format is versioned independently of the package.

Guest execution requires bundling `@takazudo/zudo-pgen-paper/worker` with both optional peers, `quickjs-emscripten-core` and `@jitl/quickjs-singlefile-browser-release-sync`, at version `0.32.0`.
