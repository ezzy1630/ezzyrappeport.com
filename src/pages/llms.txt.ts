/** /llms.txt: a plain-text summary of the site for AI agents and search tools (llmstxt.org format). */
import type { APIRoute } from 'astro';
import { siteMarkdown } from '../lib/agent-text';

export const GET: APIRoute = async () =>
  new Response(await siteMarkdown(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
