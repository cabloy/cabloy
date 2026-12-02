import type { VNode } from 'vue';
import type { IDecoratorBehaviorOptions, NextBehavior } from 'zova-module-a-behavior';

import { isNavigationFailure } from '@cabloy/vue-router';
import { createVNode, Fragment, isVNode, Text } from 'vue';
import { BeanBehaviorBase, Behavior } from 'zova-module-a-behavior';

export interface IBehaviorPropsInputPerform {
  class?: unknown;
  disabled?: boolean | '' | 'true' | 'false';
  onClick?: (e: MouseEvent) => unknown;
  ['aria-busy']?: boolean | 'true' | 'false';
}

export interface IBehaviorPropsOutputPerform extends IBehaviorPropsInputPerform {
  disabled?: boolean;
  onClick?: (e: MouseEvent) => unknown;
  ['aria-busy']?: boolean | 'true' | 'false';
}

export type TypeBehaviorOnError = (
  error: unknown,
  e: MouseEvent,
) => boolean | void | Promise<boolean | void>;

export interface IBehaviorOptionsPerform extends IDecoratorBehaviorOptions {
  isLoading?: boolean;
  onPerform?: (e: MouseEvent) => Promise<void> | void;
  onError?: TypeBehaviorOnError;
}

@Behavior<IBehaviorOptionsPerform>()
export class BehaviorPerform extends BeanBehaviorBase<
  IBehaviorOptionsPerform,
  IBehaviorPropsInputPerform,
  IBehaviorPropsOutputPerform
> {
  private _isLoading = false;
  private _cLoading: string;

  protected async __init__() {
    this._cLoading = this.$style({
      position: 'relative',
      $nest: {
        // Keep the enabled join geometry when loading disables the button.
        '&.join-item': {
          borderInlineEndWidth: 'var(--border, 1px)',
          borderBlockEndWidth: 'var(--border, 1px)',
          marginInlineStart: 'var(--join-ml, 0)',
          marginBlockStart: 'var(--join-mt, 0)',
        },
        '& > :where(.basic-button__spinner)': {
          position: 'absolute',
          insetInlineStart: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
        },
        '& > :where(.basic-button__spinner:dir(rtl))': {
          transform: 'translate(50%, -50%)',
        },
      },
    });
  }

  protected render(
    props: IBehaviorPropsInputPerform,
    next: NextBehavior<IBehaviorPropsOutputPerform>,
  ): VNode {
    const isLoading = this._isLoading || this.$options.isLoading === true;
    const propsPatch: IBehaviorPropsOutputPerform = {
      ...props,
      'class': isLoading ? [props.class, 'btn-disabled'] : props.class,
      'disabled':
        props.disabled === true || props.disabled === '' || props.disabled === 'true' || isLoading,
      'aria-busy': isLoading || props['aria-busy'],
      'onClick': e => this._handleClick(e, props.onClick),
    };
    const vnode = next(propsPatch);
    if (!isLoading) return vnode;
    const children = vnode.children;
    const centerSpinner = this._hasTextLabel(children);
    const buttonProps = centerSpinner
      ? { ...vnode.props, class: [vnode.props?.class, this._cLoading] }
      : vnode.props;
    return createVNode(vnode.type as any, buttonProps, [
      createVNode('span', {
        'class': ['loading loading-spinner loading-xs', centerSpinner && 'basic-button__spinner'],
        'aria-hidden': 'true',
      }),
      ...(Array.isArray(children)
        ? children
        : children === undefined || children === null
          ? []
          : [children]),
    ]);
  }

  private _hasTextLabel(value: unknown): boolean {
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.some(item => this._hasTextLabel(item));
    return isVNode(value) && (value.type === Text || value.type === Fragment)
      ? this._hasTextLabel(value.children)
      : false;
  }

  private _handleClick(e: MouseEvent, onClick?: (e: MouseEvent) => unknown) {
    if (this._isLoading || this.$options.isLoading === true) return;
    return this._perform(e, onClick);
  }

  private async _perform(e: MouseEvent, onClick?: (e: MouseEvent) => unknown) {
    try {
      this._isLoading = true;
      await onClick?.(e);
      await this.$options.onPerform?.(e);
    } catch (error) {
      if (isActionControlFlowError(error)) throw error;
      const handled = await this.$options.onError?.(error, e);
      if (handled === true) return;
      await this.$performCommand('basic-commands:alert', {
        type: 'error',
        text: getActionErrorMessage(error),
      });
    } finally {
      this._isLoading = false;
    }
  }
}

export function isActionControlFlowError(error: unknown) {
  return isNavigationFailure(error) || [301, 302, 401, 600].includes(Number((error as any)?.code));
}

export function getActionErrorMessage(error: unknown) {
  if (error && (typeof error === 'object' || typeof error === 'function')) {
    const message = (error as { message?: unknown }).message;
    if (message !== undefined && message !== null) return String(message);
  }
  return String(error);
}
