import type { ButtonHTMLAttributes } from 'vue';
import type { IComponentOptions } from 'zova';

import { isOn } from '@vue/shared';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { IBehaviorOptionsPerform, TypeBehaviorOnError } from '../../bean/behavior.perform.tsx';

export interface ControllerButtonProps extends Omit<ButtonHTMLAttributes, 'onError'> {
  loading?: boolean;
  onPerform?: (e: MouseEvent) => Promise<void> | void;
  onError?: TypeBehaviorOnError;
}

@Controller()
export class ControllerButton extends BeanControllerBase {
  static $propsRuntime = ['loading', 'onPerform', 'onError'];
  static $propsDefault = {};
  static $componentOptions: IComponentOptions = { inheritAttrs: false };

  protected async __init__() {}

  protected render() {
    const { loading, onError, onPerform, ...rawProps } = this.$props as ControllerButtonProps &
      Record<string, unknown>;
    const props: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rawProps)) {
      if (key.startsWith('nativeOn')) {
        props[`on${key.slice('nativeOn'.length)}`] = value;
      } else if (
        key === 'class' ||
        key === 'style' ||
        isOn(key) ||
        value == null ||
        (typeof value !== 'object' && typeof value !== 'function')
      ) {
        props[key] = value;
      }
    }
    const buttonType = (props.type ?? 'button') as ButtonHTMLAttributes['type'];
    const behaviorPerformOptions: IBehaviorOptionsPerform = {
      isLoading: loading,
      onError,
      onPerform,
    };
    return (
      <button {...props} type={buttonType} bs-basic-button-perform={behaviorPerformOptions}>
        {this.$slotDefault?.()}
      </button>
    );
  }
}
