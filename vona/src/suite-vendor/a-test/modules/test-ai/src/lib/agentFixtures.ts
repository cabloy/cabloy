import type { IAiAgentFixtureContribution } from 'vona-module-cabloy-ai/testing/agentFixtureRegistry';

import {
  imageReplacementMobile,
  imageReplacePromptPattern,
} from 'vona-module-training-student/testing';

import { chatFixture, chatImageReplacementFixture } from './agentChatFixture.ts';

export const testAiAgentFixtureContributions: readonly IAiAgentFixtureContribution[] = [
  {
    key: 'training-student:chat',
    supports(app) {
      return !!app.meta.modules?.['training-student'] && !!app.meta.modules?.['test-mcp'];
    },
    fixture: { ...chatFixture, instanceName: '', siteId: 'admin' },
    scenarios: [
      {
        key: 'training-student:chat-count',
        steps: [{ kind: 'prompt', text: '[ai-browser-count]' }],
      },
      {
        key: 'training-student:chat-proposal',
        steps: [{ kind: 'prompt', text: '[ai-browser-proposal]' }],
      },
    ],
  },
  {
    key: 'training-student:chat-image-replacement',
    supports(app, context) {
      return (
        !!app.meta.modules?.['training-student'] &&
        !!app.meta.modules?.['start-siteadmin'] &&
        context.isManagedTestApp()
      );
    },
    scenarios: [
      {
        key: 'training-student:chat-image-replacement',
        steps: [{ kind: 'prompt', text: '[ai-browser-image-replacement]' }],
      },
    ],
    fixture: {
      ...chatImageReplacementFixture,
      assertPrompt(text: string, prompt: unknown) {
        if (
          imageReplacePromptPattern.test(text) &&
          JSON.stringify(prompt).includes(imageReplacementMobile)
        ) {
          throw new Error('Student photo replacement disclosed the stored mobile');
        }
      },
    },
  },
];
