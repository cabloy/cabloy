import type { IDecoratorControllerOptions } from 'vona-module-a-web';

import { BeanBase } from 'vona';
import { Api, v } from 'vona-module-a-openapiutils';
import { Passport } from 'vona-module-a-user';
import { Arg, Controller, Web } from 'vona-module-a-web';

import { DtoLegalDocumentResult } from '../dto/legalDocumentResult.tsx';
import { DtoLegalStatus } from '../dto/legalStatus.tsx';

export interface IControllerOptionsLegal extends IDecoratorControllerOptions {}

@Controller<IControllerOptionsLegal>('legal')
export class ControllerLegal extends BeanBase {
  @Web.get('publication')
  @Passport.public()
  @Api.tags(['HomeLegal'])
  @Api.body(DtoLegalStatus)
  publication(): DtoLegalStatus {
    this.ctx.set('Cache-Control', 'no-store');
    const version = this.scope.service.legal.currentVersion();
    return version === undefined ? {} : { publication: { version } };
  }

  @Web.get('termsService/:version/:locale')
  @Passport.public()
  @Api.tags(['HomeLegal'])
  @Api.body(DtoLegalDocumentResult)
  termsService(
    @Arg.param('version', v.max(128)) version: string,
    @Arg.param('locale') locale: string,
  ): DtoLegalDocumentResult {
    this.ctx.set('Cache-Control', 'no-store');
    return { document: this.scope.service.legal.document('termsService', version, locale) };
  }

  @Web.get('privacyPolicy/:version/:locale')
  @Passport.public()
  @Api.tags(['HomeLegal'])
  @Api.body(DtoLegalDocumentResult)
  privacyPolicy(
    @Arg.param('version', v.max(128)) version: string,
    @Arg.param('locale') locale: string,
  ): DtoLegalDocumentResult {
    this.ctx.set('Cache-Control', 'no-store');
    return { document: this.scope.service.legal.document('privacyPolicy', version, locale) };
  }
}
