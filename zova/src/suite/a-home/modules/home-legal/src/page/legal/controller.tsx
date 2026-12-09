import { RouterLink } from '@cabloy/vue-router';
import { z } from 'zod';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';

import { legalDocuments, renderLegalDocumentLink } from '../../lib/legalDocumentLinks.tsx';
import { ModelLegal } from '../../model/legal.ts';

export const ControllerPageLegalSchemaQuery = z
  .object({
    document: z.string().optional().catch(''),
    version: z.string().optional().catch(''),
  })
  .transform(({ document, version }) => ({ document, version }));

@Controller()
export class ControllerPageLegal extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  protected async __init__() {
    const selection = this._selection();
    // Use the controller boundary so initial load errors replay consistently during hydration.
    if (selection === undefined) {
      await $QueryEnsureLoaded(() => this.$$modelLegal.usePublication());
    } else if (selection) {
      await $QueryEnsureLoaded(() => this._useDocument(selection));
    }
  }

  protected render() {
    const selection = this._selection();
    return (
      <main class="mx-auto max-w-3xl space-y-6 px-6 py-16">
        {selection === undefined
          ? this._renderIndex()
          : selection
            ? this._renderDocument(selection)
            : this._renderUnavailable()}
      </main>
    );
  }

  private _selection() {
    const { document: kind, version } = this.$query;
    if (kind === undefined && version === undefined) return undefined;
    if ((kind !== 'termsService' && kind !== 'privacyPolicy') || !version) return null;
    return { kind, version } as const;
  }

  private _useDocument({
    kind,
    version,
  }: NonNullable<ReturnType<ControllerPageLegal['_selection']>>) {
    return this.$$modelLegal.useDocument(
      kind,
      version,
      () =>
        this.$pageHost?.active !== false &&
        this.$query.document === kind &&
        this.$query.version === version,
    );
  }

  private _renderIndex() {
    const locale = this.scope.locale;
    const query = this.$$modelLegal.usePublication();
    if (query.isError) return this._renderLoadError(() => query.refetch({ throwOnError: true }));
    if (!query.isSuccess) return <p role="status">{locale.LegalLoading()}</p>;
    const publication = query.data?.publication;
    if (!publication) return <p>{locale.LegalNoPublication()}</p>;
    return (
      <>
        <h1 class="text-2xl font-semibold">{locale.LegalDocuments()}</h1>
        <p>{locale.LegalRevision(publication.version)}</p>
        {this._renderDocumentLinks(publication.version)}
      </>
    );
  }

  private _renderDocument(selection: NonNullable<ReturnType<ControllerPageLegal['_selection']>>) {
    const locale = this.scope.locale;
    const query = this._useDocument(selection);
    // Do not display a cached revision while the active URL is being revalidated.
    if (query.isPending || query.isFetching) return <p role="status">{locale.LegalLoading()}</p>;
    if (query.isError) return this._renderLoadError(() => query.refetch({ throwOnError: true }));
    const document = query.data?.document;
    if (!document || document.version !== selection.version) return this._renderUnavailable();
    return (
      <article class="space-y-4">
        <h1 class="text-2xl font-semibold">
          {selection.kind === 'termsService' ? locale.TermsOfService() : locale.PrivacyPolicy()}
        </h1>
        <p>{locale.LegalRevision(document.version)}</p>
        <div class="whitespace-pre-wrap break-words">{document.text}</div>
      </article>
    );
  }

  private _renderUnavailable() {
    const locale = this.scope.locale;
    return (
      <>
        <h1 class="text-2xl font-semibold">{locale.LegalRevisionUnavailable()}</h1>
        <RouterLink class="link link-primary" to={this.$router.getPagePath('/home/legal')}>
          {locale.LegalOpenCurrent()}
        </RouterLink>
      </>
    );
  }

  private _renderLoadError(retry: () => Promise<unknown>) {
    const locale = this.scope.locale;
    return (
      <>
        <p role="alert">{locale.LegalLoadFailed()}</p>
        <ZButton
          class="btn btn-outline"
          onPerform={async () => {
            await retry();
          }}
        >
          {locale.LegalTryAgain()}
        </ZButton>
      </>
    );
  }

  private _renderDocumentLinks(version: string) {
    return (
      <ul class="flex flex-wrap gap-x-4 gap-y-1">
        {legalDocuments.map(document => (
          <li key={document}>{renderLegalDocumentLink(this.app, document, version)}</li>
        ))}
      </ul>
    );
  }
}
