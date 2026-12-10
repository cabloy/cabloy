// eslint-disable
/** controller: begin */
export * from '../component/formFieldSwitch/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-basic-switch' {

        export interface ControllerFormFieldSwitch {
          /** @internal */
          get scope(): ScopeModuleBasicSwitch;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerFormFieldSwitch } from '../component/formFieldSwitch/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'basic-switch.controller.formFieldSwitch': ControllerFormFieldSwitch;
  }
}
/** controller: end */

/** components: begin */
export * from './component/formFieldSwitch.ts';
import { ZFormFieldSwitch } from './component/formFieldSwitch.ts';
export const components = {
  'formFieldSwitch': ZFormFieldSwitch,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'basic-switch:formFieldSwitch': ControllerFormFieldSwitch;
}
export interface IZovaComponentRecord {
  'basic-switch:formFieldSwitch': typeof ZFormFieldSwitch;
}
}
/** components: end */
/** tableCell: begin */
export * from '../bean/tableCell.switch.tsx';
import { ITableCellOptionsSwitch } from '../bean/tableCell.switch.tsx';
import 'zova-module-a-table';
declare module 'zova-module-a-table' {

    export interface ITableCellRecord {
      'basic-switch:switch': ITableCellOptionsSwitch;
    }


}
declare module 'zova-module-basic-switch' {

        export interface TableCellSwitch {
          /** @internal */
          get scope(): ScopeModuleBasicSwitch;
        }

        export interface TableCellSwitch {
          get $beanFullName(): 'basic-switch.tableCell.switch';
          get $onionName(): 'basic-switch:switch';
          get $onionOptions(): ITableCellOptionsSwitch;
        }
}
/** tableCell: end */
/** tableCell: begin */
import type { TableCellSwitch } from '../bean/tableCell.switch.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'basic-switch.tableCell.switch': TableCellSwitch;
  }
}
/** tableCell: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleBasicSwitch extends BeanScopeBase {}

export interface ScopeModuleBasicSwitch {
  util: BeanScopeUtil;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'basic-switch': ScopeModuleBasicSwitch;
  }






}

/** scope: end */
