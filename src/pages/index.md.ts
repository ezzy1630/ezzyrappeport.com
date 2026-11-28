/** The home page as Markdown, linked from the page as rel=alternate. */
import type { APIRoute } from 'astro';
import { markdownHeaders, siteMarkdown } from '../lib/agent-text';

export const GET: APIRoute = async () => new Response(await siteMarkdown(), { headers: markdownHeaders });
