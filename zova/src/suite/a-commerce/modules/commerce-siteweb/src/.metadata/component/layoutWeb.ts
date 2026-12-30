import type { HTMLAttributes } from 'vue';

import { defineComponent } from 'vue';
import { prepareComponentOptions, useController } from 'zova';

import { ControllerLayoutWeb } from '../../component/layoutWeb/controller.tsx';
import { RenderLayoutWeb } from '../../component/layoutWeb/render.tsx';
import { StyleLayoutWeb } from '../../component/layoutWeb/style.ts';
export type ZLayoutWebProps = {
  controllerRef?: (ref: ControllerLayoutWeb) => void;
} & HTMLAttributes;

declare module 'zova-module-commerce-siteweb' {
  export interface ControllerLayoutWeb {
    $attrs: HTMLAttributes;
  }
}
declare module 'zova-module-commerce-siteweb' {
  export interface StyleLayoutWeb extends ControllerLayoutWeb {}
  export interface RenderLayoutWeb extends StyleLayoutWeb {}
  export interface RenderContent extends StyleLayoutWeb {}
  export interface RenderHeader extends StyleLayoutWeb {}
  export interface RenderTabs extends StyleLayoutWeb {}
}
export const ZLayoutWeb = defineComponent((_props: ZLayoutWebProps) => {
  useController(ControllerLayoutWeb, RenderLayoutWeb, StyleLayoutWeb);
  return () => {};
}, prepareComponentOptions());
