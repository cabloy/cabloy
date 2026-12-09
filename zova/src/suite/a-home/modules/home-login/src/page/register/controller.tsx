import { SchemaObject } from 'openapi3-ts/oas31';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { TypeFormOnSubmitData, ZForm } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';
import { ApiApiHomeUserPassportregisterRequestBody } from 'zova-module-home-api';
import { ModelLegal, ZLegalConsentControl } from 'zova-module-home-legal';

@Controller()
export class ControllerPageRegister extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  acceptedVersion?: string;
  submitted = false;
  schemaRegister?: SchemaObject;
  user: ApiApiHomeUserPassportregisterRequestBody = {
    username: '',
    email: '',
    password: '',
    passwordConfirm: '',
    captcha: {
      id: '',
      token: '',
    },
    consumerUrl: '',
  };

  get apiSchemasRegister() {
    return this.$apiSchema.homeUserPassport.register({ authToken: false });
  }

  protected async __init__() {
    await $QueryEnsureLoaded(() => this.apiSchemasRegister.sdk);
    this.schemaRegister = this.$computed(() => {
      return omitSchemaProperties(this.apiSchemasRegister.requestBody, [
        'consumerUrl',
        'legalVersion',
      ]);
    });
  }

  get publicationQuery() {
    return this.$$modelLegal.usePublication();
  }

  get publication() {
    return this.publicationQuery.data?.publication;
  }

  get registerDisabled() {
    const query = this.publicationQuery;
    if (!query.data || query.isError) return true;
    const version = query.data.publication?.version;
    return !!version && version !== this.acceptedVersion;
  }

  async submitRegister(data: TypeFormOnSubmitData<ApiApiHomeUserPassportregisterRequestBody>) {
    if (this.registerDisabled)
      throw new Error('Review and accept the current legal documents first.');
    const consumerUrl = this.$router.getPagePath('/home/user/activation', undefined, true);
    if (!consumerUrl) throw new Error('activation consumer route is unavailable');
    try {
      const result = await this.$api.homeUserPassport.register(
        { ...data.value, consumerUrl, legalVersion: this.publication?.version },
        { authToken: false },
      );
      if (this.$passport.isPassportSiteAdmitted(result.passport)) {
        await this.$passport.afterLogin(result);
        return;
      }
      await this.$passport.rememberLegalSignin(result);
      this.submitted = true;
    } catch (error: any) {
      if (error.code === 409) await this.refreshPublication();
      throw error;
    }
  }

  async refreshPublication() {
    this.acceptedVersion = undefined;
    await this.publicationQuery.refetch();
  }

  private _renderLegal(disabled: boolean) {
    if (this.publicationQuery.isError) {
      return (
        <div role="alert">
          Unable to load the legal documents.{' '}
          <ZButton class="btn btn-sm" onPerform={() => this.refreshPublication()}>
            Try again
          </ZButton>
        </div>
      );
    }
    const publication = this.publication;
    if (!publication) return;
    return (
      <ZLegalConsentControl
        publication={publication}
        acceptedVersion={this.acceptedVersion}
        disabled={disabled}
        onAcceptVersion={version => {
          this.acceptedVersion = version;
        }}
      />
    );
  }

  gotoLogin() {
    return this.app.$gotoPage('/home/login', {
      query: { [this.sys.env.ROUTER_KEY_RETURNTO]: this.app.$getReturnTo() },
    });
  }

  protected render() {
    return (
      <div class="min-h-screen bg-base-200 flex items-center p-6">
        <section class="card mx-auto w-full max-w-md bg-base-100 shadow-xl">
          <div class="card-body gap-4">
            <div>
              <h1 class="card-title text-2xl">{this.scope.locale.Register()}</h1>
              <p class="mt-1 text-sm text-base-content/70">{this.scope.locale.RegisterHelp()}</p>
            </div>
            {this.submitted ? (
              <>
                <p class="text-sm text-base-content/70">
                  {this.scope.locale.RegisterActivationPending()}
                </p>
                <button
                  class="btn btn-primary w-full"
                  type="button"
                  onClick={() => this.gotoLogin()}
                >
                  {this.scope.locale.BackToLogin()}
                </button>
              </>
            ) : (
              <>
                <ZForm
                  data={this.user}
                  schema={this.schemaRegister}
                  onSubmitData={data => this.submitRegister(data)}
                  onShowError={async ({ error }) => {
                    await this.$performCommand('basic-commands:alert', {
                      type: 'error',
                      text: error.message,
                    });
                  }}
                  slotFooter={$$form => {
                    return (
                      <div class="space-y-3">
                        {this._renderLegal($$form.formState.isSubmitting)}
                        <button
                          disabled={$$form.formState.isSubmitting || this.registerDisabled}
                          type="submit"
                          class="btn btn-primary w-full"
                        >
                          {this.scope.locale.Register()}
                        </button>
                      </div>
                    );
                  }}
                ></ZForm>
                <p class="text-center text-sm text-base-content/70">
                  {this.scope.locale.AlreadyHaveAccount()}{' '}
                  <button class="link link-primary" type="button" onClick={() => this.gotoLogin()}>
                    {this.scope.locale.Login()}
                  </button>
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    );
  }
}

function omitSchemaProperties(schema: SchemaObject | undefined, omitted: string[]) {
  if (!schema) return;
  const properties = { ...schema.properties };
  for (const name of omitted) delete properties[name];
  return {
    ...schema,
    properties,
    required: schema.required?.filter(item => !omitted.includes(item)),
  };
}
