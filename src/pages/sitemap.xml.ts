import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { publishedPosts } from '../lib/published.mjs';

export const GET: APIRoute = async ({ site }) => {
    const posts = publishedPosts(await getCollection('blog'));
    const paths = ['/', '/biography/', '/blog/', ...posts.map(({ data }) => `/blog/${data.id}/`)];
    const urls = paths
        .map((path) => `<url><loc>${new URL(path, site).href}</loc></url>`)
        .join('\n');
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`,
        { headers: { 'Content-Type': 'application/xml' } }
    );
};
