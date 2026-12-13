import type { IComponentOptions } from 'zova';
import type {
  IJsxRenderContextPageEntry,
  IResourceFormActionRowOptionsBase,
} from 'zova-module-a-openapi';

import { isNil } from '@cabloy/utils';
import { BeanControllerBase, cast, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { BeanControllerFormBase } from 'zova-module-a-form';
import { ZButton } from 'zova-module-basic-button';

declare module 'zova-module-a-openapi' {
  export interface IResourceFormActionRowRecord {
    'basic-form:actionSubmit'?: ControllerActionSubmitProps;
  }
}

export interface ControllerActionSubmitProps extends IResourceFormActionRowOptionsBase {}

@Controller()
export class ControllerActionSubmit extends BeanControllerBase {
  static $propsDefault = { class: 'btn btn-primary join-item' };
  static $componentOptions: IComponentOptions = { inheritAttrs: false, deepExtendDefault: true };

  @Use({ injectionScope: 'host' })
  $$renderContext: IJsxRenderContextPageEntry;

  protected async __init__() {}

  protected render() {
    const { $$pageEntry } = this.$$renderContext;
    const formRef: BeanControllerFormBase = $$pageEntry.formRef;
    return (
      <ZButton
        class={this.$props.class}
        type="submit"
        loading={formRef?.formState.isSubmitting}
        onClick={e => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onPerform={e => this.onClick(e)}
      >
        {this.scope.locale.Submit()}
      </ZButton>
    );
  }

  private async onClick(e: Event) {
    const { $host, $$pageEntry } = this.$$renderContext;
    const formRef: BeanControllerFormBase = $$pageEntry.formRef;
    const res = await formRef.submit();
    if (!res) return;
    const pointerType = cast<PointerEvent>(e).pointerType;
    if (pointerType) {
      // back
      this.$router.back();
      return;
    }
    // edit
    if (!isNil($$pageEntry.entryId)) return;
    // create: replace by edit page
    await $host.$performCommand(
      'basic-commands:edit',
      {
        replace: true,
        resource: $$pageEntry.resource,
        id: $$pageEntry.entryIdCreated,
      },
      this.$$renderContext,
    );
  }
}
