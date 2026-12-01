// eslint-disable
/** tableCell: begin */
export * from '../bean/tableCell.userName.tsx';
import { ITableCellOptionsUserName } from '../bean/tableCell.userName.tsx';
import 'zova-module-a-table';
declare module 'zova-module-a-table' {

    export interface ITableCellRecord {
      'basic-username:userName': ITableCellOptionsUserName;
    }


}
declare module 'zova-module-basic-username' {

        export interface TableCellUserName {
          /** @internal */
          get scope(): ScopeModuleBasicUsername;
        }

        export interface TableCellUserName {
          get $beanFullName(): 'basic-username.tableCell.userName';
          get $onionName(): 'basic-username:userName';
          get $onionOptions(): ITableCellOptionsUserName;
        }
}
/** tableCell: end */
/** tableCell: begin */
import type { TableCellUserName } from '../bean/tableCell.userName.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'basic-username.tableCell.userName': TableCellUserName;
  }
}
/** tableCell: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleBasicUsername extends BeanScopeBase {}

export interface ScopeModuleBasicUsername {
  util: BeanScopeUtil;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'basic-username': ScopeModuleBasicUsername;
  }






}

/** scope: end */
