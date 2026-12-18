/** A small set of emojis for the "/" menu: the common ones, each with the words people look for it by */
export type TEmoji = { char: string; words: string };
export type TEmojiGroup = { name: string; items: TEmoji[] };

const e = (char: string, words: string): TEmoji => ({ char, words });

export const EMOJI_GROUPS: TEmojiGroup[] = [
	{
		name: 'Faces',
		items: [
			e('😀', 'grin smile happy'), e('😃', 'smile happy open'), e('😄', 'laugh happy smile'), e('😁', 'beaming grin'), e('😆', 'laughing squint'),
			e('😅', 'sweat smile relief'), e('😂', 'joy tears laugh'), e('🙂', 'slight smile'), e('😉', 'wink'), e('😊', 'blush smile warm'),
			e('😍', 'love heart eyes'), e('🥰', 'love hearts adore'), e('😘', 'kiss blow'), e('😎', 'cool sunglasses'), e('🤩', 'star struck wow'),
			e('🤔', 'thinking hmm'), e('😐', 'neutral'), e('😴', 'sleep tired zzz'), e('😢', 'cry sad tear'), e('😭', 'sob crying'),
			e('😡', 'angry mad'), e('😱', 'scream shock fear'), e('🥳', 'party celebrate'), e('🤗', 'hug'), e('🙄', 'eye roll'),
			e('😇', 'angel innocent halo'), e('🤓', 'nerd glasses'), e('😋', 'yum tasty delicious'),
		],
	},
	{
		name: 'Hands and people',
		items: [
			e('👍', 'thumbs up like yes ok'), e('👎', 'thumbs down dislike no'), e('👏', 'clap applause bravo'), e('🙌', 'raised hands praise hooray'), e('🤝', 'handshake deal agreement'),
			e('🙏', 'pray thanks please'), e('💪', 'strong muscle power'), e('👋', 'wave hello bye'), e('✌️', 'peace victory'), e('👌', 'ok perfect'),
			e('🤞', 'fingers crossed luck'), e('👉', 'point right'), e('☝️', 'point up'), e('👀', 'eyes look see'), e('🧠', 'brain smart'),
			e('👨‍🍳', 'cook chef man'), e('👩‍🍳', 'cook chef woman'), e('👨‍💻', 'developer computer man'), e('👩‍💻', 'developer computer woman'), e('🧑‍🤝‍🧑', 'people together friends'),
		],
	},
	{
		name: 'Hearts and symbols',
		items: [
			e('❤️', 'red heart love'), e('🧡', 'orange heart'), e('💛', 'yellow heart'), e('💚', 'green heart'), e('💙', 'blue heart'),
			e('💜', 'purple heart'), e('🖤', 'black heart'), e('🤍', 'white heart'), e('💔', 'broken heart'), e('💯', 'hundred perfect score'),
			e('✅', 'check done yes tick'), e('❌', 'cross no wrong'), e('⚠️', 'warning caution'), e('❗', 'exclamation important'), e('❓', 'question'),
			e('⭐', 'star favourite'), e('🌟', 'glowing star shine'), e('✨', 'sparkles new magic'), e('🔥', 'fire hot trending'), e('⚡', 'lightning fast energy'),
			e('💡', 'idea light bulb'), e('🔔', 'bell notification'), e('📌', 'pin'), e('🔒', 'lock secure private'), e('♻️', 'recycle green'),
			e('➡️', 'arrow right'), e('⬆️', 'arrow up'), e('✔️', 'check mark'), e('➕', 'plus add'), e('🆕', 'new'),
		],
	},
	{
		name: 'Food and drink',
		items: [
			e('🍎', 'apple fruit red'), e('🍋', 'lemon citrus'), e('🍊', 'orange tangerine'), e('🍇', 'grapes wine'), e('🍓', 'strawberry berry'),
			e('🥑', 'avocado'), e('🍅', 'tomato'), e('🌶️', 'chili pepper spicy hot'), e('🥕', 'carrot vegetable'), e('🌽', 'corn'),
			e('🍞', 'bread bakery loaf'), e('🥐', 'croissant bakery'), e('🧀', 'cheese'), e('🥩', 'meat steak'), e('🍖', 'meat bone ham'),
			e('🍕', 'pizza'), e('🍔', 'burger'), e('🍝', 'pasta spaghetti'), e('🍣', 'sushi'), e('🍰', 'cake slice dessert'),
			e('🍪', 'cookie biscuit'), e('🍫', 'chocolate'), e('☕', 'coffee tea hot drink'), e('🍷', 'wine glass red'), e('🍺', 'beer'),
			e('🥂', 'cheers champagne toast'), e('🫒', 'olive oil'), e('🍯', 'honey jar'),
		],
	},
	{
		name: 'Nature and weather',
		items: [
			e('🌱', 'seedling plant grow'), e('🌿', 'herb leaf green'), e('🌳', 'tree'), e('🌸', 'blossom flower spring'), e('🌹', 'rose flower'),
			e('🌻', 'sunflower'), e('🍀', 'clover luck'), e('🍂', 'autumn leaves fall'), e('🌞', 'sun smile'), e('☀️', 'sun sunny'),
			e('🌙', 'moon night'), e('⭐', 'star'), e('☁️', 'cloud'), e('🌧️', 'rain'), e('❄️', 'snow cold winter'),
			e('🌈', 'rainbow'), e('🌊', 'wave sea ocean'), e('🐶', 'dog puppy'), e('🐱', 'cat kitten'), e('🐝', 'bee honey'),
		],
	},
	{
		name: 'Places and things',
		items: [
			e('🏠', 'house home'), e('🏢', 'office building'), e('🏪', 'shop store'), e('🛒', 'cart shopping'), e('🛍️', 'shopping bags'),
			e('🚚', 'delivery truck'), e('📦', 'package parcel box'), e('✈️', 'airplane travel flight'), e('🚗', 'car'), e('🚲', 'bicycle bike'),
			e('📞', 'phone call'), e('📱', 'mobile phone'), e('💻', 'laptop computer'), e('✉️', 'mail envelope email'), e('📅', 'calendar date'),
			e('⏰', 'alarm clock time'), e('📍', 'location pin map place'), e('🎁', 'gift present'), e('🎉', 'party popper celebrate'), e('🎂', 'birthday cake'),
			e('🏆', 'trophy winner award'), e('🎯', 'target goal bullseye'), e('📈', 'chart growth up'), e('💰', 'money bag'), e('💳', 'credit card pay'),
			e('🔑', 'key'), e('🔧', 'wrench tool repair'), e('🛠️', 'tools build'), e('📷', 'camera photo'), e('🎵', 'music note'),
		],
	},
];

const ALL = EMOJI_GROUPS.flatMap((group) => group.items);

/** The emojis whose words contain every word typed, without repeats */
export function findEmojis(query: string): TEmoji[] {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const seen = new Set<string>();

	return ALL.filter((item) => {
		if (seen.has(item.char) || !words.every((word) => item.words.includes(word))) return false;
		seen.add(item.char);
		return true;
	});
}
