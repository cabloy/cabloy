import type { IDecoratorEntityOptions } from 'vona-module-a-orm';

import { $makeMetadata, Api, v } from 'vona-module-a-openapiutils';
import { Entity, EntityBase } from 'vona-module-a-orm';
import { z } from 'zod';
import { ZovaRender } from 'zova-rest-cabloy-basic-admin';

import { $locale } from '../.metadata/locales.ts';

export interface IEntityOptionsOrderNoSequence extends IDecoratorEntityOptions {}

@Entity<IEntityOptionsOrderNoSequence>('commerceTradeOrderNoSequence', {
  openapi: { title: $locale('OrderNoSequence') },
  fields: {
    iid: $makeMetadata(ZovaRender.visible(false)),
    deleted: $makeMetadata(ZovaRender.visible(false)),
  },
})
export class EntityOrderNoSequence extends EntityBase {
  @Api.field(v.required(), v.min(8), v.max(8))
  dateKey: string;

  @Api.field(v.required(), z.number().int().positive())
  nextSequence: number;
}
