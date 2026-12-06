import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import { siteConfig } from './src/data/site.ts';

// https://astro.build/config
export default defineConfig({
    site: siteConfig.siteUrl,
    integrations: [icon()],
    // Enable server-side rendering if needed
    // output: 'server',
});
