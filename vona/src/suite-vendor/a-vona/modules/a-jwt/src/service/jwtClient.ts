import { catchError, isNil } from '@cabloy/utils';
import jwt from 'jsonwebtoken';
import ms from 'ms';
import { BeanBase, cast, deepExtend } from 'vona';
import { Service } from 'vona-module-a-bean';

import type {
  IJwtClientOptions,
  IJwtClientRecord,
  IJwtPayload,
  IJwtSignOptions,
  IJwtVerifyOptions,
  IPayloadData,
} from '../types/jwt.ts';

@Service()
export class ServiceJwtClient extends BeanBase {
  private _jwtInstance: typeof jwt;
  private _clientName: keyof IJwtClientRecord;
  private _clientOptions: IJwtClientOptions;

  get instance(): typeof jwt {
    return this._jwtInstance;
  }

  protected __init__(clientName?: keyof IJwtClientRecord) {
    this._createClient(clientName);
  }

  private _createClient(clientName?: keyof IJwtClientRecord) {
    clientName = clientName || 'access';
    const configJwt = this.scope.config;
    const configClient = configJwt.clients[clientName];
    if (!configClient) throw new Error(`jwt client not found: ${clientName}`);
    const secret = configJwt.base.secret ?? this.app.config.server.keys[0];
    this._clientOptions = deepExtend({}, configJwt.base, { secret }, configClient);
    this._clientName = clientName;
    this._jwtInstance = jwt;
  }

  private get fieldClient() {
    return this.scope.config.field.payload.client;
  }

  private get fieldPath() {
    return this.scope.config.field.payload.path;
  }

  private get fieldData() {
    return this.scope.config.field.payload.data;
  }

  getExpiresIn(options?: IJwtSignOptions): number {
    const expiresIn = this._getSignOptions(options).expiresIn!;
    return typeof expiresIn === 'string' ? Math.floor(ms(expiresIn) / 1000) : expiresIn;
  }

  private _getSignOptions(options?: IJwtSignOptions) {
    return {
      ...this._clientOptions.signOptions,
      ...(options?.dev && {
        expiresIn: this.scope.config.clients.refresh.signOptions.expiresIn,
      }),
      ...(options?.temp && {
        expiresIn: this.scope.config.tempAuthToken.signOptions.expiresIn,
      }),
      ...(options?.expiresIn !== undefined && { expiresIn: options.expiresIn }),
    };
  }

  async sign(payloadData: IPayloadData, options?: IJwtSignOptions): Promise<string> {
    const [res, error] = await catchError(() => {
      return this._signInner(payloadData, options);
    });
    this.$loggerChild('jwt').debug(() => `jwt.sign: ${error ? 'failed' : 'completed'}`);
    if (error) throw error;
    return res;
  }

  private async _signInner(payloadData: IPayloadData, options?: IJwtSignOptions): Promise<string> {
    return new Promise((resolve, reject) => {
      const payload: IJwtPayload = {
        [this.fieldClient]: this._clientName,
        [this.fieldData]: payloadData,
      };
      if (options?.path) {
        payload[this.fieldPath] = options.path;
      }
      if (options?.iat !== undefined) {
        payload.iat = options.iat;
      }
      this._jwtInstance.sign(
        payload,
        this._clientOptions.secret!,
        this._getSignOptions(options),
        (err, encoded) => {
          if (err) return reject(err);
          resolve(encoded!);
        },
      );
    });
  }

  async verify(token?: string, options?: IJwtVerifyOptions): Promise<IPayloadData | undefined> {
    if (isNil(token) && this._clientName === 'access')
      token = this.scope.service.jwtExtract.fromAllWays();
    const [res, error] = await catchError(() => {
      return this._verifyInner(token, options);
    });
    this.$loggerChild('jwt').debug(() => `jwt.verify: ${error ? 'failed' : 'completed'}`);
    if (error) throw error;
    return res;
  }

  private async _verifyInner(
    token?: string,
    options?: IJwtVerifyOptions,
  ): Promise<IPayloadData | undefined> {
    if (!token) return undefined;
    return new Promise((resolve, reject) => {
      this._jwtInstance.verify(
        token,
        this._clientOptions.secret!,
        this._clientOptions.verifyOptions,
        (err, decoded) => {
          if (err) {
            return reject(err);
          }
          const payload = cast<IJwtPayload>(decoded);
          // check field client
          if (payload[this.fieldClient] !== this._clientName) return this.app.throw(401);
          // check field path
          if (!this._checkVerifyPath(payload[this.fieldPath], options?.path)) {
            return this.app.throw(401);
          }
          // passed
          resolve(payload[this.fieldData]);
        },
      );
    });
  }

  _checkVerifyPath(pathTarget: string | string[] | undefined, pathReal: string | undefined) {
    if (!pathTarget) return true;
    const path = pathReal ?? String(this.ctx.route.routePathRaw);
    const targets = Array.isArray(pathTarget) ? pathTarget : [pathTarget];
    return (
      targets.every(target => typeof target === 'string') && targets.some(target => target === path)
    );
  }
}
