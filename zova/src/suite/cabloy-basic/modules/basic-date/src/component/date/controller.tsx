import type { InputHTMLAttributes } from 'vue';

import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { TypeDateInputType } from '../../types/date.ts';

import { DatePicker } from '../../lib/datePicker.tsx';
import { dateFromInputValue, dateToInputValue } from '../../lib/utils.ts';

export interface ControllerDateProps {
  type?: TypeDateInputType;
  onBlur?: () => void;
}

export interface ControllerDateModels {
  vModel?: any;
}

@Controller()
export class ControllerDate extends BeanControllerBase {
  static $propsDefault = { type: 'date' as TypeDateInputType };

  modelValue?: any;

  protected async __init__() {
    this.modelValue = this.$useModel('modelValue');
  }

  protected render() {
    const { type, onBlur } = this.$props;
    if (type === 'date') {
      const {
        disabled,
        readonly,
        min,
        max,
        name,
        'aria-label': label,
        'aria-invalid': invalid,
        'aria-describedby': description,
      } = this.$props as ControllerDateProps & InputHTMLAttributes;
      return (
        <DatePicker
          getValue={() => dateToInputValue(this.modelValue)}
          onValue={value => {
            this.modelValue = dateFromInputValue(value);
          }}
          onFieldBlur={onBlur}
          label={label || this.scope.locale.SelectDate()}
          clearLabel={this.scope.locale.ClearDate()}
          inputAttrs={{
            disabled,
            readonly,
            min,
            max,
            name,
            'aria-invalid': invalid,
            'aria-describedby': description,
          }}
        />
      );
    }
    return (
      <input
        type={type}
        step={1}
        value={dateToInputValue(this.modelValue, type)}
        onInput={e => {
          const value = (e.target as HTMLInputElement).value;
          this.modelValue = dateFromInputValue(value, type);
        }}
        onBlur={() => {
          onBlur?.();
        }}
      />
    );
  }
}
