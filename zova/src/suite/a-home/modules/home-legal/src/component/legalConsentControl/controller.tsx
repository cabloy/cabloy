import { useId } from 'vue';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { LegalPublication } from '../../model/legal.ts';

import { renderLegalDocumentLink } from '../../lib/legalDocumentLinks.tsx';

export interface ControllerLegalConsentControlProps {
  publication: LegalPublication;
  acceptedVersion?: string;
  onAcceptVersion: (version?: string) => void;
  disabled?: boolean;
}

@Controller()
export class ControllerLegalConsentControl extends BeanControllerBase {
  static $propsDefault = { disabled: false };

  private _checkboxId: string;

  protected async __init__() {
    this._checkboxId = this.$composable(useId);
  }

  protected render() {
    const locale = this.scope.locale;
    const { publication, acceptedVersion, onAcceptVersion, disabled } = this.$props;
    const sentenceId = `${this._checkboxId}-sentence`;
    return (
      <fieldset class="space-y-2 text-sm" disabled={disabled}>
        <div class="flex items-start gap-2">
          <input
            id={this._checkboxId}
            type="checkbox"
            class="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
            aria-labelledby={sentenceId}
            checked={acceptedVersion === publication.version}
            onChange={event => {
              onAcceptVersion(
                (event.currentTarget as HTMLInputElement).checked ? publication.version : undefined,
              );
            }}
          />
          <span id={sentenceId}>
            {locale
              .LegalAccept()
              .split(/(\{termsService\}|\{privacyPolicy\})/)
              .map((part, index) => {
                if (part === '{termsService}' || part === '{privacyPolicy}') {
                  const document = part === '{termsService}' ? 'termsService' : 'privacyPolicy';
                  return renderLegalDocumentLink(this.app, document, publication.version);
                }
                return (
                  <label key={index} htmlFor={this._checkboxId} class="cursor-pointer">
                    {part}
                  </label>
                );
              })}
          </span>
        </div>
      </fieldset>
    );
  }
}
