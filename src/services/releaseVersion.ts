/**
 * GitHub publishes stable APK releases with tags such as v1.0.1.
 * Reject malformed tags and pre-release tags rather than treating them as
 * a stable update. All three version components must be safe integers.
 */
export function parseStableReleaseVersion(raw: string): [number, number, number] | null {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/i.exec(raw.trim());
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  if (!parts.every(Number.isSafeInteger)) return null;
  return [parts[0], parts[1], parts[2]];
}

export function isNewerVersion(latest: string, current: string): boolean {
  const next = parseStableReleaseVersion(latest);
  const installed = parseStableReleaseVersion(current);
  if (!next || !installed) return false;
  for (let i = 0; i < next.length; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i];
  }
  return false;
}
