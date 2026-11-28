import type { IDecoratorModelOptions } from 'vona-module-a-orm';

import { BeanModelBase, Model } from 'vona-module-a-orm';

import { EntityOrderNoSequence } from '../entity/orderNoSequence.tsx';

export interface IModelOptionsOrderNoSequence extends IDecoratorModelOptions<EntityOrderNoSequence> {}

@Model<IModelOptionsOrderNoSequence>({
  entity: EntityOrderNoSequence,
})
export class ModelOrderNoSequence extends BeanModelBase<EntityOrderNoSequence> {}
