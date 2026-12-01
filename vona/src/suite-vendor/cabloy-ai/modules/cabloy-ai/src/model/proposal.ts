import type { IDecoratorModelOptions } from 'vona-module-a-orm';

import { BeanModelBase, Model } from 'vona-module-a-orm';

import { EntityProposal } from '../entity/proposal.tsx';

export interface IModelOptionsProposal extends IDecoratorModelOptions<EntityProposal> {}

@Model<IModelOptionsProposal>({ entity: EntityProposal, disableDeleted: true })
export class ModelProposal extends BeanModelBase<EntityProposal> {}
