# Zova Vue Runtime Compatibility Patch

Cabloy Basic's Zova workspace applies a version-specific pnpm patch to `@cabloy/vue-runtime-core@3.5.57`. This backports two fixes from the Cabloy Vue fork without publishing a new npm package or requiring another local checkout. The patch is scoped to Zova; Vona's workspace and the Vue resolver aliases are unchanged.

## Patch boundary

| Cabloy Vue fork source                  | Backported behavior                                                                                                                                                                                  |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `4b6dba15c` (`rendererTemplateRef.ts`)  | Do not suppress a component callback ref because the component uses `inheritAttrs: false`.                                                                                                           |
| `af182aa2e` (`componentRenderUtils.ts`) | With `inheritAttrs: 'auto'`, forward event listeners and scalar attrs alongside the existing `class`, `style`, and `nativeOn*` support. Do not automatically forward ordinary object/function attrs. |

The [patch](../../zova/patches/@cabloy__vue-runtime-core@3.5.57.patch) applies only these changes to the published package's development and production CJS entries and its ESM bundler entry. It leaves types, package versions, `inheritAttrs: false` forwarding, and explicit renderer spreads unchanged. For authoring guidance, see the [Component Props Guide](../../repo-docs/frontend/component-props-guide.md#choose-automatic-or-explicit-attribute-forwarding).

## Clean-install evidence

At Cabloy Basic `77b55cdb69`, the unpatched lockfile install built both Basic SSR/REST pairs, but only 4 of 13 focused E2E tests passed: the Card lost expected SSR attrs and the Reka Primitive callback ref probe stayed pending. With the patch as the only Zova dependency change, a separate checkout and fresh pnpm store reproduced the following on Node 24.11.0 and pnpm 12.14.0:

- Zova `pnpm install --frozen-lockfile` applied the patch without rewriting the candidate lockfile. The working manifest came from the normal `deps:zova` bootstrap, not from a modified dependency tree.
- `npm run tsc:zova` and `npm run build:zova` passed. The latter published both Basic Admin and Web SSR/REST pairs.
- After the normal Vona dependency sync, `npm run test:e2e -- shadcn-vue-poc routed-dialog reka-ui-regression` passed all 13 tests (3 + 4 + 6).

## Maintenance

When changing the resolved runtime-core version, check whether the target already includes both fixes. If it does, remove the compatibility patch and regenerate the lockfile with pnpm; if not, review and regenerate the patch against the new published package using `pnpm patch` and `pnpm patch-commit`. Verify the resolved CJS and ESM entries, the paired build, and the same E2E selection from a clean installation. Do not copy files into `node_modules` to make this check pass.
