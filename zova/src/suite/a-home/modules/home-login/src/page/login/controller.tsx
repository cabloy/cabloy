import type { TypeFormOnSubmitData } from 'zova-module-a-form';
import type { ApiApiHomeUserPassportloginRequestBody } from 'zova-module-home-api';

import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ModelLegal } from 'zova-module-home-legal';

@Controller()
export class ControllerPageLogin extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  private _acceptedVersion?: string;
  private _rememberedDefaultDismissed = false;
  rememberedVersion?: string;
  user: ApiApiHomeUserPassportloginRequestBody = {
    username: '',
    password: '',
    captcha: {
      id: '',
      token: '',
    },
  };

  protected async __init__() {
    if (this.sys.env.META_MODE === 'development') {
      this.user.username = 'admin';
      this.user.password = '123456';
    }
    this.ctx.meta.$ssr.handleDirectOrOnHydrated(() => {
      this.rememberedVersion = this.$$modelLegal.readRememberedVersion();
    });
    await $QueryEnsureLoaded(() => this.$passport.apiSchemasLogin.sdk);
  }

  get schema() {
    return this.$passport.schemaLogin;
  }

  get publicationQuery() {
    return this.$$modelLegal.usePublication();
  }

  get publication() {
    return this.publicationQuery.data?.publication;
  }

  get checkedVersion() {
    const version = this.publication?.version;
    if (version === this._acceptedVersion) return version;
    if (!this._rememberedDefaultDismissed && version === this.rememberedVersion) return version;
    return undefined;
  }

  get signinDisabled() {
    const query = this.publicationQuery;
    if (!query.data || query.isError) return true;
    return !!query.data.publication && !this.checkedVersion;
  }

  updateConsent(version?: string) {
    this._acceptedVersion = version;
    if (version === undefined) this._rememberedDefaultDismissed = true;
  }

  async submitLogin(data: TypeFormOnSubmitData<ApiApiHomeUserPassportloginRequestBody>) {
    try {
      await this.$passport.login().mutateAsync({ ...data.value, ...this._signinInput() });
    } catch (error: any) {
      if (error.code === 409) await this.refreshPublication();
      throw error;
    }
  }

  async refreshPublication() {
    this.updateConsent();
    await this.publicationQuery.refetch();
  }

  loginGitHub() {
    this.$passport.startOauthLogin('auth-oauth', 'oauth', 'github', this._signinInput());
  }

  private _signinInput() {
    if (this.signinDisabled)
      throw new Error('Review and accept the current legal documents first.');
    const version = this.publication?.version;
    return {
      // A remembered default lets the user try signing in; it is not explicit consent.
      legalVersion: version === this._acceptedVersion ? this._acceptedVersion : undefined,
      browserProof: version ? this.$$modelLegal.createBrowserProof() : undefined,
    };
  }

  gotoRegister() {
    return this.app.$gotoPage('/home/login/register', {
      query: { [this.sys.env.ROUTER_KEY_RETURNTO]: this.app.$getReturnTo() },
    });
  }

  gotoPasswordResetRequest() {
    return this.app.$gotoPage('/home/login/password-reset');
  }
}
