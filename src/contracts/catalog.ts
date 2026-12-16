/** What a module offers to be listed on the public website */
export type TCatalogItem = {
	id: string;
	name: string;
	description: string | null;
	price: number;
	unit: string | null;
	image_url: string | null;
};

export type TCatalogSourceOptions = { key: string; label: string; items: { id: string; label: string }[] };
