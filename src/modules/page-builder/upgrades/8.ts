import type { TModuleUpgrade } from '@/types/module';
import { ensureSystemPages } from '../server/system-pages';

/**
 * Version 8: the website has pages of its own, such as the one shown when an address is not found, which anyone who may edit
 * pages can write like any other page. One is made for every language, as a draft, so the website looks as it did until
 * someone publishes theirs.
 * Safe to run again: a language that has its page is left alone.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await ensureSystemPages(tx);
};

export default upgrade;
