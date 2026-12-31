import type { ButtonHTMLAttributes } from 'vue';

import { Button } from 'components/ui/button';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { IBehaviorOptionsPerform, TypeBehaviorOnError } from '../../bean/behavior.perform.tsx';

type TypeButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
type TypeButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';

export interface ControllerButtonProps {
  loading?: boolean;
  onPerform?: (e: MouseEvent) => Promise<void> | void;
  onError?: TypeBehaviorOnError;
  variant?: TypeButtonVariant;
  size?: TypeButtonSize;
}

export interface ControllerButtonAttrs extends Omit<ButtonHTMLAttributes, 'onError'> {}

@Controller()
export class ControllerButton extends BeanControllerBase {
  static $propsRuntime = ['loading', 'onPerform', 'onError', 'variant', 'size'];
  static $propsDefault = {};

  protected async __init__() {}

  protected render() {
    const { loading, onError, onPerform, variant, size } = this.$props as ControllerButtonProps;
    const behaviorPerformOptions: IBehaviorOptionsPerform = {
      isLoading: loading,
      onError,
      onPerform,
    };
    return (
      <Button {...this.$attrs} variant={variant} size={size} bs-basic-button-perform={behaviorPerformOptions}>
        {this.$slotDefault?.()}
      </Button>
    );
  }
}
