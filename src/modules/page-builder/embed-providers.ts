/**
 * The only places an Embed element may load from. Nothing here needs React or the `@` alias, so the server schema,
 * the page and `next.config.ts` (which builds the `frame-src` of the site from it) all read the same list.
 *
 * A pasted link is never used as it is: it is matched against a provider, and the address of the frame is built
 * again from the parts that were matched. Adding a provider means adding an entry and a test for it.
 */

export type TEmbedProviderId = 'google-maps' | 'spotify' | 'google-calendar' | 'calendly' | 'google-forms';

export type TEmbed = {
	provider: TEmbedProviderId;
	label: string;
	/** The address of the frame, built here */
	src: string;
	/** The height such a frame needs when no ratio is chosen */
	height: number;
	/** What the frame may do: never navigate the page, and only what the provider cannot work without */
	sandbox: string;
	allow: string;
};

type TProvider = {
	label: string;
	/** Where its frames load from, for `frame-src` */
	origin: string;
	height: number;
	sandbox: string;
	allow: string;
	/** The frame address for a parsed link, or `null` when the link is not one of this provider's */
	build(url: URL): string | null;
};

const SANDBOX = 'allow-scripts allow-same-origin allow-popups';
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const SLUG = /^[A-Za-z0-9._-]{1,100}$/;

export const EMBED_PROVIDERS: Record<TEmbedProviderId, TProvider> = {
	'google-maps': {
		label: 'Google Maps',
		origin: 'https://www.google.com',
		height: 450,
		sandbox: SANDBOX,
		allow: '',
		build: (url) => {
			if (url.hostname !== 'www.google.com' && url.hostname !== 'maps.google.com') return null;
			// The address Google gives under Share > Embed a map
			if (url.hostname === 'www.google.com' && url.pathname === '/maps/embed') {
				const pb = url.searchParams.get('pb');
				return pb && pb.length <= 2000 ? `https://www.google.com/maps/embed?pb=${encodeURIComponent(pb)}` : null;
			}
			// A place or an address typed into the map
			const query = url.searchParams.get('q');
			const plain = (url.hostname === 'maps.google.com' && url.pathname === '/maps') || (url.hostname === 'www.google.com' && url.pathname === '/maps');
			return plain && query && query.length <= 300 ? `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` : null;
		},
	},
	spotify: {
		label: 'Spotify',
		origin: 'https://open.spotify.com',
		height: 352,
		sandbox: SANDBOX,
		allow: 'encrypted-media',
		build: (url) => {
			const match = url.hostname === 'open.spotify.com' ? url.pathname.match(/^\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)\/?$/) : null;

			return match && SPOTIFY_ID.test(match[2]) ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : null;
		},
	},
	'google-calendar': {
		label: 'Google Calendar',
		origin: 'https://calendar.google.com',
		height: 600,
		sandbox: SANDBOX,
		allow: '',
		build: (url) => {
			const source = url.searchParams.get('src');

			return url.hostname === 'calendar.google.com' && url.pathname === '/calendar/embed' && source && source.length <= 500 ? `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(source)}` : null;
		},
	},
	calendly: {
		label: 'Calendly',
		origin: 'https://calendly.com',
		height: 700,
		sandbox: `${SANDBOX} allow-forms`,
		allow: '',
		build: (url) => {
			const parts = url.pathname.split('/').filter(Boolean);

			return url.hostname === 'calendly.com' && parts.length >= 1 && parts.length <= 2 && parts.every((part) => SLUG.test(part)) ? `https://calendly.com/${parts.join('/')}` : null;
		},
	},
	'google-forms': {
		label: 'Google Forms',
		origin: 'https://docs.google.com',
		height: 800,
		sandbox: `${SANDBOX} allow-forms`,
		allow: '',
		build: (url) => {
			const match = url.hostname === 'docs.google.com' ? url.pathname.match(/^\/forms\/d\/e\/([A-Za-z0-9_-]{10,100})\/viewform$/) : null;

			return match ? `https://docs.google.com/forms/d/e/${match[1]}/viewform?embedded=true` : null;
		},
	},
};

/** Space, controls and anything that is not plain ASCII: no address that an editor typed on purpose has these */
const PLAIN_ADDRESS = /^[\x21-\x7e]+$/;
const MAX_ADDRESS = 2500;

/** What a pasted link leads to, or `null` when it is not an address of a provider on the list */
export function embedOf(link: string): TEmbed | null {
	const address = link.trim();
	if (!address || address.length > MAX_ADDRESS || !PLAIN_ADDRESS.test(address)) return null;

	let url: URL;
	try {
		url = new URL(address);
	} catch {
		return null;
	}
	// A login in the address is how `https://google.com@evil.example` pretends to be another host
	if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

	for (const [provider, definition] of Object.entries(EMBED_PROVIDERS) as [TEmbedProviderId, TProvider][]) {
		const src = definition.build(url);
		if (src) return { provider, label: definition.label, src, height: definition.height, sandbox: definition.sandbox, allow: definition.allow };
	}

	return null;
}

/** The origins a page may frame, for the `frame-src` of the site. YouTube and Vimeo are the Video element's */
export const EMBED_FRAME_ORIGINS: readonly string[] = [
	...new Set(Object.values(EMBED_PROVIDERS).map((provider) => provider.origin)),
	'https://www.youtube-nocookie.com',
	'https://player.vimeo.com',
];

/** Frames the site itself relies on: the Google sign-in button, the Tag Manager fallback and the map of the footer (Google, above) */
const OTHER_FRAME_ORIGINS = ['https://accounts.google.com', 'https://www.googletagmanager.com'];

/**
 * The `Content-Security-Policy` of every page: only what may be framed. It is a second lock behind the schema, so a link that
 * somehow got into a page still cannot load a frame from anywhere else. Nothing else is restricted by it
 */
export const FRAME_POLICY = `frame-src 'self' ${[...EMBED_FRAME_ORIGINS, ...OTHER_FRAME_ORIGINS].join(' ')}`;
