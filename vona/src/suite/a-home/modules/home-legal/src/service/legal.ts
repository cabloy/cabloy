import type { TableIdentity } from 'table-identity';
import type { ILocaleRecord } from 'vona';

import { BeanBase, canonicalizeLocale } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { DtoLegalAcceptanceReceipt } from '../dto/legalAcceptanceReceipt.tsx';
import type { DtoLegalDocument } from '../dto/legalDocument.tsx';

import { isManagedLegalTest } from '../config/config.ts';

@Service()
export class ServiceLegal extends BeanBase {
  currentVersion(): string | undefined {
    const config = this.scope.config;
    if (config.enabled === false) return undefined;
    const version = config.publication?.version;
    if (
      config.enabled !== true ||
      !this._isPublicationText(version) ||
      version !== version.trim() ||
      version.length > 128
    ) {
      return this.app.throw(503, 'legal publication is not configured correctly');
    }
    return version;
  }

  document(
    kind: 'termsService' | 'privacyPolicy',
    version: string,
    locale: string,
  ): DtoLegalDocument {
    if (this.currentVersion() !== version) {
      return this.app.throw(404, 'legal publication is not available');
    }
    const language = canonicalizeLocale(locale);
    // Unknown languages use the ordinary fallback without creating a locale cache for each URL.
    const displayLocale = (
      Object.hasOwn(this.app.meta.locales, language) ? language : 'en-us'
    ) as keyof ILocaleRecord;
    const prefix = isManagedLegalTest(this.app) ? 'Test' : this.app.meta.isDev ? 'Dev' : '';
    const key = `${prefix}${kind === 'termsService' ? 'TermsService' : 'PrivacyPolicy'}`;
    const text = this.scope.locale[key].locale(displayLocale);
    if (!this._isPublicationText(text)) {
      return this.app.throw(503, 'legal document is not configured correctly');
    }
    return { version, text };
  }

  async getAcceptance(userId: TableIdentity): Promise<DtoLegalAcceptanceReceipt | undefined> {
    const version = this.currentVersion();
    if (version === undefined) return undefined;
    return await this._findReceipt(userId, version);
  }

  async accept(userId: TableIdentity, version: string): Promise<DtoLegalAcceptanceReceipt> {
    // The lock must cover the committed insert, not just a write inside someone else's transaction.
    if (this.bean.database.current.transaction.inTransaction) {
      throw new Error('Existing-user legal acceptance requires no active transaction');
    }
    return await this.scope.redlock.lock(`acceptance.${userId}`, async () => {
      this._requireCurrentVersion(version);
      const existing = await this._findReceipt(userId, version);
      return existing ?? (await this._insertAcceptance(userId, version));
    });
  }

  /** Only for a freshly inserted, uncommitted user owned by this registration transaction. */
  async acceptNewUser(userId: TableIdentity, version: string): Promise<DtoLegalAcceptanceReceipt> {
    if (!this.bean.database.current.transaction.inTransaction) {
      throw new Error('New-user legal acceptance requires the registration transaction');
    }
    this._requireCurrentVersion(version);
    return await this._insertAcceptance(userId, version);
  }

  private _isPublicationText(value: unknown): value is string {
    return (
      typeof value === 'string' &&
      value.trim().length > 0 &&
      value.isWellFormed() &&
      !value.includes('\0')
    );
  }

  private _requireCurrentVersion(version: string) {
    if (this.currentVersion() !== version) {
      this.app.throw(409, 'legal publication is no longer current');
    }
  }

  private async _findReceipt(
    userId: TableIdentity,
    legalVersion: string,
  ): Promise<DtoLegalAcceptanceReceipt | undefined> {
    const record = await this.scope.model.legalAcceptance.get(
      { userId, legalVersion },
      { columns: ['id', 'legalVersion'] },
    );
    return record ? { legalId: String(record.id), legalVersion: record.legalVersion } : undefined;
  }

  private async _insertAcceptance(
    userId: TableIdentity,
    legalVersion: string,
  ): Promise<DtoLegalAcceptanceReceipt> {
    const record = await this.scope.model.legalAcceptance.insert({ userId, legalVersion });
    this.$logger.debug('home_legal.acceptance.inserted');
    return { legalId: String(record.id), legalVersion };
  }
}
