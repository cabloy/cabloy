import type { ZovaSys } from 'zova';

export const config = (_sys: ZovaSys) => {
  return {
    layout: {
      sidebar: {
        width: 360,
        bodyReadyObserver: false,
        breakpoint: 1023,
        leftOpenPCCapability: false,
        leftOpenPCFallback: false,
      },
      navbar: {
        height: 64,
      },
    },
    tabs: {
      scene: 'web',
      max: 6,
      maxItems: 6,
      cache: false,
    },
  };
};
