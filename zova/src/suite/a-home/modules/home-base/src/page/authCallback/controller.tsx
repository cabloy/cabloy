import { z } from 'zod';
import { BeanControllerPageBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

export const ControllerPageAuthCallbackSchemaQuery = z.object({
  'returnTo': z.string().optional(),
  'x-vona-oauth-code': z.string().optional(),
});

@Controller()
export class ControllerPageAuthCallback extends BeanControllerPageBase {
  protected async __init__() {
    if (process.env.CLIENT) {
      this.$controllerMounted(() => this.$ssr.handleDirectOrOnHydrated(() => this._handleAuth()));
    }
  }

  private async _handleAuth() {
    const challenge = new URLSearchParams(window.location.hash.slice(1)).get(
      'x-vona-signin-challenge',
    );
    const code = this.$query['x-vona-oauth-code'];
    if (challenge !== null || code) {
      const url = new URL(window.location.href);
      url.hash = '';
      url.searchParams.delete('x-vona-oauth-code');
      window.history.replaceState(window.history.state, '', url);
    }
    try {
      if (challenge !== null) {
        await this.$passport.beginLegalSignin({ challenge });
      } else if (code) {
        await this.$passport.loginByOauthCode().mutateAsync({ code });
      } else {
        await this.app.$gotoLogin(this.app.$getReturnTo());
      }
    } catch (error: any) {
      await this.$performCommand('basic-commands:alert', {
        type: 'error',
        text: error.message,
      });
      await this.app.$gotoLogin(this.app.$getReturnTo());
    }
  }

  protected render() {
    return null;
  }
}
