import type { Next, VonaApplication } from 'vona';
import type { IOnionSlice } from 'vona-module-a-onion';

import { BeanBase, compose } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { IEventRecord, TypeEventOff } from '../types/event.ts';
import type { IEventExecute, IEventListenerRecord } from '../types/eventListener.ts';

@Service()
export class ServiceEventListener extends BeanBase {
  private _eventName: keyof IEventRecord;
  private _eventHandlers: Function[] = [];
  private _composer: Function | undefined;

  protected __init__(eventName: keyof IEventRecord) {
    this._eventName = eventName;
  }

  protected async __dispose__() {
    this._composer = undefined;
  }

  private _listenerItems?: IOnionSlice<IEventListenerRecord>[];

  get composer() {
    if (!this._composer) {
      const listeners = this.bean.onion.eventListener.getOnionsEnabled(this._eventName);
      const eventHandlers = listeners.map(item => _wrapOnion(this.app, item));
      this._composer = compose([...eventHandlers, ...this._eventHandlers]);
      this._listenerItems = listeners;
    }
    return this._composer;
  }

  getListenersWithoutRuntimeHandlers(): readonly IOnionSlice<IEventListenerRecord>[] | undefined {
    if (this._eventHandlers.length) return;
    if (this._composer) return this._listenerItems;
    // Do not run custom selectors or prime a request-dependent composer during preflight.
    const onion = this.bean.onion.eventListener;
    if (
      !onion.hasOnlyLiteralSelectors() ||
      onion.onionsGlobal.some(({ beanOptions }) => {
        const options = beanOptions.options as { enable?: boolean; meta?: unknown };
        return options.enable !== false && options.meta != null;
      })
    ) {
      return;
    }
    return onion.getOnionsEnabled(this._eventName);
  }

  on(fn: Function): TypeEventOff {
    const eventHandlers = this._eventHandlers;
    eventHandlers.push(fn);
    this._composer = undefined;
    return () => {
      const index = eventHandlers.findIndex(item => item === fn);
      if (index > -1) {
        eventHandlers.splice(index, 1);
        this._composer = undefined;
      }
    };
  }
}

function _wrapOnion<T extends keyof IEventListenerRecord>(
  app: VonaApplication,
  item: IOnionSlice<IEventListenerRecord, T>,
) {
  const fn = (data: unknown, next: Next) => {
    // execute
    const beanFullName = item.beanOptions.beanFullName;
    const beanInstance = app.bean._getBean<IEventExecute>(beanFullName as any);
    if (!beanInstance) {
      throw new Error(`event listener bean not found: ${beanFullName}`);
    }
    return beanInstance.execute(data, next);
  };
  fn._name = item.name;
  return fn;
}
