export function photoObjectKey(url: string): string {
  const pathname = new URL(url, "http://localhost").pathname;
  const token = /^\/api\/photos\/v1\/([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+\//u.exec(pathname)?.[1];
  if (!token) throw new Error("Expected a scoped product photo URL.");
  return JSON.parse(Buffer.from(token, "base64url").toString("utf8")).key;
}
