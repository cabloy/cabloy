import { RouterLink } from '@cabloy/vue-router';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';

import { ZLegalConsentControl } from '../../.metadata/component/legalConsentControl.ts';
import { ModelLegal } from '../../model/legal.ts';

@Controller()
export class ControllerPageLegalConsent extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  private _clientReady = false;
  private _pending?: ReturnType<ModelLegal['readPendingSignin']>;
  private _acceptedVersion?: string;
  private _restartRequired = false;

  protected async __init__() {
    this.$ssr.handleDirectOrOnHydrated(() => {
      this._pending = this.$$modelLegal.readPendingSignin();
      this._clientReady = true;
    });
  }

  protected render() {
    return (
      <main class="flex min-h-screen items-center bg-base-200 p-6">
        <section class="card mx-auto w-full max-w-lg bg-base-100 shadow-xl">
          <div class="card-body gap-4">
            <h1 class="card-title text-2xl">{this.scope.locale.LegalContinueTitle()}</h1>
            {this._renderConsent()}
          </div>
        </section>
      </main>
    );
  }

  private _renderConsent() {
    const locale = this.scope.locale;
    if (!this._clientReady) return <p role="status">{locale.LegalLoading()}</p>;
    if (!this._pending || this._restartRequired) return this._renderRestart();
    const query = this.$$modelLegal.usePublication();
    if (query.isError) {
      return (
        <>
          <p role="alert">{locale.LegalLoadFailed()}</p>
          <ZButton
            class="btn btn-outline"
            onPerform={async () => {
              await query.refetch({ throwOnError: true });
            }}
          >
            {locale.LegalTryAgain()}
          </ZButton>
          {this._renderLoginLink()}
        </>
      );
    }
    if (!query.isSuccess) return <p role="status">{locale.LegalLoading()}</p>;
    const publication = query.data?.publication;
    if (!publication) return this._renderRestart();
    if (this._pending.version !== undefined && publication.version !== this._pending.version) {
      return this._renderRestart();
    }
    return (
      <>
        <ZLegalConsentControl
          key={publication.version}
          publication={publication}
          acceptedVersion={this._acceptedVersion}
          onAcceptVersion={version => (this._acceptedVersion = version)}
          disabled={query.isFetching}
        />
        <ZButton
          class="btn btn-primary"
          disabled={query.isFetching || this._acceptedVersion !== publication.version}
          onPerform={() => this._continueSignin()}
        >
          {locale.LegalContinue()}
        </ZButton>
        {this._renderLoginLink()}
      </>
    );
  }

  private _renderRestart() {
    return (
      <>
        <p role="alert">{this.scope.locale.LegalSigninUnavailable()}</p>
        {this._renderLoginLink()}
      </>
    );
  }

  private _renderLoginLink() {
    return (
      <RouterLink
        class="link link-primary"
        to={this.app.$getPagePathLogin(this._pending?.returnTo ?? false)}
      >
        {this.scope.locale.LegalRestartSignin()}
      </RouterLink>
    );
  }

  private async _continueSignin() {
    const query = this.$$modelLegal.usePublication();
    const version = query.data?.publication?.version;
    if (
      !this._pending ||
      !query.isSuccess ||
      query.isFetching ||
      !version ||
      this._acceptedVersion !== version
    ) {
      return;
    }
    const continuation = this.$$modelLegal.getContinuation(version);
    try {
      await this.$passport.completeLegalSignin(continuation.input, continuation.returnTo);
      this.$$modelLegal.clearSignin(continuation.input.challenge);
      this.$logger.debug('home_legal.signin.continued');
    } catch (error) {
      const code = Number((error as { code?: unknown } | undefined)?.code);
      if (code === 409 && this._pending.version === undefined) {
        // OAuth already verified the identity; refresh the publication before asking again.
        this._acceptedVersion = undefined;
        await query.refetch();
        return;
      }
      if (code === 401 || code === 409) {
        this.$$modelLegal.clearSignin(continuation.input.challenge);
        this._restartRequired = true;
        return;
      }
      throw error;
    }
  }
}
