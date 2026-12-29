import type { IComponentOptions } from 'zova';
import type { IFormFieldComponentOptions } from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { classes } from 'typestyle';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZFormField, ZFormFieldPreset } from 'zova-module-a-form';

import { ZSelect, ZSelectProps } from '../../.metadata/component/select.ts';
import { isSelectValueEqual } from '../../lib/utils.ts';

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'basic-select:formFieldSelect'?: IResourceFormFieldSelectOptions;
  }
}

export interface IResourceFormFieldSelectOptions
  extends IResourceFormFieldOptionsBase, Omit<ZSelectProps, 'style'> {
  readonlyAsSelect?: boolean;
}

export interface ControllerFormFieldSelectProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldSelectOptions;
}

@Controller()
export class ControllerFormFieldSelect extends BeanControllerBase {
  static $propsDefault = {
    options: {
      itemValue: 'value',
      itemTitle: 'title',
    },
  };

  static $componentOptions: IComponentOptions = { inheritAttrs: false, deepExtendDefault: true };

  protected async __init__() {}

  protected render() {
    if (this.$props.readonly && !this.$props.options.readonlyAsSelect) {
      return (
        <ZFormFieldPreset
          {...this.$props}
          render="basic-input:formFieldInput"
          options={{ value: this._getValueByItems() }}
        ></ZFormFieldPreset>
      );
    }
    return (
      <ZFormField
        {...this.$props}
        slotDefault={({ propsBucket, props }, $$formField) => {
          const { readonlyAsSelect: _readonlyAsSelect, ...options } =
            propsBucket.options as IResourceFormFieldSelectOptions;
          const readonly = props.readonly;
          const needClearableEmptyOption = !propsBucket.needHandleBorder;
          const className = needClearableEmptyOption
            ? classes(
                props.class,
                'grow w-full h-full min-h-0 border-0 rounded-none bg-transparent pl-0 pr-8 py-0 shadow-none outline-none focus:outline-none focus:shadow-none focus:border-0',
              )
            : classes(
                props.class,
                'select',
                !$$formField.field.state.meta.isValid && 'select-error',
              );
          const propsNew = {
            'modelValue': propsBucket.value,
            'onUpdate:modelValue': (value: any) => {
              $$formField.setValue(value, propsBucket.disableNotifyChanged);
            },
            'onBlur': () => {
              $$formField.handleBlur();
            },
            ...options,
            ...props,
            'class': className,
            ...(readonly && {
              'disabled': true,
              'onUpdate:modelValue': undefined,
              'onBlur': undefined,
            }),
          };
          if (needClearableEmptyOption) {
            propsNew.items = this._ensureEmptyItemFallback(
              propsNew.items,
              propsNew.placeholder,
              true,
            );
            propsNew.placeholder = undefined;
          } else if (!propsNew.placeholder) {
            propsNew.items = this._ensureEmptyItemFallback(propsNew.items, undefined);
          }
          return <ZSelect {...(propsNew as unknown as ZSelectProps)}></ZSelect>;
        }}
      ></ZFormField>
    );
  }

  private _ensureEmptyItemFallback(
    items: any[] | undefined,
    placeholder: unknown,
    force = false,
  ): any[] | undefined {
    if (!items?.length) return items;
    const valueKey = String(this.$props.options.itemValue);
    const titleKey = String(this.$props.options.itemTitle);
    const emptyValue = '';
    if (items[0]?.[valueKey] === emptyValue) return items;
    if (!force && !!placeholder) return items;
    return [{ [valueKey]: emptyValue, [titleKey]: placeholder ?? '' }, ...items];
  }

  private _getValueByItems() {
    const value = this.$props.value;
    const item = this.$props.options.items?.find(item => {
      const itemValue = item[String(this.$props.options.itemValue)];
      return isSelectValueEqual(itemValue, value);
    });
    return item?.[String(this.$props.options.itemTitle)];
  }
}
