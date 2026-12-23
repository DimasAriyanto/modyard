/** The editor and renderer side of every element that has its own folder */
import type { TElementType } from '../contracts';
import { accordionUi } from './accordion/ui';
import { alertUi } from './alert/ui';
import { badgeUi } from './badge/ui';
import { buttonUi } from './button/ui';
import { cardGridUi } from './card-grid/ui';
import { counterUi } from './counter/ui';
import { embedUi } from './embed/ui';
import { formUi } from './form/ui';
import { headingUi } from './heading/ui';
import { iconUi } from './icon/ui';
import { imageCollageUi } from './image-collage/ui';
import { imageUi } from './image/ui';
import { infoGridUi } from './info-grid/ui';
import { listUi } from './list/ui';
import { logoStripUi } from './logo-strip/ui';
import { paragraphUi } from './paragraph/ui';
import { pipelineUi } from './pipeline/ui';
import { pricingTableUi } from './pricing-table/ui';
import { preformattedUi } from './preformatted/ui';
import { progressUi } from './progress/ui';
import { quoteUi } from './quote/ui';
import { richTextUi } from './rich-text/ui';
import { socialUi } from './social/ui';
import { tableOfContentsUi } from './table-of-contents/ui';
import { tabsUi } from './tabs/ui';
import { tableUi } from './table/ui';
import { testimonialsUi } from './testimonials/ui';
import { textUi } from './text/ui';
import { videoUi } from './video/ui';
import type { TFolderType } from './content';
import type { TElementUi } from './ui-types';

const ELEMENT_UI = {
	text: textUi,
	heading: headingUi,
	paragraph: paragraphUi,
	'rich-text': richTextUi,
	image: imageUi,
	table: tableUi,
	'card-grid': cardGridUi,
	'pricing-table': pricingTableUi,
	form: formUi,
	badge: badgeUi,
	counter: counterUi,
	alert: alertUi,
	progress: progressUi,
	button: buttonUi,
	quote: quoteUi,
	list: listUi,
	video: videoUi,
	embed: embedUi,
	accordion: accordionUi,
	tabs: tabsUi,
	icon: iconUi,
	social: socialUi,
	preformatted: preformattedUi,
	'info-grid': infoGridUi,
	pipeline: pipelineUi,
	testimonials: testimonialsUi,
	'image-collage': imageCollageUi,
	'logo-strip': logoStripUi,
	'table-of-contents': tableOfContentsUi,
} satisfies { [T in TFolderType]: TElementUi<T> };

/** The definition of an element that has its own folder; `undefined` for the group, which is drawn by the page renderer */
export const uiOf = (type: TElementType) => (ELEMENT_UI as Partial<Record<TElementType, TElementUi>>)[type];
