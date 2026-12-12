import type { IComponentOptions } from 'zova';
import type { IFormFieldComponentOptions } from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { classes } from 'typestyle';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZFormField, ZFormFieldPreset } from 'zova-module-a-form';

import { ZDate } from '../../.metadata/component/date.ts';
import { dateFormatUtil, dateInputTypeFromPreset } from '../../lib/utils.ts';
import { TypeDateFormatPreset, TypeDateInputType } from '../../types/date.ts';

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'basic-date:formFieldDate'?: IResourceFormFieldDateOptions;
  }
}

export interface IResourceFormFieldDateOptions extends IResourceFormFieldOptionsBase {
  preset?: TypeDateFormatPreset;
  format?: string;
  inputType?: TypeDateInputType;
}

export interface ControllerFormFieldDateProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldDateOptions;
}

@Controller()
export class ControllerFormFieldDate extends BeanControllerBase {
  static $propsDefault = {
    options: {
      preset: 'DATETIME_SHORT',
    },
  };

  static $componentOptions: IComponentOptions = { inheritAttrs: false, deepExtendDefault: true };

  protected async __init__() {}

  protected render() {
    if (this.$props.readonly) {
      const value = dateFormatUtil(this.$props.value, this.dateOptions);
      return (
        <ZFormFieldPreset
          {...this.$props}
          render="basic-input:formFieldInput"
          options={{ value }}
        ></ZFormFieldPreset>
      );
    }
    return (
      <ZFormField
        {...this.$props}
        layout={
          this.dateInputType === 'date'
            ? { ...this.$props.layout, inlineGroup: true }
            : this.$props.layout
        }
        slotDefault={({ propsBucket, props }, $$formField) => {
          const className = !propsBucket.needHandleBorder
            ? props.class
            : classes(props.class, 'input', !$$formField.field.state.meta.isValid && 'input-error');
          const propsNew = {
            'type': this.dateInputType,
            'placeholder': undefined,
            'modelValue': propsBucket.value,
            'onUpdate:modelValue': (value: Date | undefined) => {
              $$formField.setValue(value, propsBucket.disableNotifyChanged);
            },
            'onBlur': () => {
              $$formField.handleBlur();
            },
            ...propsBucket.options,
            ...props,
            'class': className,
          };
          if (propsNew.type === 'date') {
            return (
              <ZDate
                {...propsNew}
                aria-label={propsBucket.layout?.label || props.name}
                aria-invalid={!$$formField.field.state.meta.isValid || undefined}
              />
            );
          }
          return (
            <ZDate
              {...propsNew}
              {...{
                onInput: (e: Event) => {
                  $$formField.setValue(
                    (e.target as HTMLInputElement).value,
                    propsBucket.disableNotifyChanged,
                  );
                },
              }}
            />
          );
        }}
      ></ZFormField>
    );
  }

  get dateOptions(): IResourceFormFieldDateOptions | undefined {
    return this.$props.options;
  }

  get dateInputType(): TypeDateInputType {
    return this.dateOptions?.inputType ?? dateInputTypeFromPreset(this.dateOptions?.preset);
  }
}
