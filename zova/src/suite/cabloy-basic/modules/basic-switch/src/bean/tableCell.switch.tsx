import type { IResourceTableCellOptionsBase } from 'zova-module-a-openapi';
import type {
  IJsxRenderContextTableCell,
  ITableCellRender,
  NextTableCellRender,
} from 'zova-module-a-table';

import { BeanBase } from 'zova';
import { TableCell } from 'zova-module-a-table';

declare module 'zova-module-a-openapi' {
  export interface IResourceTableCellRecord {
    'basic-switch:switch'?: ITableCellOptionsSwitch;
  }
}

export interface ITableCellOptionsSwitch extends IResourceTableCellOptionsBase {
  ariaLabel?: string;
}

@TableCell<ITableCellOptionsSwitch>()
export class TableCellSwitch extends BeanBase implements ITableCellRender {
  render(
    options: ITableCellOptionsSwitch,
    renderContext: IJsxRenderContextTableCell,
    _next: NextTableCellRender,
  ) {
    const { $celScope } = renderContext;
    return (
      <input
        type="checkbox"
        role="switch"
        class={this.$cssMerge('toggle toggle-sm toggle-secondary', options.class)}
        checked={Boolean($celScope.value)}
        disabled
        aria-label={options.ariaLabel ?? ($celScope.property?.title || $celScope.name)}
      ></input>
    );
  }
}
