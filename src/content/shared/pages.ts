import type { ImageAsset } from '../../types/institutional';

export type StaticPage = {
	title: string;
	description?: string;
	paragraphs?: readonly string[];
	image?: ImageAsset;
};

export type StaticPages = Readonly<Record<string, StaticPage>>;
