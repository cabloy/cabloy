import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerFormFieldSkuMatrixProps } from '../../component/formFieldSkuMatrix/controller.tsx';

import { ControllerFormFieldSkuMatrix } from '../../component/formFieldSkuMatrix/controller.tsx';
export type ZFormFieldSkuMatrixProps = {
  controllerRef?: (ref: ControllerFormFieldSkuMatrix) => void;
} & ControllerFormFieldSkuMatrixProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerFormFieldSkuMatrixProps,
  keyof typeof ControllerFormFieldSkuMatrix.$propsDefault
>;
declare module 'zova-module-commerce-catalog' {
  export interface ControllerFormFieldSkuMatrix {
    $props: ControllerInnerProps;
  }
}

export const ZFormFieldSkuMatrix = defineComponent((_props: ZFormFieldSkuMatrixProps) => {
  useController(ControllerFormFieldSkuMatrix, undefined, undefined);
  return () => {};
}, prepareComponentOptions(ControllerFormFieldSkuMatrix.$componentOptions));
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'commerce-catalog:formFieldSkuMatrix': ControllerFormFieldSkuMatrixProps;
  }
}
