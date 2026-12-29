import type { ButtonHTMLAttributes } from 'vue';

import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { IBehaviorOptionsPerform, TypeBehaviorOnError } from '../../bean/behavior.perform.tsx';

export interface ControllerButtonProps {
  loading?: boolean;
  onPerform?: (e: MouseEvent) => Promise<void> | void;
  onError?: TypeBehaviorOnError;
}

export interface ControllerButtonAttrs extends Omit<ButtonHTMLAttributes, 'onError'> {}

@Controller()
export class ControllerButton extends BeanControllerBase {
  static $propsRuntime = ['loading', 'onPerform', 'onError'];
  static $propsDefault = {};

  protected async __init__() {}

  protected render() {
    const { loading, onError, onPerform } = this.$props as ControllerButtonProps;
    const { type } = this.$attrs as ControllerButtonAttrs;
    const behaviorPerformOptions: IBehaviorOptionsPerform = {
      isLoading: loading,
      onError,
      onPerform,
    };
    return (
      <button type={type ?? 'button'} bs-basic-button-perform={behaviorPerformOptions}>
        {this.$slotDefault?.()}
      </button>
    );
  }
}
