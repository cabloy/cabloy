import type { IComponentOptions } from 'zova';
import type { IFormFieldComponentOptions } from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { constFieldBindingSlot, ZFormField } from 'zova-module-a-form';
import { ZIcon } from 'zova-module-a-icon';

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'basic-switch:formFieldSwitch'?: IResourceFormFieldSwitchOptions;
  }
}

export interface IResourceFormFieldSwitchOptions extends IResourceFormFieldOptionsBase {
  ariaLabel?: string;
  disabled?: boolean;
}

export interface ControllerFormFieldSwitchProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldSwitchOptions;
}

@Controller()
export class ControllerFormFieldSwitch extends BeanControllerBase {
  static $propsDefault = {};
  static $componentOptions: IComponentOptions = { inheritAttrs: false, deepExtendDefault: true };

  protected async __init__() {}

  protected render() {
    return (
      <ZFormField
        {...this.$props}
        {...{ [constFieldBindingSlot]: true }}
        slotDefault={({ propsBucket, props }, $$formField) => {
          const { field } = $$formField;
          const { layout } = propsBucket;
          const options: IResourceFormFieldSwitchOptions | undefined = propsBucket.options;
          const invalid = !field.state.meta.isValid;
          const input = (
            <input
              name={props.name}
              type="checkbox"
              role="switch"
              class={this.$cssMerge(
                'toggle toggle-secondary',
                invalid && 'toggle-error',
                props.class,
              )}
              checked={Boolean(field.state.value)}
              disabled={props.readonly || options?.disabled}
              aria-label={options?.ariaLabel ?? (layout?.label || props.name)}
              aria-invalid={invalid || undefined}
              onChange={event => {
                const { checked } = event.currentTarget as HTMLInputElement;
                $$formField.setValue(checked, propsBucket.disableNotifyChanged);
              }}
              onBlur={() => $$formField.handleBlur()}
            ></input>
          );
          if (!layout?.iconPrefix && !layout?.iconSuffix) return input;
          return (
            <span class="inline-flex items-center gap-2">
              {layout.iconPrefix && <ZIcon name={layout.iconPrefix} width={20}></ZIcon>}
              {input}
              {layout.iconSuffix && <ZIcon name={layout.iconSuffix} width={20}></ZIcon>}
            </span>
          );
        }}
      ></ZFormField>
    );
  }
}
