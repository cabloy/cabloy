import type { TypeControllerInnerProps } from 'zova';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import type { ControllerChatMessagesProps } from '../../component/chatMessages/controller.tsx';

import { ControllerChatMessages } from '../../component/chatMessages/controller.tsx';
export type ZChatMessagesProps = {
  controllerRef?: (ref: ControllerChatMessages) => void;
} & ControllerChatMessagesProps;

type ControllerInnerProps = TypeControllerInnerProps<
  ControllerChatMessagesProps,
  keyof typeof ControllerChatMessages.$propsDefault
>;
declare module 'zova-module-cabloy-ai' {
  export interface ControllerChatMessages {
    $props: ControllerInnerProps;
  }
}

export const ZChatMessages = defineComponent((_props: ZChatMessagesProps) => {
  useController(ControllerChatMessages, undefined, undefined);
  return () => {};
}, prepareComponentOptions());
declare module 'zova-module-a-bean' {
  export interface IVonaComponentRecord {
    'cabloy-ai:chatMessages': ControllerChatMessagesProps;
  }
}
