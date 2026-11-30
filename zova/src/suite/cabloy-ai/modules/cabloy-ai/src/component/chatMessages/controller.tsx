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

import type { ApiSchemaCabloyAiDtoChatMessage } from '../../api/openapi/schemas.ts';
import type { ModelChat } from '../../model/chat.ts';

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

  protected __init__() {
    this._markdownCustomId = `cabloy-ai-chat-messages-${useId()}`;
    setCustomComponents(this._markdownCustomId, { link: ChatMarkdownLink });
  }

  protected __dispose__() {
    removeCustomComponents(this._markdownCustomId);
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
      </article>
    ));
  }
}
