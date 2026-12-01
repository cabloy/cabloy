import type { IResourceTableCellOptionsBase } from 'zova-module-a-openapi';
import type { IJsxRenderContextTableCell, ITableCellRender } from 'zova-module-a-table';

import { BeanBase } from 'zova';
import { TableCell } from 'zova-module-a-table';
import { resolveImagePreviewUrl } from 'zova-module-basic-image';

declare module 'zova-module-a-openapi' {
  export interface IResourceTableCellRecord {
    'basic-username:userName'?: ITableCellOptionsUserName;
  }
}

export interface ITableCellOptionsUserName extends IResourceTableCellOptionsBase {
  relationName?: string;
}

interface IUserNameValue {
  displayName?: unknown;
  name?: unknown;
  avatar?: unknown;
}

function nonBlank(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

@TableCell<ITableCellOptionsUserName>({
  class: 'inline-flex min-w-0 max-w-full items-center gap-2',
})
export class TableCellUserName extends BeanBase implements ITableCellRender {
  render(
    options: ITableCellOptionsUserName,
    { cellContext, $celScope }: IJsxRenderContextTableCell,
  ) {
    let user: unknown = cellContext.getValue();
    const row = cellContext.row.original;
    if (!this._isUserNameValue(user)) {
      if (options.relationName) {
        user = row[options.relationName];
      } else if (cellContext.column.id === 'name') {
        user = { name: user, avatar: row.avatar };
      }
    }
    if (!this._isUserNameValue(user)) return $celScope.fallbackValue;
    const name = nonBlank(user.displayName) ?? nonBlank(user.name);
    if (!name) return $celScope.fallbackValue;
    const src =
      resolveImagePreviewUrl(nonBlank(user.avatar), this.sys.config.api.baseURL) ??
      this.bean.scope('home-base').config.avatar.empty;
    return (
      <div class={options.class}>
        <img class="size-6 shrink-0 rounded-full object-cover" src={src} alt="" />
        <span class="min-w-0 truncate">{name}</span>
      </div>
    );
  }

  private _isUserNameValue(value: unknown): value is IUserNameValue {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
