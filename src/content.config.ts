import { defineCollection } from 'astro:content';
import { publicationLoader } from './lib/publications/loader';
import { publicationSchema } from './lib/publications/schema';

const articles = defineCollection({ loader: publicationLoader('articles'), schema: publicationSchema('articles') });
const events = defineCollection({ loader: publicationLoader('events'), schema: publicationSchema('events') });

export const collections = { articles, events };
