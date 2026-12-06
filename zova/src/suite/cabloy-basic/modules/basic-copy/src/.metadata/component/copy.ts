import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerCopyProps } from '../../component/copy/controller.tsx';

import { ControllerCopy } from '../../component/copy/controller.tsx';
export type ZCopyProps = {
  controllerRef?: (ref: ControllerCopy) => void;
} & ControllerCopyProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerCopyProps,
  keyof typeof ControllerCopy.$propsDefault
>;
declare module 'zova-module-basic-copy' {
  export interface ControllerCopy {
    $props: ControllerInnerProps;
  }
}

export const ZCopy = defineComponent((_props: ZCopyProps) => {
  useController(ControllerCopy, undefined, undefined);
  return () => {};
}, prepareComponentOptions());
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'basic-copy:copy': ControllerCopyProps;
  }
}
