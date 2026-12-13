import staticCache from '@cabloy/koa-static-cache';

export async function lookupStaticCache(
  ctx: { method: string; path: string },
  options: { dir: string; prefix?: string },
) {
  let key: string | undefined;
  let candidate: { dir: string; filename: string } | undefined;
  // koa-static-cache 6.0.1 checks the normalized key before dynamic resolution.
  // Record both decisions without letting the factory load or serve a file.
  const lookup = staticCache({
    ...options,
    preload: false,
    files: {
      get(name: string) {
        key = name;
        return undefined;
      },
      set() {
        throw new Error('static file lookup must not write to the cache');
      },
    },
    async getFullPath(_ctx, dir: string, filename: string) {
      candidate = { dir, filename };
    },
  });
  await lookup({ method: ctx.method, path: ctx.path }, async () => {});
  return { key, candidate };
}
