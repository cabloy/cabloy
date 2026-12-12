import type { InputHTMLAttributes } from 'vue';

import { defineComponent, h, onMounted, onUnmounted, shallowRef, useId } from 'vue';
import { useApp } from 'zova';
import { ZButton } from 'zova-module-basic-button';

type IDateInputAttrs = Pick<
  InputHTMLAttributes,
  'disabled' | 'readonly' | 'min' | 'max' | 'name' | 'aria-invalid' | 'aria-describedby'
>;

interface IDatePickerProps {
  getValue: () => string | undefined;
  onValue: (value: string | undefined) => void;
  onFieldBlur?: () => void;
  label: string;
  clearLabel: string;
  inputAttrs?: IDateInputAttrs;
}

let calendarLoad: Promise<boolean> | undefined;

export const DatePicker = defineComponent(
  (props: IDatePickerProps) => {
    const app = useApp();
    const popupId = `${useId()}-date-picker`;
    const triggerId = `${popupId}-trigger`;
    const mode = shallowRef<'pending' | 'native' | 'calendar'>('pending');
    const open = shallowRef(false);
    let popup: HTMLDivElement | undefined;
    let disposed = false;

    onMounted(() => {
      app.ctx.meta.$ssr.handleDirectOrOnHydrated(async () => {
        if (disposed) return;
        if (typeof HTMLElement.prototype.showPopover !== 'function') {
          mode.value = 'native';
          return;
        }
        // Cally registers its custom elements on import; do not evaluate it during SSR.
        calendarLoad ??= import('cally').then(
          () => true,
          () => {
            app.sys.meta.logger.get('default').debug('basic-date.calendar.load-fallback');
            return false;
          },
        );
        const loaded = await calendarLoad;
        if (!disposed) mode.value = loaded ? 'calendar' : 'native';
      });
    });
    onUnmounted(() => {
      disposed = true;
    });

    function focusTrigger() {
      popup?.ownerDocument.getElementById(triggerId)?.focus({ preventScroll: true });
    }

    function closePicker() {
      // Move focus within the field before dismissing the popup.
      focusTrigger();
      popup?.hidePopover();
    }

    function commit(value?: string) {
      if (value !== (props.getValue() || undefined)) props.onValue(value);
      closePicker();
    }

    function handleKeydown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !popup?.matches(':popover-open')) return;
      // Dismiss the calendar, not the enclosing form dialog.
      event.preventDefault();
      event.stopPropagation();
      closePicker();
    }

    function handleFocusout(event: FocusEvent) {
      const field = event.currentTarget as HTMLElement;
      if (event.relatedTarget instanceof Node && field.contains(event.relatedTarget)) return;
      // Hiding a native popover can briefly unset focus before returning it to the trigger.
      queueMicrotask(() => {
        if (field.isConnected && !field.contains(field.ownerDocument.activeElement)) {
          props.onFieldBlur?.();
        }
      });
    }

    function handleToggle(event: ToggleEvent) {
      open.value = event.newState === 'open';
      if (!open.value) return;
      const calendar = popup?.querySelector('calendar-date');
      if (calendar?.querySelector('calendar-month')?.shadowRoot) calendar.focus();
    }

    return () => {
      const value = mode.value === 'pending' ? '' : props.getValue() || '';
      const attrs = props.inputAttrs;
      const disabled =
        attrs?.disabled != null && attrs.disabled !== false && attrs.disabled !== 'false';
      const readonly =
        attrs?.readonly != null && attrs.readonly !== false && attrs.readonly !== 'false';
      if (mode.value !== 'calendar' || disabled || readonly) {
        return (
          <input
            {...attrs}
            type="date"
            value={value}
            aria-label={props.label}
            disabled={mode.value === 'pending' || disabled}
            readonly={readonly}
            onInput={event =>
              props.onValue((event.currentTarget as HTMLInputElement).value || undefined)
            }
            onBlur={() => props.onFieldBlur?.()}
          />
        );
      }
      const locale = app.bean.scope('basic-date').locale;
      return (
        <div
          class="inline-flex min-w-0 max-w-full items-center"
          onFocusout={handleFocusout}
          onKeydown={handleKeydown}
        >
          <ZButton
            id={triggerId}
            type="button"
            class="min-w-0 w-full cursor-pointer text-start focus-visible:outline-2"
            {...{ popovertarget: popupId }}
            aria-haspopup="dialog"
            aria-controls={popupId}
            aria-expanded={open.value}
            aria-label={value ? `${props.label}, ${value}` : props.label}
            aria-invalid={attrs?.['aria-invalid']}
            aria-describedby={attrs?.['aria-describedby']}
            onClick={event => (event.currentTarget as HTMLElement).focus({ preventScroll: true })}
          >
            <span class="block truncate">{value || props.label}</span>
          </ZButton>
          <div
            ref={element => {
              popup = element as HTMLDivElement | undefined;
            }}
            id={popupId}
            {...{ popover: 'auto', onToggle: handleToggle }}
            role="dialog"
            aria-label={props.label}
            class="m-auto max-h-[calc(100vh-1rem)] max-w-[calc(100vw-1rem)] overflow-auto rounded-box border border-base-300 bg-base-100 text-base-content shadow-lg supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:[position-area:block-end_span-inline-end] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
          >
            {h(
              'calendar-date',
              {
                class: 'cally',
                value,
                locale: app.meta.locale.current,
                min: attrs?.min == null ? '' : String(attrs.min),
                max: attrs?.max == null ? '' : String(attrs.max),
                onChange: (event: Event) => {
                  event.stopPropagation();
                  commit(
                    (event.currentTarget as HTMLElementTagNameMap['calendar-date']).value ||
                      undefined,
                  );
                },
              },
              [
                h('span', { slot: 'previous' }, locale.PreviousMonth()),
                h('span', { slot: 'next' }, locale.NextMonth()),
                h('calendar-month'),
              ],
            )}
            <div class="flex justify-end px-3 pb-2">
              <ZButton
                type="button"
                class="btn btn-ghost btn-sm"
                disabled={!value}
                onPerform={() => commit()}
              >
                {props.clearLabel}
              </ZButton>
            </div>
          </div>
        </div>
      );
    };
  },
  { props: ['getValue', 'onValue', 'onFieldBlur', 'label', 'clearLabel', 'inputAttrs'] },
);
