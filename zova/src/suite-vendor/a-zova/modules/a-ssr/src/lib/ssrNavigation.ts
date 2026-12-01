import type {
  RouteLocationNormalizedGeneric,
  RouteLocationResolvedGeneric,
  Router,
} from '@cabloy/vue-router';

export function resolveCanonicalLocaleRoute(
  router: Router,
  route: TypeSsrNavigationRoute,
  locale: { normalize(value: unknown): string },
  defaultLocale: string,
): RouteLocationResolvedGeneric | undefined {
  if (!route.meta.locale || !route.matched.some(record => record.path.includes(':locale'))) return;
  const value = locale.normalize(route.params?.locale);
  const canonical = value === defaultLocale ? '' : value;
  if ((route.params?.locale ?? '') === canonical) return;
  // Resolve relative params against the actual matched alias, not its internal route name.
  const target = router.resolve(
    { params: { ...route.params, locale: canonical }, query: route.query, hash: route.hash },
    { ...route, name: undefined },
  );
  return target.fullPath !== route.fullPath ? target : undefined;
}

export type TypeSsrNavigationRoute = RouteLocationNormalizedGeneric | RouteLocationResolvedGeneric;

export interface ISsrNavigationSync {
  beforeEach(to: TypeSsrNavigationRoute): void;
  afterEach(to: TypeSsrNavigationRoute, from: TypeSsrNavigationRoute, failure: unknown): void;
}

export interface ISsrNavigationSyncOptions<L> {
  getLocale(): L;
  setLocale(locale: L): void;
  setProfile(route: TypeSsrNavigationRoute): void;
  setRouteLocale(route: TypeSsrNavigationRoute): void;
}

export function createSsrNavigationSync<L>(
  options: ISsrNavigationSyncOptions<L>,
): ISsrNavigationSync {
  const navigationLocales = new WeakMap<object, L>();
  return {
    beforeEach(to) {
      navigationLocales.set(to, options.getLocale());
      options.setProfile(to);
      options.setRouteLocale(to);
    },
    afterEach(to, from, failure) {
      const locale = navigationLocales.get(to);
      navigationLocales.delete(to);
      if (!failure) return;
      options.setProfile(from);
      if (locale !== undefined) {
        options.setLocale(locale);
      }
    },
  };
}
