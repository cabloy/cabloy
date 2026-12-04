import type { VNode, VNodeArrayChildren, VNodeChild } from 'vue';
import type { IDecoratorBehaviorOptions, NextBehavior } from 'zova-module-a-behavior';

import { isNavigationFailure } from '@cabloy/vue-router';
import { createVNode, Fragment, isVNode, Text } from 'vue';
import { convertToUnit, getZovaAsyncComponentName } from 'zova';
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
      $nest: {
        '&:has(> :where(.basic-button__spinner))': {
          position: 'relative',
        },
        // Keep the enabled join geometry when loading disables the button.
        '&.join-item': {
          borderInlineEndWidth: 'var(--border, 1px)',
          borderBlockEndWidth: 'var(--border, 1px)',
          marginInlineStart: 'var(--join-ml, 0)',
          marginBlockStart: 'var(--join-mt, 0)',
        },
        '& > :where(.basic-button__icon-spinner)': {
          flexShrink: 1,
          maskSize: 'contain',
        },
        '& > :where(.basic-button__spinner)': {
          position: 'absolute',
          insetInlineStart: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: '1.25rem',
          color: 'var(--color-base-content)',
          backgroundColor: 'transparent',
          maskImage: 'none',
        },
        '& > :where(.basic-button__spinner:dir(rtl))': {
          transform: 'translate(50%, -50%)',
        },
        '&.btn-primary > :where(.basic-button__spinner) > svg > path': {
          // Lift the primary hue against the dark disabled background.
          stroke: 'color-mix(in oklab, var(--color-primary) 45%, var(--color-base-content))',
        },
        ':where([data-theme="light"]) &.btn-primary > :where(.basic-button__spinner) > svg > path':
          {
            // Preserve the primary chroma and cap lightness for brighter palettes.
            stroke: 'oklch(from var(--color-primary) min(l, 0.48) c h)',
            strokeWidth: 3.5,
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
    const iconChildren = Array.isArray(children)
      ? this._replaceIcon(children, this.sys.meta.module.get('a-icon')?.resource?.components?.icon)
      : undefined;
    const centerSpinner = !iconChildren && this._hasTextLabel(children);
    const buttonProps =
      iconChildren || centerSpinner
        ? { ...vnode.props, class: [vnode.props?.class, this._cLoading] }
        : vnode.props;
    if (iconChildren) return createVNode(vnode.type as any, buttonProps, iconChildren);
    return createVNode(vnode.type as any, buttonProps, [
      createVNode(
        'span',
        {
          'class': ['loading loading-spinner loading-xs', centerSpinner && 'basic-button__spinner'],
          'aria-hidden': 'true',
        },
        centerSpinner
          ? [
              <svg
                class="block size-full motion-safe:animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
              >
                <circle cx="12" cy="12" r="9" opacity="0.25" />
                <path d="M12 3a9 9 0 0 1 9 9" />
              </svg>,
            ]
          : undefined,
      ),
      ...(Array.isArray(children)
        ? children
        : children === undefined || children === null
          ? []
          : [children]),
    ]);
  }

  private _replaceIcon(
    children: VNodeArrayChildren,
    resolvedIcon: VNode['type'] | undefined,
  ): VNodeArrayChildren | undefined {
    for (const [index, child] of children.entries()) {
      let replacement: VNodeChild;
      if (Array.isArray(child)) {
        replacement = this._replaceIcon(child, resolvedIcon);
      } else if (isVNode(child) && child.type === Fragment && Array.isArray(child.children)) {
        const nested = this._replaceIcon(child.children, resolvedIcon);
        if (nested) replacement = createVNode(Fragment, child.props, nested);
      } else if (
        isVNode(child) &&
        (child.type === resolvedIcon || getZovaAsyncComponentName(child.type) === 'a-icon:icon')
      ) {
        const { width, height, class: iconClass, style } = child.props ?? {};
        replacement = createVNode('span', {
          'key': child.key,
          'class': ['loading loading-spinner basic-button__icon-spinner', iconClass],
          'style': [
            {
              width: convertToUnit(width ?? height) ?? '100%',
              height: convertToUnit(height ?? width) ?? '100%',
            },
            style,
          ],
          'aria-hidden': 'true',
        });
      }
      if (replacement) {
        const result = children.slice();
        result[index] = replacement;
        return result;
      }
    }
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
