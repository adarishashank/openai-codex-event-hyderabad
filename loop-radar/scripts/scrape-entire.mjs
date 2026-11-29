#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';

// Small, reproducible product research scrape. Saves headings and public source
// metadata, not session transcripts or a copy of the whole website.
const urls = [
  'https://entire.com/',
  'https://docs.entire.com/guides/sessions/sessions-in-entire-com.md',
  'https://docs.entire.com/guides/dispatches/overview.md',
  'https://docs.entire.com/guides/brain/overview.md',
];
const sources = [];
for (const url of urls) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = await response.text();
  const headings = url.endsWith('.md') ? [...body.matchAll(/^#{1,3} (.+)$/gm)].map(m => m[1]) : [...body.matchAll(/<h[123]\b[^>]*>([\s\S]*?)<\/h[123]>/gi)].map(m => m[1].replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim());
  const featureTerms = ['Trails', 'Continuous Memory', 'Agentic Search', 'Session Timeline', 'token usage', 'Dispatches', 'attribution', 'tool calls'];
  sources.push({ url, fetchedAt: new Date().toISOString(), httpStatus: response.status, title: headings[0] || '', headingCount: headings.length, mentionedFeatures: featureTerms.filter(term => body.toLowerCase().includes(term.toLowerCase())) });
}
await writeFile(new URL('../research/entire-sources.json', import.meta.url), JSON.stringify({ sources }, null, 2) + '\n');
console.log(`Scraped headings from ${sources.length} public Entire product/documentation pages.`);
