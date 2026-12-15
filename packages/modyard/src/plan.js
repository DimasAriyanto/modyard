/**
 * What `add` has to do, from plain data so it can be tested without files.
 *
 * - `requested`: module names the user asked for
 * - `installed`: names in the project's src/modules
 * - `stored`: names already in the project's module-store
 * - `available`: Map of name -> { dependsOn } for every module the source has
 *
 * Returns the modules to copy from the source (dependencies first), the ones already installed, and the unknown ones.
 */
export function planAdd({ requested, installed, stored, available }) {
	const toCopy = [];
	const alreadyInstalled = [];
	const unknown = [];
	const seen = new Set();

	const visit = (name, asked) => {
		// A module may be reached as a dependency before it is asked for by name
		if (asked && installed.has(name) && !alreadyInstalled.includes(name)) alreadyInstalled.push(name);
		if (seen.has(name)) return;
		seen.add(name);
		if (installed.has(name)) return;

		const entry = available.get(name);
		if (!entry && !stored.has(name)) {
			unknown.push(name);
			return;
		}

		for (const dependency of entry?.dependsOn ?? []) visit(dependency, false);
		if (entry && !stored.has(name)) toCopy.push(name);
	};

	for (const name of requested) visit(name, true);

	return { toCopy, alreadyInstalled, unknown };
}
