import type { HTMLAttributes } from 'vue';
import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerCardProps } from '../../component/card/controller.tsx';

import { ControllerCard } from '../../component/card/controller.tsx';
export type ZCardProps = {
  controllerRef?: (ref: ControllerCard) => void;
} & ControllerCardProps &
  HTMLAttributes;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerCardProps,
  keyof typeof ControllerCard.$propsDefault
>;
declare module 'zova-module-demo-basic' {
  export interface ControllerCard {
    $props: ControllerInnerProps;
    $attrs: HTMLAttributes;
  }
}

export const ZCard = defineComponent(
  (_props: ZCardProps) => {
    useController(ControllerCard, undefined, undefined);
    return () => {};
  },
  {
    ...prepareComponentOptions(),
    props: {
      controllerRef: null,
      header: null,
      content: null,
      footer: null,
      onReset: null,
      slotHeader: null,
      slotFooter: null,
    },
  },
);
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'demo-basic:card': ControllerCardProps;
  }
}
