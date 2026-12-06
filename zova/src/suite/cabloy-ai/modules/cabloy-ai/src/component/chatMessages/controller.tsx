import type { LinkNodeProps } from 'markstream-vue';
import type { PropType } from 'vue';

import 'markstream-vue/index.css';
import { RouterLink } from '@cabloy/vue-router';
import MarkdownRender, {
  LinkNode,
  removeCustomComponents,
  setCustomComponents,
} from 'markstream-vue';
import { defineComponent, h, useId } from 'vue';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { createCopyFeedbackGroup, ZCopy } from 'zova-module-basic-copy';

import type { ApiSchemaCabloyAiDtoChatMessage } from '../../api/openapi/schemas.ts';
import type { ChatMessageView, ModelChat } from '../../model/chat.ts';

function calendarDay(format: Intl.DateTimeFormat, date: Date): number {
  const parts = format.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(p => p.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
}

function messageTimeFormatter(locale: string, timeZone: string, now: Date) {
  const calendar = new Intl.DateTimeFormat('en', {
    timeZone,
    calendar: 'iso8601',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const today = calendarDay(calendar, now);
  const year = new Date(today).getUTCFullYear();
  const clock = new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(locale, { timeZone, month: 'short', day: 'numeric' });
  const dated = new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (value: Date) => {
    const day = calendarDay(calendar, value);
    return {
      dayOffset: (day - today) / 86_400_000,
      clock: clock.format(value),
      date: new Date(day).getUTCFullYear() === year ? date.format(value) : undefined,
      full: dated.format(value),
    };
  };
}

function isResourcePagePath(href: string): boolean {
  return /^\/rest\/resource\/[^/?#]+(?:\/[^/?#]+(?:\/edit)?)?$/.test(href);
}

const ChatMarkdownLink = defineComponent({
  props: {
    node: { type: Object as PropType<LinkNodeProps['node']>, required: true },
    indexKey: { type: [String, Number] as PropType<string | number>, required: true },
    customId: String,
  },
  setup(props) {
    const href = props.node.href;
    if (!isResourcePagePath(href)) {
      return () => h(LinkNode, props);
    }
    return () =>
      h(
        RouterLink,
        {
          class: 'link-node',
          to: href,
          title: props.node.title ?? undefined,
        },
        {
          default: () => props.node.text || props.node.children.map(child => child.raw).join(''),
        },
      );
  },
});

export interface ControllerChatMessagesProps {
  model: ModelChat;
  saved?: ApiSchemaCabloyAiDtoChatMessage[];
  markdownClass: string;
}

@Controller()
export class ControllerChatMessages extends BeanControllerBase {
  static $propsDefault = {};

  private _markdownCustomId!: string;
  private _messageTimes!: Map<Date, { datetime: string; label: string; title: string }>;
  private readonly _copyFeedback = createCopyFeedbackGroup();

  protected __init__() {
    this._markdownCustomId = `cabloy-ai-chat-messages-${useId()}`;
    setCustomComponents(this._markdownCustomId, { link: ChatMarkdownLink });
    this._messageTimes = this.$computed(() => this._formatMessageTimes());
    if (process.env.CLIENT) {
      this.$watch(
        [
          () => this.$props.model.accountGeneration,
          () => this.$props.model.selectedId,
          () => this.$pageHost?.active,
        ],
        () => this._copyFeedback.reset(),
        { flush: 'sync' },
      );
    }
  }

  protected __dispose__() {
    this._copyFeedback.reset();
    removeCustomComponents(this._markdownCustomId);
  }

  private _formatMessageTimes() {
    const times = new Map<Date, { datetime: string; label: string; title: string }>();
    const { model, saved } = this.$props;
    const timestamps = saved?.map(message => message.createdAt) ?? [];
    const sentAt = model.pendingUserSentAt;
    if (sentAt) timestamps.push(sentAt);
    if (!timestamps.length) return times;
    const { current, tz } = this.app.meta.locale;
    // The server and initial client render cannot rely on a shared clock or browser time zone.
    const hydrated = this.$ssr.isRuntimeSsrHydrated;
    const format = hydrated ? messageTimeFormatter(current, tz, new Date()) : undefined;
    const absolute = new Intl.DateTimeFormat(current, {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    });
    for (const createdAt of timestamps) {
      if (!createdAt) continue;
      const value = new Date(createdAt);
      if (!Number.isFinite(value.getTime())) continue;
      const datetime = value.toISOString();
      const local = format?.(value);
      const title = local?.full ?? absolute.format(value);
      const label =
        local?.dayOffset === 0
          ? this.scope.locale.ChatMessageToday(local.clock)
          : local?.dayOffset === -1
            ? this.scope.locale.ChatMessageYesterday(local.clock)
            : local?.date
              ? `${local.date} · ${local.clock}`
              : title;
      times.set(createdAt, { datetime, title, label });
    }
    return times;
  }

  private _renderFooter(message: ChatMessageView) {
    const time = message.createdAt && this._messageTimes.get(message.createdAt);
    const canCopy = !!message.text.trim() && (message.role === 'user' || !message.pending);
    if (!time && !canCopy) return;
    return (
      <footer class="chat-footer items-center gap-1 text-xs text-base-content/70">
        {time && (
          <time datetime={time.datetime} title={time.title}>
            {time.label}
          </time>
        )}
        {canCopy && (
          <ZCopy
            text={message.text}
            label={this.scope.locale.ChatMessageCopy()}
            feedbackGroup={this._copyFeedback}
          />
        )}
      </footer>
    );
  }

  protected render() {
    const { model, saved, markdownClass } = this.$props;
    return model.messages(saved).map(message => (
      <article
        key={message.key}
        class={['chat', message.role === 'user' ? 'chat-end' : 'chat-start']}
        data-testid={message.role === 'assistant' && message.pending ? 'ai-chat-stream' : undefined}
      >
        <div class="chat-header text-xs">
          {message.role === 'user'
            ? this.scope.locale.ChatYou()
            : message.pending
              ? this.scope.locale.ChatAssistantLive()
              : this.scope.locale.ChatAssistant()}
        </div>
        <div class="chat-bubble max-w-full break-words">
          {message.role === 'user' ? (
            <span class="whitespace-pre-wrap">{message.text}</span>
          ) : (
            <div class={markdownClass}>
              <MarkdownRender
                mode="chat"
                content={message.text}
                final={!message.pending || !model.streaming}
                htmlPolicy="safe"
                customId={this._markdownCustomId}
                isDark={this.$theme.dark}
              />
            </div>
          )}
        </div>
        {this._renderFooter(message)}
      </article>
    ));
  }
}
