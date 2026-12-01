import type {
  FinishReason,
  Instructions,
  LanguageModel,
  LanguageModelUsage,
  ModelMessage,
  OutputInterface,
  PrepareStepFunction,
  PrepareStepResult,
  StopCondition,
  ToolSet,
} from 'ai';

import {
  APICallError,
  generateText,
  InvalidResponseDataError,
  isStepCount,
  JSONParseError,
  NoOutputGeneratedError,
  streamText,
  TypeValidationError,
} from 'ai';
import { deepExtend, runWithZodQueryCoercion } from 'vona';

import type { IAiLimits } from '../types/aiScene.ts';
import type {
  IAiRequestDefaults,
  TypeAiGeneration,
  TypeAiProviderOptions,
} from '../types/config.ts';

export interface IAiIdentity {
  readonly aiScene: string;
  readonly aiProvider: string;
  readonly aiModel: string;
  readonly modelId: string;
}
type TypeAiDefaults = TypeAiGeneration &
  IAiRequestDefaults & {
    instructions?: string;
    providerOptions?: TypeAiProviderOptions;
  };
export type TypeAiGenerateOptions<
  T extends ToolSet,
  R extends Record<string, unknown>,
  O extends OutputInterface,
> = Omit<Parameters<typeof generateText<T, R, O>>[0], 'model'>;
export type TypeAiStreamOptions<
  T extends ToolSet,
  R extends Record<string, unknown>,
  O extends OutputInterface,
> = Omit<Parameters<typeof streamText<T, R, O>>[0], 'model'>;

type TypeAiAgentStep = Pick<
  NonNullable<PrepareStepResult<ToolSet>>,
  'activeTools' | 'instructions' | 'maxOutputTokens'
>;
type TypeAiAgentStepInput = Pick<
  Parameters<PrepareStepFunction<ToolSet>>[0],
  'stepNumber' | 'steps' | 'messages' | 'instructions' | 'initialInstructions'
>;
export type TypeAiAgentTextEvent =
  | { type: 'text-start' | 'text-end'; id: string }
  | { type: 'text-delta'; id: string; text: string };

export type TypeAiAgentBoundaryEvent =
  | { type: 'before-model' | 'step'; stepNumber: number }
  | { type: 'tool'; providerExecuted: boolean };

export type TypeAiAgentOptions = (
  | { prompt: string | ModelMessage[]; messages?: never }
  | { messages: ModelMessage[]; prompt?: never }
) &
  Pick<
    TypeAiStreamOptions<ToolSet, Record<string, unknown>, OutputInterface<string, string, never>>,
    | 'instructions'
    | 'tools'
    | 'toolChoice'
    | 'abortSignal'
    | 'timeout'
    | 'maxRetries'
    | 'maxOutputTokens'
    | 'headers'
    | 'providerOptions'
  > & {
    maxSteps: number;
    stopWhen?: StopCondition<ToolSet>;
    prepareStep?: (
      options: TypeAiAgentStepInput,
    ) => TypeAiAgentStep | undefined | PromiseLike<TypeAiAgentStep | undefined>;
    onText?: (event: TypeAiAgentTextEvent) => void;
    onBoundary?: (event: TypeAiAgentBoundaryEvent) => void;
  };

export interface IAiAgentSummary {
  finishReason: FinishReason;
  text: string;
  steps: number;
  toolCalls: number;
  invalidToolCalls: number;
  providerExecutedToolCalls: number;
  finalStepToolCalls: number;
}

export interface IAiAgentFailure {
  phase: 'sdk' | 'pump';
  family:
    | 'api_call'
    | 'schema_validation'
    | 'json_parse'
    | 'invalid_response'
    | 'no_output'
    | 'input_limit'
    | 'tool_error'
    | 'incomplete_stream'
    | 'unknown';
  httpStatus?: number;
}

export type TypeAiAgentResult =
  | { status: 'finished'; summary: IAiAgentSummary; usage: LanguageModelUsage }
  | { status: 'aborted'; timedOut?: boolean; usage?: LanguageModelUsage }
  | { status: 'failed'; failure: IAiAgentFailure; usage?: LanguageModelUsage };

export const maxAiTimerMs = 2_147_483_647;

function instructionCharacters(instructions: Instructions | undefined): number {
  return instructions === undefined ? 0 : JSON.stringify(instructions).length;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'TimeoutError';
}

function checkTimeout(ms: number) {
  if (!Number.isFinite(ms) || ms < 1 || ms > maxAiTimerMs) throw new Error('AI_TIMEOUT_INVALID');
}

function capOutputTokens(tokens: number, ceiling: number) {
  if (!Number.isSafeInteger(tokens) || tokens <= 0) throw new Error('AI_OUTPUT_LIMIT_INVALID');
  return Math.min(tokens, ceiling);
}

function agentFailure(phase: IAiAgentFailure['phase'], error: unknown): IAiAgentFailure {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode;
    const httpStatus =
      Number.isInteger(status) && status! >= 100 && status! <= 599 ? status : undefined;
    return { phase, family: 'api_call', httpStatus };
  }
  if (TypeValidationError.isInstance(error)) return { phase, family: 'schema_validation' };
  if (JSONParseError.isInstance(error)) return { phase, family: 'json_parse' };
  if (InvalidResponseDataError.isInstance(error)) return { phase, family: 'invalid_response' };
  if (NoOutputGeneratedError.isInstance(error)) return { phase, family: 'no_output' };
  if (error instanceof Error && error.message === 'AI_INPUT_LIMIT_EXCEEDED')
    return { phase, family: 'input_limit' };
  return { phase, family: 'unknown' };
}

/** A request-owned snapshot. No model/client or resolved credential is serialized. */
export class AiInvocation {
  readonly identity: Readonly<IAiIdentity>;
  readonly limits: Readonly<IAiLimits>;
  #model: LanguageModel;
  #defaults: TypeAiDefaults;

  constructor(
    model: LanguageModel,
    identity: IAiIdentity,
    defaults: TypeAiDefaults,
    limits: IAiLimits,
    readonly isScriptedTestModel = false,
    readonly providerFactory?: string,
  ) {
    this.#model = model;
    this.#defaults = defaults;
    this.identity = Object.freeze({ ...identity });
    this.limits = Object.freeze({ ...limits });
  }

  generateText<
    T extends ToolSet,
    R extends Record<string, unknown> = Record<string, unknown>,
    O extends OutputInterface = OutputInterface<string, string>,
  >(options: TypeAiGenerateOptions<T, R, O>) {
    return runWithZodQueryCoercion(false, () =>
      generateText<T, R, O>(this.options(options) as Parameters<typeof generateText<T, R, O>>[0]),
    );
  }

  streamText<
    T extends ToolSet,
    R extends Record<string, unknown> = Record<string, unknown>,
    O extends OutputInterface = OutputInterface<string, string, never>,
  >(options: TypeAiStreamOptions<T, R, O>) {
    return runWithZodQueryCoercion(false, () =>
      streamText<T, R, O>(this.options(options) as Parameters<typeof streamText<T, R, O>>[0]),
    );
  }

  inputMessageBudget(prepareInstructions?: (instructions?: Instructions) => Instructions): number {
    const instructions = this.#defaults.instructions;
    return (
      this.limits.maxInputCharacters -
      instructionCharacters(prepareInstructions ? prepareInstructions(instructions) : instructions)
    );
  }

  async streamAgent(options: TypeAiAgentOptions): Promise<TypeAiAgentResult> {
    const { maxSteps, stopWhen, prepareStep, onText, onBoundary, abortSignal } = options;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1) throw new Error('AI_STEP_LIMIT_INVALID');
    if (abortSignal?.aborted) return { status: 'aborted', timedOut: isTimeout(abortSignal.reason) };

    // Provider parsing is lazy; keep consuming and completing the stream in this scope.
    return await runWithZodQueryCoercion(false, async () => {
      let usage: LanguageModelUsage | undefined;
      let summary: IAiAgentSummary | undefined;
      let toolBoundaryReported = false;
      let stepNumber = -1;
      let finished = false;
      let aborted = false;
      let timedOut = false;
      let failure: IAiAgentFailure | undefined;
      const stepLimit = isStepCount(maxSteps);
      try {
        const result = this.streamText<ToolSet>({
          ...(options.messages === undefined
            ? { prompt: options.prompt }
            : { messages: options.messages }),
          instructions: options.instructions ?? this.#defaults.instructions,
          tools: options.tools,
          toolChoice: options.toolChoice,
          abortSignal,
          timeout: options.timeout,
          maxRetries: options.maxRetries ?? this.#defaults.maxRetries,
          maxOutputTokens: options.maxOutputTokens,
          headers: options.headers,
          providerOptions: options.providerOptions,
          stopWhen: state => stepLimit(state) || stopWhen?.(state) || false,
          prepareStep,
          onStepStart:
            onBoundary && (({ stepNumber }) => onBoundary({ type: 'before-model', stepNumber })),
          onAbort: ({ reason }) => {
            aborted = true;
            timedOut = isTimeout(reason);
          },
          onError: ({ error }) => {
            timedOut ||= isTimeout(error);
            failure ??= agentFailure('sdk', error);
          },
          onEnd: event => {
            const calls = event.toolCalls;
            summary = {
              finishReason: event.finishReason,
              text: event.finalStep.text,
              steps: event.steps.length,
              toolCalls: calls.length,
              invalidToolCalls: calls.filter(call => call.invalid).length,
              providerExecutedToolCalls: calls.filter(call => call.providerExecuted).length,
              finalStepToolCalls: event.finalStep.toolCalls.length,
            };
          },
        });
        for await (const part of result.stream) {
          switch (part.type) {
            case 'start-step':
              stepNumber++;
              onBoundary?.({ type: 'step', stepNumber });
              break;
            case 'tool-call':
            case 'tool-result':
            case 'tool-output-denied':
            case 'tool-input-start':
            case 'tool-input-end':
            case 'tool-input-delta':
            case 'tool-approval-request':
            case 'tool-approval-response':
              if (!toolBoundaryReported) {
                toolBoundaryReported = true;
                onBoundary?.({
                  type: 'tool',
                  providerExecuted: 'providerExecuted' in part && !!part.providerExecuted,
                });
              }
              break;
            case 'finish':
              finished = true;
              usage = part.totalUsage;
              break;
            case 'abort':
              aborted = true;
              break;
            case 'error':
              timedOut ||= isTimeout(part.error);
              failure ??= agentFailure('sdk', part.error);
              break;
            case 'tool-error':
              failure ??= { phase: 'sdk', family: 'tool_error' };
              break;
            case 'text-start':
            case 'text-end':
              onText?.({ type: part.type, id: part.id });
              break;
            case 'text-delta':
              onText?.({ type: part.type, id: part.id, text: part.text });
              break;
          }
        }
      } catch (error) {
        timedOut ||= isTimeout(error);
        failure ??= agentFailure('pump', error);
      }
      if (aborted || timedOut || abortSignal?.aborted) {
        return { status: 'aborted', timedOut: timedOut || isTimeout(abortSignal?.reason), usage };
      }
      if (failure || !finished || !summary || !usage) {
        return {
          status: 'failed',
          failure: failure ?? { phase: 'sdk', family: 'incomplete_stream' },
          usage,
        };
      }
      return { status: 'finished', summary, usage };
    });
  }

  private options<T extends object>(options: T) {
    const value = {
      ...this.#defaults,
      ...options,
      model: this.#model,
    } as unknown as Parameters<typeof generateText>[0];
    value.providerOptions = deepExtend({}, this.#defaults.providerOptions, value.providerOptions);
    value.headers = { ...this.#defaults.headers, ...value.headers };
    const { maxOutputTokens, maxInputCharacters, stepTimeoutMs } = this.limits;
    const outputCeiling = capOutputTokens(
      value.maxOutputTokens ?? maxOutputTokens,
      maxOutputTokens,
    );
    value.maxOutputTokens = outputCeiling;
    const timeout = typeof value.timeout === 'number' ? { totalMs: value.timeout } : value.timeout;
    checkTimeout(stepTimeoutMs);
    if (timeout) {
      for (const ms of [
        timeout.totalMs,
        timeout.stepMs,
        timeout.firstChunkMs,
        timeout.chunkMs,
        timeout.toolMs,
        ...Object.values(timeout.tools ?? {}),
      ]) {
        if (ms !== undefined) checkTimeout(ms);
      }
    }
    value.timeout = {
      ...timeout,
      stepMs: Math.min(timeout?.stepMs ?? stepTimeoutMs, stepTimeoutMs),
    };
    const prepareStep = value.prepareStep;
    value.prepareStep = async input => {
      const step = await prepareStep?.(input);
      const messages = step?.messages ?? input.messages;
      const instructions = step?.instructions ?? step?.system ?? input.instructions;
      if (
        JSON.stringify(messages).length + instructionCharacters(instructions) >
        maxInputCharacters
      ) {
        throw new Error('AI_INPUT_LIMIT_EXCEEDED');
      }
      if (step?.maxOutputTokens === undefined) return step;
      return { ...step, maxOutputTokens: capOutputTokens(step.maxOutputTokens, outputCeiling) };
    };
    return value;
  }
}
