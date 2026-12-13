import type { OmitNever } from 'vona';
import type { ServiceOnion } from 'vona-module-a-onion';

import type { IAiModelDefinition } from './config.ts';

export interface IAiSceneRecord {}
export interface IAiLimits {
  maxInputCharacters: number;
  maxOutputTokens: number;
  maxSteps?: number;
  stepTimeoutMs: number;
  confirmationWindowMs?: number;
}
export interface IAiSceneOptions extends Omit<IAiModelDefinition, 'provider' | 'modelId'> {
  aiModel?: string;
  instructions?: string;
  limits?: Partial<IAiLimits>;
}
export type TypeAiSceneModelSource = 'scene' | 'invocation';
export interface IDecoratorAiSceneOptions extends IAiSceneOptions {
  /** Defaults to 'scene'. Use 'invocation' to reuse a model already bound by the caller. */
  modelSource?: TypeAiSceneModelSource;
}
export type TypeAiSceneOverrides = Omit<IAiSceneOptions, 'enabled' | 'limits'>;

declare module 'vona-module-a-onion' {
  export interface BeanOnion {
    aiScene: ServiceOnion<IAiSceneRecord>;
  }
}
declare module 'vona' {
  export interface ConfigOnions {
    aiScene: OmitNever<IAiSceneRecord>;
  }
  export interface IBeanSceneRecord {
    aiScene: never;
  }
}
