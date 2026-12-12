import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import { DatePicker } from '../../lib/datePicker.tsx';

export interface ControllerDateRangeProps {
  separator?: string;
}

export interface ControllerDateRangeModels {
  vModel?: string | undefined;
}

@Controller()
export class ControllerDateRange extends BeanControllerBase {
  static $propsDefault = { separator: '~' };

  private cSeparator: string;

  modelValue: string | undefined;

  protected async __init__() {
    this.modelValue = this.$useModel('modelValue');
    this.cSeparator = this.$style({
      width: '20px',
      flexShrink: 0,
      display: 'inline-block',
      textAlign: 'center',
    });
  }

  protected render() {
    const locale = this.scope.locale;
    return (
      <div class="inline-flex min-w-0 max-w-full items-center">
        <DatePicker
          class="w-[130px] min-w-0"
          label={locale.StartDate()}
          clearLabel={locale.ClearDate()}
          getValue={() => this._parseValue(this.modelValue)[0]}
          onValue={value => {
            this.modelValue = this._combineValue(value, this._parseValue(this.modelValue)[1]);
          }}
        />
        <div class={this.cSeparator}>{this.$props.separator}</div>
        <DatePicker
          class="w-[130px] min-w-0"
          label={locale.EndDate()}
          clearLabel={locale.ClearDate()}
          getValue={() => this._parseValue(this.modelValue)[1]}
          onValue={value => {
            this.modelValue = this._combineValue(this._parseValue(this.modelValue)[0], value);
          }}
        />
      </div>
    );
  }

  _parseValue(value?: string) {
    if (!value) return [];
    return value.split(this.$props.separator);
  }

  _combineValue(dateStartStr: string | undefined, dateEndStr: string | undefined) {
    if (!dateStartStr && !dateEndStr) return undefined;
    return `${dateStartStr ?? ''}${this.$props.separator}${dateEndStr ?? ''}`;
  }
}
