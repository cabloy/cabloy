import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerLegalConsentControlProps } from '../../component/legalConsentControl/controller.tsx';

import { ControllerLegalConsentControl } from '../../component/legalConsentControl/controller.tsx';
export type ZLegalConsentControlProps = {
  controllerRef?: (ref: ControllerLegalConsentControl) => void;
} & ControllerLegalConsentControlProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerLegalConsentControlProps,
  keyof typeof ControllerLegalConsentControl.$propsDefault
>;
declare module 'zova-module-home-legal' {
  export interface ControllerLegalConsentControl {
    $props: ControllerInnerProps;
  }
}

export const ZLegalConsentControl = defineComponent((_props: ZLegalConsentControlProps) => {
  useController(ControllerLegalConsentControl, undefined, undefined);
  return () => {};
}, prepareComponentOptions());
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'home-legal:legalConsentControl': ControllerLegalConsentControlProps;
  }
}
