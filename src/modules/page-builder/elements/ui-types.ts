/** What the editor and the renderer need from an element that lives in its own folder */
import type { ComponentType, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { TBlockData, TElementType, TPageDocument, TPageElement } from '../contracts';
import type { TViewport } from '../ui/components/editor/canvas';
import type { TItemControls } from '../ui/components/render/item-controls';

/** On the editor canvas, the text of some elements is typed over in place */
/** `onText` gets the path of the text in the content of the element, such as `label`, `items.2` or `items.2.title` */
export type TInlineEdit = { active: boolean; onText: (path: string, text: string) => void; items?: TItemControls };

type TOf<T extends TElementType> = Extract<TPageElement, { type: T }>;

export type TBodyProps<T extends TElementType> = {
	element: TOf<T>;
	/** On the canvas: hidden things stay visible and nothing animates */
	editing?: boolean;
	/** Set when the text can be typed over where it stands */
	inline?: TInlineEdit;
	/** The whole page, for the elements that look at what else is on it */
	document: TPageDocument;
	/** What the server fetched for the element, such as the form it shows */
	data?: TBlockData[string];
};

export type TFieldsProps<T extends TElementType> = {
	element: TOf<T>;
	onChange: (element: TPageElement) => void;
	device?: TViewport;
};

export type TElementUi<T extends TElementType = TElementType> = {
	icon: LucideIcon;
	/** The colour setting applies to it */
	colored?: boolean;
	/** The text size setting applies to it */
	sized?: boolean;
	/** Its text can be typed over on the canvas */
	inline?: boolean;
	/** What it looks like, or `null` when there is nothing to show yet. It runs on the server too, so no hooks */
	body(props: TBodyProps<T>): ReactNode;
	/** The inputs for its content. A component, so it may use hooks */
	Fields: ComponentType<TFieldsProps<T>>;
};

/** Keeps the type of the element in the props of `body` and `Fields` */
export const defineUi = <T extends TElementType>(_type: T, ui: TElementUi<T>) => ui;
