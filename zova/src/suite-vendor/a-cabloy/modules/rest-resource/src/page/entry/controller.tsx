import type {
  IFormMeta,
  IFormProvider,
  ISchemaObjectExtensionField,
  IResourceRenderBlockOptionsBlock,
  TypeFormScene,
} from 'zova-module-a-openapi';

import { isNil } from '@cabloy/utils';
import { VNode } from 'vue';
import { z } from 'zod';
import { BeanControllerPageBase, deepExtend, Use, usePrepareArg } from 'zova';
import { ZovaJsx } from 'zova-jsx';
import { Controller } from 'zova-module-a-bean';
import { formMetaFromFormScene } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZPage } from 'zova-module-home-base';

import type { ModelResource } from '../../model/resource.ts';

export const ControllerPageEntrySchemaParams = z.object({
  resource: z.string(),
  id: z.string().optional(),
  formScene: z.string().optional(),
});

@Controller()
export class ControllerPageEntry extends BeanControllerPageBase {
  formMeta: IFormMeta;
  formProvider: IFormProvider;
  formSchema?: ISchemaObjectExtensionField;
  jsxZova: ZovaJsx;
  private _blocks?: IResourceRenderBlockOptionsBlock[];
  private _canEnter?: boolean;

  @Use({ beanFullName: 'rest-resource.model.resource' })
  get $$modelResource(): ModelResource {
    return usePrepareArg(this.$params.resource, true);
  }

  get resource() {
    return this.$params.resource;
  }

  get entryId() {
    return this.$params.id;
  }

  get formScene() {
    return (
      (this.$params.formScene as TypeFormScene | undefined) ??
      (isNil(this.entryId) ? 'create' : 'view')
    );
  }

  protected async __init__() {
    this.formMeta = this.$computed(() => {
      return formMetaFromFormScene(this.formScene);
    });
    const action = this.formMeta.editMode;
    if (action) {
      await $QueryEnsureLoaded(() => this.$sdk.getPermissions(this.resource));
    }
    this._canEnter = this.$computed<boolean | undefined>(previous => {
      const action = this.formMeta.editMode;
      if (!action) return true;
      const permissions = this.$$modelResource.permissions;
      // A cold locale query must not discard an already mounted editor.
      if (permissions === undefined) return previous;
      return this.$passport.checkPermission(permissions, action);
    });
    this.formProvider = this.$computed(() => {
      return this.$$modelResource.formProvider;
    });
    this.formSchema = this.$computed(() => {
      return this.$$modelResource.getFormSchema(this.formMeta);
    });
    this._prepareJsx();
    if (this._canEnter) {
      await $QueryEnsureLoaded(() => this.$$modelResource.getFormApiSchemas(this.formMeta)?.sdk);
    }
  }

  private _prepareJsx() {
    this.jsxZova = this.bean._newBeanSimple(ZovaJsx, false, this.formProvider.components);
  }

  protected render() {
    if (this._canEnter === undefined) return;
    if (!this._canEnter) {
      const locale = this.scope.locale;
      return (
        <ZPage>
          <div role="status">
            {this.formMeta.editMode === 'create' ? locale.CreateDenied() : locale.UpdateDenied()}
          </div>
        </ZPage>
      );
    }
    const schema = this.formSchema;
    // Keep the mounted editor while the current locale's schema is loading.
    if (schema) this._blocks = schema.rest?.blocks;
    const blocks = this._blocks;
    if (!blocks || blocks.length === 0) return;
    const domBlocks: VNode[] = [];
    blocks.forEach((block, index) => {
      const options = deepExtend(
        { key: index },
        {
          resource: this.resource,
          id: this.entryId,
          formScene: this.formScene,
        },
        block.options,
      );
      const domBlock = this.jsxZova.render(block.render!, options);
      if (!domBlock) return;
      if (Array.isArray(domBlock)) {
        domBlocks.push(...domBlock);
      } else {
        domBlocks.push(domBlock);
      }
    });
    return <ZPage>{domBlocks}</ZPage>;
  }
}
