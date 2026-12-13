import { appMetadata, createBeanDecorator } from 'vona';

import type { IDecoratorAiSceneOptions, TypeAiSceneModelSource } from '../types/aiScene.ts';

const symbolAiSceneModelSource = Symbol('aiSceneModelSource');

export function AiScene(options?: IDecoratorAiSceneOptions): ClassDecorator {
  const { modelSource, ...sceneOptions } = options ?? {};
  return createBeanDecorator('aiScene', sceneOptions, undefined, target => {
    if (modelSource !== undefined)
      appMetadata.defineMetadata(symbolAiSceneModelSource, modelSource, target);
  });
}

export function getAiSceneModelSource(target: object): TypeAiSceneModelSource {
  return (
    appMetadata.getOwnMetadata<TypeAiSceneModelSource>(symbolAiSceneModelSource, target) ?? 'scene'
  );
}
