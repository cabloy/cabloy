import type { IComponentOptions } from 'zova';
import type { IFormFieldComponentOptions } from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZFormField } from 'zova-module-a-form';

import type { components } from '../../api/openapi/types.ts';

type AddressSnapshot = components['schemas']['commerce-trade.dto.orderAddressSnapshot'];

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'commerce-trade:formFieldAddressSnapshot'?: IResourceFormFieldAddressSnapshotOptions;
  }
}

export interface IResourceFormFieldAddressSnapshotOptions extends IResourceFormFieldOptionsBase {}

export interface ControllerFormFieldAddressSnapshotProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldAddressSnapshotOptions;
}

@Controller()
export class ControllerFormFieldAddressSnapshot extends BeanControllerBase {
  static $propsDefault = {};
  static $componentOptions: IComponentOptions = { inheritAttrs: false };

  protected render() {
    return (
      <ZFormField
        {...this.$props}
        readonly
        slotDefault={({ props }, field) => {
          const snapshot = field.field.state.value as AddressSnapshot | undefined;
          return (
            <div
              class={this.$cssMerge('min-w-0 wrap-break-word', props.class)}
              data-testid="commerce-order-address-snapshot"
            >
              {snapshot ? (
                <>
                  <p class="font-medium">{snapshot.recipientName}</p>
                  <p>{snapshot.addressLine1}</p>
                  {snapshot.addressLine2 && <p>{snapshot.addressLine2}</p>}
                  <p>{`${snapshot.city}, ${snapshot.region} ${snapshot.postalCode}`}</p>
                  <p>{snapshot.countryCode}</p>
                  <p>{snapshot.phone}</p>
                </>
              ) : (
                '—'
              )}
            </div>
          );
        }}
      />
    );
  }
}
