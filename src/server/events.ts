import type { db } from './databases/client';

export type TTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type THandler<TPayload> = (tx: TTransaction, payload: TPayload) => unknown;

/**
 * Something that happens in one module and that other modules may react to.
 *
 * Handlers run one after another inside the emitter's transaction. They must do their database work
 * through `tx`, and a handler that throws undoes the whole change. Since the transaction can still
 * roll back, a handler must not do what cannot be undone, such as sending an email.
 */
export function defineEvent<TPayload>() {
	const handlers = new Map<string, THandler<TPayload>>();

	return {
		/**
		 * `subscriber` names who is listening; subscribing again under that name replaces the handler.
		 * Returns the way to stop listening.
		 */
		on(subscriber: string, handler: THandler<TPayload>) {
			handlers.set(subscriber, handler);

			return () => void handlers.delete(subscriber);
		},

		/** Whether anything listens, for a caller that needs an answer back and must say so when nobody can give it */
		hasHandlers() {
			return handlers.size > 0;
		},

		async emit(tx: TTransaction, payload: TPayload) {
			for (const handler of handlers.values()) await handler(tx, payload);
		},
	};
}
