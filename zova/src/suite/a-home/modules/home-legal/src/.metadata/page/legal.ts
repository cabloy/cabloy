import { z } from 'zod';
import { createZovaComponentPage } from 'zova';

import { ControllerPageLegal } from '../../page/legal/controller.tsx';
import { ControllerPageLegalSchemaQuery } from '../../page/legal/controller.tsx';
export namespace NSControllerPageLegal {
  export const querySchema = ControllerPageLegalSchemaQuery;
  export type QueryInput = z.input<typeof ControllerPageLegalSchemaQuery>;
  export type QueryOutput = z.output<typeof ControllerPageLegalSchemaQuery>;
}

export const ZPageLegal = createZovaComponentPage(ControllerPageLegal, undefined, undefined);
