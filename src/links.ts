const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const BARE_DOMAIN = /^[\w-]+(\.[\w-]+)+(?:[/?#]|$)/;

/**
 * The URL to hand to the browser, or null when the href is not a web address
 * (e.g. a relative path to another document).
 */
export function toBrowserUrl(href: string): string | null {
  if (HAS_SCHEME.test(href)) return href;
  if (BARE_DOMAIN.test(href)) return `https://${href}`;
  return null;
}
