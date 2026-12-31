import { BeanRenderBase } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZForm, ZFormFieldBlank, ZFormFieldPreset } from 'zova-module-a-form';
import { ZIcon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';
import { ZLegalConsentControl } from 'zova-module-home-legal';

@Render()
export class RenderPageLogin extends BeanRenderBase {
  public render() {
    return (
      <div class="min-h-screen bg-base-200 flex items-center">
        <div class="card mx-auto w-full max-w-5xl  shadow-xl">
          <div class="grid md:grid-cols-2 grid-cols-1 bg-base-100 rounded-xl">
            {this._renderLandingInfo()}
            <div class="py-24 px-10">
              <h2 class="text-2xl font-semibold mb-2 text-center">{this.scope.locale.Login()}</h2>
              <div class="mb-4">
                {this._renderForm()}
                {this._renderRecoveryActions()}
                <div class="divider">OR</div>
                {this._renderGithub()}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  _renderLandingInfo() {
    return (
      <div class="min-h-full rounded-l-xl bg-base-200">
        <div class="py-12">
          <div class="mb-5 flex justify-center text-base-content">
            <div class="flex size-16 items-center justify-center rounded-2xl border border-base-content/10 bg-base-100 shadow-sm">
              <ZIcon name=":social:cabloy" width={40} />
            </div>
          </div>
          <h1 class="text-3xl text-center font-bold">Cabloy</h1>
          <h5 class="text-2xl text-center opacity-40">Less is more, while more is less</h5>
        </div>
      </div>
    );
  }

  _renderForm() {
    return (
      <ZForm
        data={this.user}
        schema={this.schema}
        formProvider={{ behaviors: { FormFieldLayout: 'home-login:formFieldLayoutLogin' } }}
        onSubmitData={data => {
          return this.submitLogin(data);
        }}
        onShowError={async ({ error }) => {
          await this.$performCommand('basic-commands:alert', {
            type: 'error',
            text: error.message,
          });
        }}
      >
        <ZFormFieldPreset
          name="username"
          render="basic-input:formFieldInput"
          options={{
            type: 'text',
            placeholder: this.scope.locale.YourUsername(),
          }}
          class="grow"
          layout={{ iconPrefix: ':daisy:person' }}
        ></ZFormFieldPreset>
        <ZFormFieldPreset
          name="password"
          class="grow"
          render="basic-input:formFieldInput"
          options={{ type: 'password', placeholder: this.scope.locale.YourPassword() }}
          layout={{ iconPrefix: ':daisy:lock' }}
        ></ZFormFieldPreset>
        <ZFormFieldPreset
          name="captcha"
          render="basic-captcha:formFieldCaptcha"
          layout={{ iconPrefix: ':editor:code-block' }}
        ></ZFormFieldPreset>
        <ZFormFieldBlank
          slotDefault={$$form => (
            <>
              {this._renderLegal($$form.formState.isSubmitting)}
              <button
                disabled={$$form.formState.isSubmitting || this.signinDisabled}
                type="submit"
                class="btn mt-2 w-full btn-primary"
              >
                {this.scope.locale.Login()}
              </button>
            </>
          )}
        ></ZFormFieldBlank>
      </ZForm>
    );
  }

  _renderRecoveryActions() {
    return (
      <div class="mt-4 flex items-center justify-between text-sm">
        <button class="link link-primary" type="button" onClick={() => this.gotoRegister()}>
          {this.scope.locale.CreateAccount()}
        </button>
        <button class="link" type="button" onClick={() => this.gotoPasswordResetRequest()}>
          {this.scope.locale.ForgotPassword()}
        </button>
      </div>
    );
  }

  _renderLegal(disabled: boolean) {
    const query = this.publicationQuery;
    if (query.isError) {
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
        acceptedVersion={this.checkedVersion}
        disabled={disabled}
        onAcceptVersion={version => this.updateConsent(version)}
      />
    );
  }

  _renderGithub() {
    return (
      <ZButton
        class="btn mt-2 w-full btn-default"
        disabled={this.signinDisabled}
        onPerform={() => this.loginGitHub()}
      >
        <ZIcon name=":auth:github" width={24}></ZIcon>
        {this.scope.locale.LoginGitHub()}
      </ZButton>
    );
  }
}
