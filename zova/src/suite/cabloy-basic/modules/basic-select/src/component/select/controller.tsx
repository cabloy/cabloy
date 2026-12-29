import type { SelectHTMLAttributes, StyleValue, VNode } from 'vue';
import type { IComponentOptions } from 'zova';

import { isNil } from '@cabloy/utils';
import { normalizeStyle } from '@vue/shared';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import { isSelectValueEqual } from '../../lib/utils.ts';

export interface ControllerSelectProps {
  placeholder?: string;
  items?: any[] | undefined;
  itemTitle?: string;
  itemValue?: string;
}

export interface ControllerSelectAttrs extends SelectHTMLAttributes {
  style?: StyleValue;
}

export interface ControllerSelectModels {
  vModel?: any;
}

@Controller()
export class ControllerSelect extends BeanControllerBase {
  static $componentOptions: IComponentOptions = { inheritAttrs: false };

  static $propsRuntime = [
    'placeholder',
    'items',
    'itemTitle',
    'itemValue',
    'modelValue',
    'onUpdate:modelValue',
  ];

  static $propsDefault = {
    itemValue: 'value',
    itemTitle: 'title',
  };

  modelValue?: any;

  protected async __init__() {
    this.modelValue = this.$useModel('modelValue');
  }

  protected render() {
    const {
      items,
      itemTitle,
      itemValue,
      placeholder,
      modelValue,
      controllerRef,
      'onUpdate:modelValue': _onUpdateModelValue,
      ...props
    } = this.$props as any;
    const attrs = this.$attrs as ControllerSelectAttrs;
    const style = attrs.style;
    const normalizedStyle = normalizeStyle(style);
    const styleObject =
      normalizedStyle && typeof normalizedStyle === 'object' ? normalizedStyle : undefined;
    const selectBackgroundColor = String(styleObject?.backgroundColor ?? 'var(--color-base-100)');
    const selectColor = String(styleObject?.color ?? 'var(--color-base-content)');
    const { style: _style, onChange, ...attrsWithoutStyleAndChange } = attrs as any;
    const optionStyle = {
      backgroundColor: selectBackgroundColor,
      color: selectColor,
    };
    const placeholderOptionStyle = {
      backgroundColor: selectBackgroundColor,
      color: `color-mix(in oklch, ${selectColor} 60%, transparent)`,
    };
    const selectStyle: StyleValue = [
      style,
      {
        colorScheme: this.$theme.dark ? 'dark' : 'light',
        backgroundColor: selectBackgroundColor,
        color: selectColor,
      },
    ];
    const domOptions: VNode[] = [];
    let modelValueDom = '';
    if (items) {
      for (const item of items) {
        const title = item[itemTitle];
        const value = item[itemValue];
        const valueDom = isNil(value) ? '' : String(value);
        const selected = isSelectValueEqual(value, this.modelValue);
        if (selected) modelValueDom = valueDom;
        domOptions.push(
          <option key={valueDom} value={valueDom} selected={selected} style={optionStyle}>
            {title}
          </option>,
        );
      }
    }
    return (
      <select
        {...props}
        {...attrsWithoutStyleAndChange}
        value={modelValueDom}
        style={selectStyle}
        onChange={(e: Event) => {
          const selectedValue = (e.target as HTMLSelectElement).value;
          const item = items?.find(item => {
            const value = item[itemValue];
            const valueDom = isNil(value) ? '' : String(value);
            return valueDom === selectedValue;
          });
          const value = selectedValue === '' ? undefined : item?.[itemValue];
          this.modelValue = value;
          if (Array.isArray(onChange)) {
            onChange.forEach(handler => handler?.(e));
          } else {
            onChange?.(e);
          }
        }}
      >
        {!!placeholder && (
          <option disabled={true} selected={isNil(this.modelValue)} style={placeholderOptionStyle}>
            {placeholder}
          </option>
        )}
        {domOptions}
      </select>
    );
  }
}
