import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const DEFAULT_PUBLIC_ORIGIN = 'https://weather-app-three-phi-74.vercel.app';

function buildDomainSeoFiles(siteMode, publicOrigin) {
  const cleanOrigin = (publicOrigin || DEFAULT_PUBLIC_ORIGIN).replace(/\/+$/, '');
  const isAdmin = siteMode === 'admin';

  const robotsTxt = isAdmin
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${cleanOrigin}/sitemap.xml\n`;

  const sitemapXml = isAdmin
    ? null
    : `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${cleanOrigin}/</loc>
    <changefreq>hourly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${cleanOrigin}/privacy</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>
`;

  return { robotsTxt, sitemapXml, isAdmin, cleanOrigin };
}

function domainSeoPlugin(siteMode, publicOrigin) {
  const { robotsTxt, sitemapXml, isAdmin, cleanOrigin } = buildDomainSeoFiles(siteMode, publicOrigin);

  return {
    name: 'weather-domain-seo',
    transformIndexHtml(html) {
      if (isAdmin) {
        return html
          .replace(/<title>.*?<\/title>/i, '<title>Admin Sign In — Weather Admin</title>')
          .replace(
            /<meta\s+name="description"[^>]*>/is,
            '<meta name="description" content="Private Weather administrator portal." />\n    <meta name="robots" content="noindex, nofollow, noarchive" />'
          );
      }

      return html.replace(
        /<meta\s+name="description"[^>]*>/is,
        `<meta name="description" content="Get real-time local weather conditions, hourly outlooks, 7-day forecasts, UV index, wind speed, and city weather search." />\n    <meta name="robots" content="index, follow" />\n    <link rel="canonical" href="${cleanOrigin}/" />`
      );
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: robotsTxt,
      });
      if (sitemapXml) {
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: sitemapXml,
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteMode = String(process.env.VITE_SITE_MODE || env.VITE_SITE_MODE || 'public')
    .trim()
    .toLowerCase();
  const publicOrigin = String(
    process.env.VITE_PUBLIC_SITE_URL || env.VITE_PUBLIC_SITE_URL || DEFAULT_PUBLIC_ORIGIN
  ).trim();

  return {
    plugins: [react(), domainSeoPlugin(siteMode, publicOrigin)],
  };
});
