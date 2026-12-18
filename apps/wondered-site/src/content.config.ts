import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORIES } from './lib/categories';
import { answerAtSeconds, isValidYouTubeId } from './lib/youtube';
import { quizProblem } from './lib/quiz';

// One collection = one folder of similar content.
// The schema is a checklist every question file must pass; if a field is
// missing or wrong (e.g. no title), `npm run build` stops with a clear error.
const questions = defineCollection({
  // Every .mdx file in this folder becomes an entry. Its file name becomes its id
  // (why-is-the-sky-blue.mdx -> "why-is-the-sky-blue"), which we use as the URL.
  loader: glob({ pattern: '**/*.mdx', base: './src/content/questions' }),
  schema: z.object({
    title: z.string().min(1),
    category: z.enum(CATEGORIES),
    short_answer: z.string().min(1),
    // Empty "" means no video yet. Otherwise it must look like a real 11 character ID,
    // so pasting a whole URL by mistake stops the build with a clear message.
    youtube_id: z
      .string()
      .refine((id) => id === '' || isValidYouTubeId(id), 'youtube_id must be empty or an 11 character YouTube ID (the part after v= in the URL)')
      .optional(),
    // Optional: where the video gets to the answer, for a "jump to the answer" link.
    // Write it as seconds (65) or as YouTube shows it ("1:05", "1:02:30"); either way the
    // page receives plain seconds. transform = "check it, then turn it into something else".
    answer_at: z
      .union([z.number(), z.string()])
      .transform((value, ctx) => {
        const seconds = answerAtSeconds(value);
        if (seconds === null) {
          ctx.addIssue({ code: 'custom', message: `answer_at "${value}" is not a time: use seconds (65) or "m:ss" / "h:mm:ss" like "1:05" (seconds 00-59)` });
          return z.NEVER; // tells zod "this value failed", so the build stops with the message above
        }
        return seconds;
      })
      .optional(),
    // Optional one-question quiz at the end (see src/lib/quiz.ts).
    quiz: z
      .object({ question: z.string().min(1), choices: z.array(z.string().min(1)), answer: z.number(), why: z.string().min(1) })
      .superRefine((quiz, ctx) => {
        const problem = quizProblem(quiz);
        if (problem) ctx.addIssue({ code: 'custom', message: problem });
      })
      .optional(),
    sources: z.array(z.url()).min(1), // every answer must cite at least one real link
    // Optional: draft: true keeps the page out of the real site until it's checked
    // (it still shows in `npm run dev`, with a Draft label). See src/lib/drafts.ts.
    draft: z.boolean().optional(),
    date: z.coerce.date(), // turns "2026-11-05" into a real Date object
  }),
});

export const collections = { questions };
