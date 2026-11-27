import type { IResourceTableCellOptionsBase } from 'zova-module-a-openapi';
import type {
  IJsxRenderContextTableCell,
  ITableCellRender,
  NextTableCellRender,
} from 'zova-module-a-table';

import { BeanBase } from 'zova';
import { TableCell } from 'zova-module-a-table';

import type { components } from '../api/openapi/types.ts';

type SkuAttributeSnapshot =
  components['schemas']['commerce-trade.dto.orderLineSkuAttributeSnapshot'];

declare module 'zova-module-a-openapi' {
  export interface IResourceTableCellRecord {
    'commerce-trade:skuAttributes'?: ITableCellOptionsSkuAttributes;
  }
}

export interface ITableCellOptionsSkuAttributes extends IResourceTableCellOptionsBase {}

@TableCell<ITableCellOptionsSkuAttributes>()
export class TableCellSkuAttributes extends BeanBase implements ITableCellRender {
  render(
    options: ITableCellOptionsSkuAttributes,
    _renderContext: IJsxRenderContextTableCell,
    next: NextTableCellRender,
  ) {
    const attributes = next() as SkuAttributeSnapshot[] | undefined;
    return (
      <div class={this.$cssMerge('whitespace-normal wrap-break-word', options.class)}>
        {attributes?.length
          ? attributes.map(({ name, value }) => <div>{`${name}: ${value}`}</div>)
          : '—'}
      </div>
    );
  }
}
