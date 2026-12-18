// The one place pages get their list of questions from. It's getCollection
// with drafts filtered out of the real site (see drafts.ts). Every page uses
// this instead of calling getCollection itself, so a draft can't slip into
// the home page, a category, the sitemap or the random button.
import { getCollection } from 'astro:content';
import { isVisible } from './drafts';

export function getQuestions() {
  // import.meta.env.DEV is true in `npm run dev` and false in `npm run build`.
  return getCollection('questions', ({ data }) => isVisible(data, import.meta.env.DEV));
}
