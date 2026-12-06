import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $icon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';

import type { CopyFeedbackGroup } from '../../lib/copyFeedbackGroup.ts';

import { createCopyFeedbackGroup } from '../../lib/copyFeedbackGroup.ts';

export interface ControllerCopyProps {
  'text': string;
  'label'?: string;
  'mode'?: 'icon' | 'text';
  'disabled'?: boolean;
  'data-testid'?: string;
  'feedbackGroup'?: CopyFeedbackGroup;
}

@Controller()
export class ControllerCopy extends BeanControllerBase {
  static $propsDefault = {};

  private readonly _owner = Symbol('copy button');
  private readonly _localFeedback = createCopyFeedbackGroup();
  private _revision = 0;

  protected __init__() {
    if (process.env.CLIENT) {
      this.$watch(
        [
          () => this.$props.text,
          () => this._feedbackGroup,
          () => (this.$props.feedbackGroup ? undefined : this.$pageHost?.active),
        ],
        (_current, [, previousGroup]) => this._invalidate(previousGroup),
        { flush: 'sync' },
      );
    }
  }

  protected __dispose__() {
    this._invalidate(this._feedbackGroup);
  }

  private get _feedbackGroup() {
    return this.$props.feedbackGroup ?? this._localFeedback;
  }

  private _invalidate(group: CopyFeedbackGroup) {
    ++this._revision;
    group.clear(this._owner);
  }

  private async _copy(
    text: string,
    group: CopyFeedbackGroup,
    generation: number,
    revision: number,
  ) {
    const isCurrent = () =>
      revision === this._revision &&
      generation === group.generation &&
      this.$pageHost?.active !== false;
    if (!isCurrent()) return;
    group.clear();
    try {
      await this.$performCommand('basic-commands:copy', { text });
    } catch (error) {
      if (isCurrent()) throw error;
      return;
    }
    if (!isCurrent()) return;
    this.$logger.debug('clipboard text copied');
    group.show(this._owner);
  }

  protected render() {
    const { text, label = this.scope.locale.CopyText(), mode, disabled } = this.$props;
    const group = this._feedbackGroup;
    const generation = group.generation;
    const revision = this._revision;
    const copied = group.isCopied(this._owner);
    const showLabel = mode === 'text';
    return (
      <span class="relative inline-flex">
        <ZButton
          data-testid={this.$props['data-testid']}
          class={showLabel ? 'btn btn-outline btn-sm' : 'btn btn-ghost btn-square btn-sm'}
          disabled={disabled}
          aria-label={label}
          title={showLabel || copied ? undefined : label}
          onPerform={() => this._copy(text, group, generation, revision)}
        >
          {$icon(copied ? '::done' : ':outline:copy-outline', 16)}
          {showLabel ? label : undefined}
        </ZButton>
        <span
          class={
            copied
              ? 'pointer-events-none absolute bottom-full right-0 z-10 whitespace-nowrap rounded bg-neutral px-2 py-1 text-xs text-neutral-content'
              : 'sr-only'
          }
          role="status"
        >
          {copied ? this.scope.locale.CopyTextDone() : ''}
        </span>
      </span>
    );
  }
}
