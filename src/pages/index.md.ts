/** The home page as Markdown, served for `Accept: text/markdown` (see vercel.json). */
import type { APIRoute } from 'astro';
import { markdownHeaders, siteMarkdown } from '../lib/agent-text';

export const GET: APIRoute = async () => new Response(await siteMarkdown(), { headers: markdownHeaders });
