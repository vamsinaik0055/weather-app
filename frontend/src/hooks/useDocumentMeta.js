import { useEffect } from 'react';
import { buildDocumentMeta, getPublicSiteUrl, getSiteMode } from '../utils/siteMode.js';

function upsertMetaTag(name, content) {
  if (typeof document === 'undefined' || !content) return;
  let tag = document.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href) {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export { buildDocumentMeta };

/**
 * Updates per-page title, description, robots directive, and canonical URL.
 */
export function useDocumentMeta({ title, description, canonicalPath = '', noIndex = false }) {
  useEffect(() => {
    const mode = getSiteMode();
    const publicOrigin = getPublicSiteUrl();
    const meta = buildDocumentMeta({
      title,
      description,
      canonicalPath,
      noIndex,
      siteMode: mode,
      publicOrigin,
    });

    if (meta.title) {
      document.title = meta.title;
    }
    if (meta.description) {
      upsertMetaTag('description', meta.description);
    }
    upsertMetaTag('robots', meta.robots);
    upsertCanonicalLink(meta.canonical);
  }, [title, description, canonicalPath, noIndex]);
}
