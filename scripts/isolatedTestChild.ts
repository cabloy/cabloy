import { spawn } from 'node:child_process';

import { usesStrictGeneration } from './strictGenerationDiagnostics.ts';

export class IsolatedChildFailure extends Error {
  constructor(code: number) {
    super(`Isolated test child exited: ${code}`);
    this.name = 'IsolatedChildFailure';
  }
}

export interface IsolatedChildExit {
  code: number | null;
  signal: NodeJS.Signals | null;
}

export interface IsolatedChild {
  readonly exited: boolean;
  wait(): Promise<IsolatedChildExit>;
  stop(signal?: 'SIGINT' | 'SIGTERM'): Promise<void>;
}

export async function withTimeout<T>(result: Promise<T>, timeoutMs: number, message: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      result,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function startOwnedProcess(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): IsolatedChild {
  const windows = process.platform === 'win32';
  const child = spawn(command, args, {
    cwd,
    env,
    shell: false,
    detached: !windows,
    stdio: usesStrictGeneration(env) ? 'ignore' : 'inherit',
  });
  let closed = false;
  let exited = false;
  let childError: Error | undefined;
  const hasExited = () => exited || child.exitCode !== null || child.signalCode !== null;
  child.on('error', error => {
    childError ??= error;
    if (child.pid === undefined) exited = true;
  });
  child.once('exit', () => {
    exited = true;
  });
  const completion = new Promise<IsolatedChildExit>((resolve, reject) => {
    child.once('close', (code, signal) => {
      closed = exited = true;
      if (childError) reject(childError);
      else resolve({ code, signal });
    });
  });
  void completion.catch(() => {});

  const stopWith = (signal: NodeJS.Signals) => {
    if (hasExited() || child.pid === undefined) return;
    if (windows) {
      child.kill(signal);
    } else {
      // Only signal the group we started, and only while the direct leader is live.
      try {
        process.kill(-child.pid, signal);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
      }
    }
  };
  let stopping: Promise<void> | undefined;
  const stop = async (signal: 'SIGINT' | 'SIGTERM' = 'SIGTERM') => {
    const finished = completion.then(
      () => {},
      () => {},
    );
    try {
      stopWith(signal);
      try {
        await withTimeout(finished, 3_000, 'Isolated child did not stop in time');
      } catch {
        stopWith('SIGKILL');
        await withTimeout(finished, 3_000, 'Isolated child did not close after force-stop');
      }
    } finally {
      if (!closed) child.unref();
    }
  };
  return {
    get exited() {
      return hasExited();
    },
    wait: () => completion,
    stop: signal => (stopping ??= stop(signal)),
  };
}
