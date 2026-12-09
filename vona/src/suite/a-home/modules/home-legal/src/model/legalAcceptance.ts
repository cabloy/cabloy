import type { IDecoratorModelOptions } from 'vona-module-a-orm';

import { BeanModelBase, Model } from 'vona-module-a-orm';

import { EntityLegalAcceptance } from '../entity/legalAcceptance.tsx';

export interface IModelOptionsLegalAcceptance extends IDecoratorModelOptions<EntityLegalAcceptance> {}

@Model<IModelOptionsLegalAcceptance>({
  entity: EntityLegalAcceptance,
  cache: { entity: false, query: false },
})
export class ModelLegalAcceptance extends BeanModelBase<EntityLegalAcceptance> {}
