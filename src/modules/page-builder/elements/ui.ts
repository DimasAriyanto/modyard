/** The editor and renderer side of every element that has its own folder */
import type { TElementType } from '../contracts';
import { alertUi } from './alert/ui';
import { badgeUi } from './badge/ui';
import { counterUi } from './counter/ui';
import { progressUi } from './progress/ui';
import type { TMovedType } from './content';
import type { TElementUi } from './ui-types';

const ELEMENT_UI = {
	badge: badgeUi,
	counter: counterUi,
	alert: alertUi,
	progress: progressUi,
} satisfies { [T in TMovedType]: TElementUi<T> };

/** The definition of an element that has its own folder; `undefined` for the ones that do not yet */
export const uiOf = (type: TElementType) => (ELEMENT_UI as Partial<Record<TElementType, TElementUi>>)[type];
