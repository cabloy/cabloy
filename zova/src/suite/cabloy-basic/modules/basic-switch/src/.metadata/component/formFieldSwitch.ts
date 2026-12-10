import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerFormFieldSwitchProps } from '../../component/formFieldSwitch/controller.tsx';

import { ControllerFormFieldSwitch } from '../../component/formFieldSwitch/controller.tsx';
export type ZFormFieldSwitchProps = {
  controllerRef?: (ref: ControllerFormFieldSwitch) => void;
} & ControllerFormFieldSwitchProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerFormFieldSwitchProps,
  keyof typeof ControllerFormFieldSwitch.$propsDefault
>;
declare module 'zova-module-basic-switch' {
  export interface ControllerFormFieldSwitch {
    $props: ControllerInnerProps;
  }
}

export const ZFormFieldSwitch = defineComponent((_props: ZFormFieldSwitchProps) => {
  useController(ControllerFormFieldSwitch, undefined, undefined);
  return () => {};
}, prepareComponentOptions(ControllerFormFieldSwitch.$componentOptions));
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'basic-switch:formFieldSwitch': ControllerFormFieldSwitchProps;
  }
}
