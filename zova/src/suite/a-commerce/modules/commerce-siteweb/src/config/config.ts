import type { ZovaSys } from 'zova';

export const config = (_sys: ZovaSys) => {
  return {
    tabs: {
      scene: 'web',
      max: 6,
      maxItems: 6,
      cache: false,
    },
  };
};
