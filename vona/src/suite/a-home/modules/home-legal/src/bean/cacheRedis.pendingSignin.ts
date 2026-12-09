import type { TableIdentity } from 'table-identity';
import type { IAuthTokenOptions } from 'vona-module-a-user';

import { CacheRedis, ServiceCacheRedisBase } from 'vona-module-a-cache';

export interface IPendingSignin {
  userId: TableIdentity;
  authId: TableIdentity;
  providerId?: number;
  authToken?: IAuthTokenOptions;
}

@CacheRedis({ ttl: 5 * 60 * 1000, updateAgeOnGet: false })
export class CacheRedisPendingSignin extends ServiceCacheRedisBase<string, IPendingSignin> {
  async consume(key: string): Promise<IPendingSignin | undefined> {
    const cache = this.__cacheInstance;
    const redisKey = this.getRedisKey(key);
    if (!cache || !redisKey) return;
    const value = await cache.getdel(redisKey);
    return value ? JSON.parse(value) : undefined;
  }
}
