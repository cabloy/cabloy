import type { IJwtInfo } from 'zova-module-a-interceptor';
import type { IDecoratorModelOptions } from 'zova-module-a-model';
import type {
  ApiApiHomeUserPassportcontinueSigninRequestBody,
  ApiApiHomeUserPassportcreatePassportJwtFromOauthCodeRequestBody,
  ApiApiHomeUserPassportcreatePassportJwtFromOauthCodeResponseBody,
  ApiApiHomeUserPassportloginRequestBody,
  ApiApiHomeUserPassportloginResponseBody,
} from 'zova-module-home-api';
import type { ModelLegal } from 'zova-module-home-legal';

import { isNil } from '@cabloy/utils';
import { SchemaObject } from 'openapi3-ts/oas31';
import { $QueryEnsureFresh, $QueryGetFresh, BeanModelBase, Model } from 'zova-module-a-model';
import { IPermissionHintGeneral, TypeOpenapiPermissions } from 'zova-module-a-openapi';
import { ApiApiHomeUserPassportloginOauthPath, OpenApiBaseURL } from 'zova-module-home-api';
import { isRoleSiteAdmitted } from 'zova-module-home-base';

import { matchPermissionAction } from '../lib/permissionActionMatcher.ts';

export interface IModelOptionsPassport extends IDecoratorModelOptions {}

type PassportJwt = ApiApiHomeUserPassportcreatePassportJwtFromOauthCodeResponseBody;

@Model<IModelOptionsPassport>()
export class ModelPassport extends BeanModelBase {
  passport?: PassportJwt['passport'];
  jwt?: PassportJwt['jwt'];
  accessToken?: string;
  expireTime?: number;
  schemaLogin?: SchemaObject;
  private _passportRevision = 0;
  private _identityUpdating = false;

  protected async __init__() {}

  async appInitialize() {
    this.schemaLogin = this.$computed(() => {
      return this.apiSchemasLogin.requestBody;
    });
    this.passport = process.env.CLIENT
      ? this.$useStateLocal({ queryKey: ['passport'] })
      : this.$useStateMem({ queryKey: ['passport'] });
    this.jwt = this.$useStateLocal({ queryKey: ['jwt'] });
    this.expireTime = this.$useStateLocal({ queryKey: ['expireTime'] });
    this.accessToken = this.$ssr.cookieDisabledOnServer
      ? undefined
      : this.$useStateCookie({ queryKey: ['token'] });
    if (process.env.CLIENT) {
      this._setLocaleTz();
    }
    this._syncPersistenceIdentity(true);
    this.$watch(
      () => [this.passport?.instanceId, this.passport?.user?.id, this.sys.env.SITE_ID],
      () => {
        if (this._identityUpdating) return;
        ++this._passportRevision;
        this._syncPersistenceIdentity();
      },
      { flush: 'sync' },
    );
  }

  private _syncPersistenceIdentity(initial = false, options: { refetchActive?: boolean } = {}) {
    const passport = this.passport;
    this.$modelPersistence.update(
      {
        instanceId: passport?.user ? passport.instanceId : null,
        siteId: this.sys.env.SITE_ID,
        userId: passport?.user?.id,
      },
      { initial, ...options },
    );
  }

  get apiSchemasLogin() {
    return this.$apiSchema.homeUserPassport.login({ authToken: false });
  }

  login() {
    return this.$useMutationData<
      ApiApiHomeUserPassportloginResponseBody,
      ApiApiHomeUserPassportloginRequestBody
    >({
      mutationKey: ['login'],
      mutationFn: async params => {
        return this.$api.homeUserPassport.login(params, { authToken: false });
      },
      onSuccess: async data => {
        if ('challenge' in data) {
          await this.beginLegalSignin(data);
          return;
        }
        await this.afterLogin(data);
      },
    });
  }

  async beginLegalSignin(pending: { challenge: string; version?: string }) {
    await (await this._getModelLegal()).beginConsent(pending, this.app.$getReturnTo());
  }

  async completeLegalSignin(
    data: ApiApiHomeUserPassportcontinueSigninRequestBody,
    returnTo?: string,
  ) {
    const result = await this.$api.homeUserPassport.continueSignin(data, { authToken: false });
    await this.afterLogin(result, returnTo);
  }

  loginByOauthCode() {
    return this.$useMutationData<
      ApiApiHomeUserPassportcreatePassportJwtFromOauthCodeResponseBody,
      ApiApiHomeUserPassportcreatePassportJwtFromOauthCodeRequestBody
    >({
      mutationKey: ['loginByOauthCode'],
      mutationFn: async params => {
        return this.$api.homeUserPassport.createPassportJwtFromOauthCode(params, {
          authToken: false,
        });
      },
      onSuccess: data => this.afterLogin(data),
    });
  }

  getTempAuthToken(options: { path?: string; staleTime: number }) {
    if (!process.env.CLIENT || !this.isAuthenticated) return;
    return this.$useStateData({
      queryKey: ['tempAuthToken', options.path],
      queryFn: async () => {
        return await this.$api.homeUserPassport.createTempAuthToken(undefined, {
          query: { path: options.path },
        });
      },
      staleTime: options.staleTime,
      meta: {
        disableSuspenseOnInit: true,
        persister: false,
        ssr: { dehydrate: false },
      },
    });
  }

  getFreshTempAuthToken(options: { path?: string; staleTime: number }): string | undefined {
    return $QueryGetFresh(
      () => this.getTempAuthToken(options),
      query => this._isTempAuthTokenExpired(query.data, query.dataUpdatedAt, options.staleTime),
    );
  }

  async ensureFreshTempAuthToken(options: {
    path?: string;
    staleTime: number;
  }): Promise<string | undefined> {
    return await $QueryEnsureFresh(
      () => this.getTempAuthToken(options),
      query => this._isTempAuthTokenExpired(query.data, query.dataUpdatedAt, options.staleTime),
    );
  }

  startOauthLogin(
    module: string,
    providerName: string,
    clientName: string,
    input: { legalVersion?: string; browserProof?: string },
  ) {
    const apiPath = this.sys.util.apiActionPathTranslate(ApiApiHomeUserPassportloginOauthPath, {
      module,
      providerName,
      clientName,
    });
    const redirect = this.$router.getPagePath(
      '/home/base/authCallback',
      { query: { returnTo: this.app.$getReturnTo() } },
      true,
    );
    // Navigate via POST so the browser proof never enters the URL or OAuth provider state.
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = `${OpenApiBaseURL(this.sys)}${apiPath}`;
    form.hidden = true;
    for (const [name, value] of Object.entries({ redirect, ...input })) {
      if (!value) continue;
      const field = document.createElement('input');
      field.type = 'hidden';
      field.name = name;
      field.value = value;
      form.append(field);
    }
    document.body.append(form);
    try {
      form.submit();
    } finally {
      form.remove();
    }
  }

  async afterLogin(data?: PassportJwt, returnTo?: string) {
    await this.rememberLegalSignin(data);
    this._setPassportJwt(data);
    await this.app.$gotoReturnTo(returnTo);
  }

  async rememberLegalSignin(data?: PassportJwt) {
    if (!data || !process.env.CLIENT) return;
    const legal = await this._getModelLegal();
    legal.rememberAcceptance(data.legalAcceptance ?? undefined);
    legal.clearSignin();
  }

  private async _getModelLegal(): Promise<ModelLegal> {
    return await this.app.bean._getBean('home-legal.model.legal', true);
  }

  isPassportSiteAdmitted(passport?: PassportJwt['passport']) {
    return isRoleSiteAdmitted(this.sys.env.SITE_ID, passport?.roles);
  }

  logout() {
    return this.$useMutationData<void, void>({
      mutationKey: ['logout'],
      mutationFn: async () => {
        await this.$api.homeUserPassport.logout();
      },
      onSuccess: async () => {
        await this.requireRelogin();
      },
    });
  }

  get isAuthenticated(): boolean {
    return !!this.passport;
    // return !!this.accessToken && !!this.expireTime && this.expireTime > Date.now();
  }

  get user() {
    return this.passport?.user;
  }

  get displayName(): string | undefined {
    return this.user?.displayName || this.user?.name;
  }

  get roles() {
    return this.passport?.roles;
  }

  get aiChatAccess(): boolean {
    return this.roles?.some(role => role.aiChatAccess === true) ?? false;
  }

  get isSystemAdmin() {
    return !!this.passport?.roles.some(item => item.name === 'systemAdmin');
  }

  async getJwtInfo(): Promise<IJwtInfo | undefined> {
    if (!this.accessToken) return undefined;
    return {
      accessToken: this.accessToken,
      refreshToken: this.jwt?.refreshToken,
      expiresIn: this.jwt?.expiresIn,
      expireTime: this.expireTime,
    };
  }

  async refreshAuthToken(refreshToken: string): Promise<IJwtInfo> {
    const jwt = await this.$api.homeUserPassport.refreshAuthToken(
      { refreshToken },
      { authToken: false },
    );
    this._setJwt(jwt);
    return (await this.getJwtInfo())!;
  }

  async ensurePassport() {
    if (!this.$ssr.cookieDisabledOnServer && !this.isAuthenticated && this.accessToken) {
      await this.refreshCurrent();
    }
    return this.passport;
  }

  async refreshCurrent() {
    if (this.$ssr.cookieDisabledOnServer || !this.accessToken) return;
    const revision = this._passportRevision;
    const passport = await this.$api.homeUserPassport.current();
    if (revision !== this._passportRevision) return this.passport;
    this._setPassport(passport ?? undefined);
    this._setLocaleTz();
    return this.passport;
  }

  async requireRelogin(returnTo?: string | boolean, cause?: string) {
    this._setPassportJwt(undefined, { refetchActive: false });
    // page: login
    await this.app.$gotoLogin(returnTo, cause);
    // clear: should after goto login page, avoid home-layoutadmin use some cache data
    await this.$clear();
  }

  private _isTempAuthTokenExpired(
    token: string | undefined,
    dataUpdatedAt: number,
    staleTime: number,
  ) {
    return token === undefined || dataUpdatedAt + staleTime <= Date.now();
  }

  private _setLocaleTz() {
    const user = this.passport?.user;
    if (!user) return;
    // locale
    if (user.locale) {
      const cookieLocale = this.app.meta.cookie.getItem(this.sys.config.locale.storeKey);
      if (!cookieLocale) {
        this.app.meta.locale.current = user.locale as any;
      }
    }
    // tz
    if (user.tz) {
      const cookieTz = this.app.meta.cookie.getItem(this.sys.config.tz.storeKey);
      if (!cookieTz) {
        this.app.meta.locale.tz = user.tz;
      }
    }
  }

  private _setPassportJwt(data?: PassportJwt, options: { refetchActive?: boolean } = {}) {
    this._identityUpdating = true;
    try {
      this._setPassport(data?.passport);
      this._setJwt(data?.jwt);
    } finally {
      this._identityUpdating = false;
      this._syncPersistenceIdentity(false, options);
    }
  }

  private _setPassport(passport?: PassportJwt['passport']) {
    ++this._passportRevision;
    this.passport = passport;
    if (!this._identityUpdating) this._syncPersistenceIdentity();
  }

  private _setJwt(jwt?: PassportJwt['jwt']) {
    if (jwt) {
      this.jwt = jwt;
      this.expireTime =
        Date.now() + (jwt.expiresIn - this.scope.config.accessToken.expireTimeDelay) * 1000;
      this.accessToken = jwt.accessToken;
    } else {
      this.jwt = undefined;
      this.expireTime = undefined;
      this.accessToken = undefined;
    }
  }

  public checkPermission(
    permissions: TypeOpenapiPermissions | undefined,
    actionName?: string,
    permissionHint?: IPermissionHintGeneral,
    currentData?: Record<string, unknown> | readonly Record<string, unknown>[],
  ): boolean {
    if (permissionHint?.public) return true;
    const permissionAction = permissionHint?.actionInherit ?? actionName;
    if (!permissionAction) return true;
    if (isNil(permissions)) return false;
    if (permissions === false) return false;
    if (permissions === true) return true;

    const actionPermission = permissions.actions?.[permissionAction];
    if (actionPermission !== undefined) {
      if (typeof actionPermission === 'boolean') return actionPermission;
      return matchPermissionAction(actionPermission, currentData);
    }

    if (
      permissions.roleIds &&
      permissions.roleIds.some(roleId => this.roles?.some(role => role.id === roleId))
    ) {
      return true;
    }
    if (
      permissions.roleNames &&
      permissions.roleNames.some(roleName => this.roles?.some(role => role.name === roleName))
    ) {
      return true;
    }
    return false;
  }
}
