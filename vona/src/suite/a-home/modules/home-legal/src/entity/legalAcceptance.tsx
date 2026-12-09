import type { TableIdentity } from 'table-identity';
import type { IDecoratorEntityOptions } from 'vona-module-a-orm';

import { Api, v } from 'vona-module-a-openapiutils';
import { Entity, EntityBase } from 'vona-module-a-orm';

export interface IEntityOptionsLegalAcceptance extends IDecoratorEntityOptions {}

@Entity<IEntityOptionsLegalAcceptance>('homeLegalLegalAcceptance')
export class EntityLegalAcceptance extends EntityBase {
  @Api.field(v.tableIdentity())
  userId: TableIdentity;

  @Api.field()
  legalVersion: string;
}
