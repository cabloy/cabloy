import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';

/** A synchronous path/ownership predicate for an HTTP upgrade request. */
export type TypeWebUpgradeMatcher = (req: IncomingMessage) => boolean;

/** The handler that owns a matched HTTP upgrade request. */
export type TypeWebUpgradeHandler = (req: IncomingMessage, socket: Socket, head: Buffer) => void;
