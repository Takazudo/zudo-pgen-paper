# Changelog

## 0.1.1

### Release recovery

The 0.1.0 release stopped before npm upload when its GitHub draft lost its tag association. That version remains reserved and cannot be retried. Version 0.1.1 uses a fresh release identity. The workflow now verifies the draft ID, tag and target commit after each release update.

### Compatibility and migration

The public API and Drawing v1 format are unchanged from the 0.1.0 candidate. No migration is required. Paper includes typed ESM exports for building and validating drawings, rendering to Canvas or SVG and converting drawings to editable layers.

The root entry loads without a DOM. Guest scripts require a dedicated worker bundled with `quickjs-emscripten-core` and `@jitl/quickjs-singlefile-browser-release-sync`, both at `0.32.0`.

## 0.1.0

### First release

- Build and validate Drawing v1 data with rectangles, ellipses and cubic Bézier paths. Use geometry queries and seeded randomness to create repeatable drawings.
- Render to Canvas, export SVG or convert a drawing to editable layers with `toPgen`.
- Run trusted callbacks with `runTrusted`. For external scripts, use `createGuestRunner` with a dedicated worker and QuickJS execution limits.

### Compatibility and migration

This is the first release, so no migration is required. The ESM package includes TypeScript declarations and loads without a DOM. The drawing format is versioned independently of the package.

Guest execution requires bundling `@takazudo/zudo-pgen-paper/worker` with both optional peers, `quickjs-emscripten-core` and `@jitl/quickjs-singlefile-browser-release-sync`, at version `0.32.0`.
