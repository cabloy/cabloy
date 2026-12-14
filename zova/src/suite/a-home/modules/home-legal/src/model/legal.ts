import type { IDecoratorModelOptions } from 'zova-module-a-model';

import { BeanModelBase, Model } from 'zova-module-a-model';

import type {
  ApiApiHomeLegalpublicationResponseBody,
  ApiApiHomeLegaltermsServiceResponseBody,
} from '../api/homeLegal.ts';
import type { LegalDocumentKind } from '../lib/legalDocumentLinks.tsx';

export interface IModelOptionsLegal extends IDecoratorModelOptions {}

export type LegalPublication = NonNullable<ApiApiHomeLegalpublicationResponseBody['publication']>;

export interface PendingLegalSignin {
  challenge: string;
  version?: string;
}

interface BrowserSignin {
  browserProof: string;
  pending?: PendingLegalSignin & { returnTo?: string };
}

interface LegalAcceptanceReceipt {
  legalId: string;
  legalVersion: string;
}

const signinTokenPattern = /^[a-f0-9]{64}$/;
const signinStorageKey = 'home-legal:signin';
const acceptanceStorageKey = 'home-legal:acceptance';

@Model<IModelOptionsLegal>()
export class ModelLegal extends BeanModelBase {
  usePublication() {
    return this.$useStateData<ApiApiHomeLegalpublicationResponseBody>({
      queryKey: ['publication'],
      queryFn: () => this.scope.api.homeLegal.publication({ authToken: false }),
      refetchOnWindowFocus: true,
      meta: { persister: false },
    });
  }

  useDocument(kind: LegalDocumentKind, version: string, isActive: () => boolean) {
    const locale = this.app.meta.locale.current;
    return this.$useStateData<{
      document: ApiApiHomeLegaltermsServiceResponseBody['document'] | null;
    }>({
      queryKey: ['document', kind, version, locale],
      // Memoized observers may outlive their selection. Only the active detail may fetch.
      enabled: () => isActive() && this.app.meta.locale.current === locale,
      staleTime: 0,
      refetchOnMount: () => this.$ssr.isRuntimeSsrHydrated,
      meta: { persister: false, disableSuspenseOnInit: true },
      queryFn: async ({ signal }) => {
        try {
          return await this.scope.api.homeLegal[kind]({
            authToken: false,
            params: { version, locale },
            signal,
          });
        } catch (error) {
          const code = Number((error as { code?: unknown } | undefined)?.code);
          // Transfer the unavailable state through SSR just like a successful document.
          if (code === 404) return { document: null };
          throw error;
        }
      },
    });
  }

  /** Start a fresh tab-bound sign-in after a user interaction. Never send this proof in a URL. */
  createBrowserProof(): string {
    if (this.$ssr.isRuntimeSsrHydrated) {
      try {
        const bytes = window.crypto.getRandomValues(new Uint8Array(32));
        const browserProof = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        this._writeSignin({ browserProof });
        return browserProof;
      } catch {
        // Sign-in must not proceed without the proof that binds a possible continuation.
      }
    }
    throw new Error(this.scope.locale.LegalSigninStorageUnavailable());
  }

  async beginConsent(pending: PendingLegalSignin, returnTo?: string) {
    const signin = this._readSignin();
    if (!signin || signin.pending || !signinTokenPattern.test(pending.challenge)) {
      throw new Error(this.scope.locale.LegalSigninUnavailable());
    }
    try {
      this._writeSignin({
        browserProof: signin.browserProof,
        pending: { ...pending, returnTo: this.app.$getReturnTo(returnTo) },
      });
    } catch {
      throw new Error(this.scope.locale.LegalSigninStorageUnavailable());
    }
    this.$logger.debug('home_legal.signin.pending');
    await this.app.$gotoPage('/home/legal/legalConsent', { replace: true });
  }

  readPendingSignin(): (Pick<PendingLegalSignin, 'version'> & { returnTo?: string }) | undefined {
    const pending = this._readSignin()?.pending;
    if (pending) return { version: pending.version, returnTo: pending.returnTo };
  }

  getContinuation(legalVersion: string) {
    const signin = this._readSignin();
    if (
      !signin?.pending ||
      (signin.pending.version !== undefined && signin.pending.version !== legalVersion)
    ) {
      throw new Error(this.scope.locale.LegalSigninUnavailable());
    }
    const { challenge, returnTo } = signin.pending;
    return {
      input: { challenge, browserProof: signin.browserProof, legalVersion },
      returnTo: this.app.$getReturnTo(returnTo),
    };
  }

  clearSignin(challenge?: string) {
    if (!this.$ssr.isRuntimeSsrHydrated) return;
    if (challenge !== undefined && this._readSignin()?.pending?.challenge !== challenge) return;
    try {
      window.sessionStorage.removeItem(signinStorageKey);
    } catch {
      // An accepted challenge is consumed on the server even if local cleanup fails.
    }
  }

  /** Called only with a receipt from a completed server-authorized sign-in or registration. */
  rememberAcceptance(receipt?: LegalAcceptanceReceipt) {
    if (!this.$ssr.isRuntimeSsrHydrated || !receipt?.legalId || !receipt.legalVersion) return;
    const { legalId, legalVersion } = receipt;
    try {
      window.localStorage.setItem(acceptanceStorageKey, JSON.stringify({ legalId, legalVersion }));
    } catch {
      // This browser indication isn't authority and must not block a successful action.
    }
  }

  readRememberedVersion(): string | undefined {
    if (!this.$ssr.isRuntimeSsrHydrated) return;
    try {
      const value = window.localStorage.getItem(acceptanceStorageKey);
      if (!value) return;
      const receipt: Partial<LegalAcceptanceReceipt> | null = JSON.parse(value);
      if (typeof receipt?.legalVersion === 'string') return receipt.legalVersion;
    } catch {
      return undefined;
    }
  }

  private _writeSignin(signin: BrowserSignin) {
    window.sessionStorage.setItem(signinStorageKey, JSON.stringify(signin));
  }

  private _readSignin(): BrowserSignin | undefined {
    if (!this.$ssr.isRuntimeSsrHydrated) return;
    try {
      const value = window.sessionStorage.getItem(signinStorageKey);
      if (!value) return;
      const signin: BrowserSignin = JSON.parse(value);
      if (typeof signin?.browserProof !== 'string' || !signinTokenPattern.test(signin.browserProof))
        return;
      const pending = signin.pending;
      if (
        pending &&
        (typeof pending.challenge !== 'string' || !signinTokenPattern.test(pending.challenge))
      ) {
        return;
      }
      return signin;
    } catch {
      return undefined;
    }
  }
}
