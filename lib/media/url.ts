/**
 * Media gateway URLs (auth-service app/media/urls.py).
 *
 * Every photo URL the API returns for new media looks like
 *   {AUTH_ORIGIN}/api/v1/media/v/<signed-token>/<variant>
 * where <variant> is sm (320px), md (1080px) or lg (2560px, HD). The token
 * signs the photo, not the size - so switching sizes is just swapping the
 * last path segment. Legacy (pre-S3) URLs and data:/blob: URLs have a
 * single size and are returned unchanged.
 */

export type MediaVariant = "sm" | "md" | "lg";

const GATEWAY_RE = /\/api\/v1\/media\/v\/[A-Za-z0-9_-]+\.[a-f0-9]+\/(sm|md|lg|file)(?=$|[?#])/;

export function isGatewayUrl(url: string | null | undefined): boolean {
  return !!url && GATEWAY_RE.test(url);
}

export function mediaVariant(url: string, variant: MediaVariant): string;
export function mediaVariant(url: string | null | undefined, variant: MediaVariant): string | null;
export function mediaVariant(url: string | null | undefined, variant: MediaVariant): string | null {
  if (!url) return null;
  const match = GATEWAY_RE.exec(url);
  if (!match || match[1] === "file") return url;
  const start = match.index + match[0].length - match[1].length;
  return url.slice(0, start) + variant + url.slice(start + match[1].length);
}

/** srcSet for an <img>: the browser picks sm/md/lg by rendered size + DPR. */
export function mediaSrcSet(url: string | null | undefined): string | undefined {
  if (!url || !isGatewayUrl(url)) return undefined;
  return `${mediaVariant(url, "sm")} 320w, ${mediaVariant(url, "md")} 1080w, ${mediaVariant(url, "lg")} 2560w`;
}
