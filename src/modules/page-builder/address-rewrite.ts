/**
 * Replaces addresses inside saved content, wherever they sit: a setting that is an address, or a picture, link or
 * background inside HTML text. Pure, so the data upgrade that moves saved pages to id-carrying addresses can be tested.
 */

/** An address inside HTML: a picture or link, or a background */
const HTML_ADDRESS = /((?:src|href)=")([^"]+)(")|(url\(["']?)([^)"']+)(["']?\))/g;

const rewriteString = (value: string, addressOf: (url: string) => string | undefined) => {
	if (value.includes('<')) {
		return value.replace(HTML_ADDRESS, (whole, open1?: string, url1?: string, close1?: string, open2?: string, url2?: string, close2?: string) => {
			const url = url1 ?? url2 ?? '';
			const replaced = addressOf(url);

			return replaced === undefined ? whole : `${open1 ?? open2}${replaced}${close1 ?? close2}`;
		});
	}

	return addressOf(value) ?? value;
};

/** A copy of the content with every address that `addressOf` knows replaced; anything else is left as it is */
export function rewriteAddresses<T>(content: T, addressOf: (url: string) => string | undefined): T {
	if (typeof content === 'string') return rewriteString(content, addressOf) as T;
	if (Array.isArray(content)) return content.map((item) => rewriteAddresses(item, addressOf)) as T;
	if (content && typeof content === 'object') return Object.fromEntries(Object.entries(content).map(([key, value]) => [key, rewriteAddresses(value, addressOf)])) as T;

	return content;
}
