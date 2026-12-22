/** The editor and renderer side of every element that has its own folder */
import type { TElementType } from '../contracts';
import { textUi } from './text/ui';
import { headingUi } from './heading/ui';
import { paragraphUi } from './paragraph/ui';
import { richTextUi } from './rich-text/ui';
import { imageUi } from './image/ui';
import { tableUi } from './table/ui';
import { cardGridUi } from './card-grid/ui';
import { formUi } from './form/ui';
import { alertUi } from './alert/ui';
import { badgeUi } from './badge/ui';
import { counterUi } from './counter/ui';
import { progressUi } from './progress/ui';
import { buttonUi } from './button/ui';
import { quoteUi } from './quote/ui';
import { listUi } from './list/ui';
import { videoUi } from './video/ui';
import { accordionUi } from './accordion/ui';
import { iconUi } from './icon/ui';
import { socialUi } from './social/ui';
import { preformattedUi } from './preformatted/ui';
import { infoGridUi } from './info-grid/ui';
import { pipelineUi } from './pipeline/ui';
import { testimonialsUi } from './testimonials/ui';
import { imageCollageUi } from './image-collage/ui';
import { tableOfContentsUi } from './table-of-contents/ui';
import type { TMovedType } from './content';
import type { TElementUi } from './ui-types';

const ELEMENT_UI = {
	text: textUi,
	heading: headingUi,
	paragraph: paragraphUi,
	'rich-text': richTextUi,
	image: imageUi,
	table: tableUi,
	'card-grid': cardGridUi,
	form: formUi,
	badge: badgeUi,
	counter: counterUi,
	alert: alertUi,
	progress: progressUi,
	button: buttonUi,
	quote: quoteUi,
	list: listUi,
	video: videoUi,
	accordion: accordionUi,
	icon: iconUi,
	social: socialUi,
	preformatted: preformattedUi,
	'info-grid': infoGridUi,
	pipeline: pipelineUi,
	testimonials: testimonialsUi,
	'image-collage': imageCollageUi,
	'table-of-contents': tableOfContentsUi,
} satisfies { [T in TMovedType]: TElementUi<T> };

/** The definition of an element that has its own folder; `undefined` for the ones that do not yet */
export const uiOf = (type: TElementType) => (ELEMENT_UI as Partial<Record<TElementType, TElementUi>>)[type];
