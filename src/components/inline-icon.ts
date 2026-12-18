/** An icon typed inside a text: it takes the size and colour of the words around it */
export const INLINE_ICON_CLASS = 'inline-block size-[1.15em] align-[-0.2em]';

/** What a stored icon name may look like. Lucide names are letters and digits, so nothing else is let through */
export const INLINE_ICON_NAME = /^[A-Za-z0-9]{1,60}$/;

/**
 * In a text that is not HTML, such as a badge or a button, an icon is written as a mark inside the words: `Open [[icon:Clock]] daily`.
 * A text without marks is shown as it is, so everything saved before icons existed stays the same.
 */
export const ICON_MARK_SPLIT = /(\[\[icon:[A-Za-z0-9]{1,60}\]\])/;
const ICON_MARK_ONE = /^\[\[icon:([A-Za-z0-9]{1,60})\]\]$/;

export const iconMark = (name: string) => `[[icon:${name}]]`;

/** The name inside a mark, or `null` when the piece is not one */
export const iconOfMark = (piece: string) => ICON_MARK_ONE.exec(piece)?.[1] ?? null;

/** The words of a text without its icons, for places that cannot show them, such as a contents list */
export const withoutIcons = (text: string) => text.split(ICON_MARK_SPLIT).filter((piece) => !iconOfMark(piece)).join('').replace(/\s{2,}/g, ' ').trim();
