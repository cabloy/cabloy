import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerFormFieldAddressSnapshotProps } from '../../component/formFieldAddressSnapshot/controller.tsx';

import { ControllerFormFieldAddressSnapshot } from '../../component/formFieldAddressSnapshot/controller.tsx';
export type ZFormFieldAddressSnapshotProps = {
  controllerRef?: (ref: ControllerFormFieldAddressSnapshot) => void;
} & ControllerFormFieldAddressSnapshotProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerFormFieldAddressSnapshotProps,
  keyof typeof ControllerFormFieldAddressSnapshot.$propsDefault
>;
declare module 'zova-module-commerce-trade' {
  export interface ControllerFormFieldAddressSnapshot {
    $props: ControllerInnerProps;
  }
}

export const ZFormFieldAddressSnapshot = defineComponent(
  (_props: ZFormFieldAddressSnapshotProps) => {
    useController(ControllerFormFieldAddressSnapshot, undefined, undefined);
    return () => {};
  },
  prepareComponentOptions(ControllerFormFieldAddressSnapshot.$componentOptions),
);
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'commerce-trade:formFieldAddressSnapshot': ControllerFormFieldAddressSnapshotProps;
  }
}
