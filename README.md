# zudo-pgen-paper

An independent drawing library.

The [public package](packages/paper/README.md) constructs and checks versioned drawing data. Read the [drawing contract](CONTRACT.md) for coordinates, command semantics and execution boundaries. Rendering, geometry operations and isolated execution are separate implementation stages.

## Development

Use Node 26.15.0 and npm. Keep optional dependencies enabled for ZFB and TypeScript.

```sh
npm ci
npm run check
```

| Command                 | Result                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run build:package` | ESM and declarations in `packages/paper/dist`                                                        |
| `npm run typecheck`     | Check the DOM-free library and both apps                                                             |
| `npm test`              | Build and exercise the public package contract                                                       |
| `npm run build`         | Build the package and both ZFB apps, then verify the static responses                                |
| `npm run test:pack`     | Pack, install offline in a fresh consumer, compile strict TypeScript and run Node and Worker imports |
| `npm run format:check`  | Check source formatting                                                                              |

`apps/docs` and `apps/demo` are private npm workspaces. Both use ZFB 10.2.0 with the matching runtime, built-in zudo-wind v1 and the `@takazudo/zfb/zudo-react` JSX runtime. After building the package, run `npm run dev -w apps/docs` or `npm run dev -w apps/demo`. The bootstrap routes are JSON fixtures at `/paper.json` and `/example.json`, respectively. Interactive pages are tracked in [#6](https://github.com/Takazudo/zudo-pgen-paper/issues/6), [#7](https://github.com/Takazudo/zudo-pgen-paper/issues/7) and [#8](https://github.com/Takazudo/zudo-pgen-paper/issues/8).

See [Contributing](CONTRIBUTING.md) and the [MIT license](LICENSE).
