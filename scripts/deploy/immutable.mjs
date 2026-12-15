// Release guards for the dual-path CDN layout (cloudflare adapter).
//
// The immutable accessibility-widget/<x.y.z>/ root is WRITE-ONCE: sites pin
// its files with SRI (`integrity=`) and it is cached for a year, so its bytes
// must never change after the first upload. Before each pass the deploy reads
// the integrity.json already published in that root and asks these guards:
//
//   immutable  nothing published     → upload
//              identical digests     → skip (re-run / redeploy of the release)
//              different digests     → THROW: overwriting would break every
//                                      SRI pin; cut a new release instead
//   floating   nothing / same / older → upload (refresh the alias)
//              newer version         → skip: redeploying an old release must
//                                      never roll the v<major>/ alias back
//
// Pure functions (no I/O) so the decisions are unit-tested in
// immutable.test.mjs; cloudflare.mjs does the reading and uploading.

/** Parse integrity.json text; throws with the location on malformed content. */
export function parseIntegrity(text, where) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${where}: integrity.json is not valid JSON`);
  }
  const hasVersion = typeof parsed?.version === 'string' && parsed.version.length > 0;
  const hasFiles = typeof parsed?.files === 'object' && parsed.files !== null;
  if (!hasVersion || !hasFiles) {
    throw new Error(`${where}: integrity.json lacks "version" or "files"`);
  }
  return parsed;
}

/** True when both manifests pin the same version, algorithm and file digests. */
export function sameIntegrity(a, b) {
  if (a.version !== b.version || a.algorithm !== b.algorithm) return false;
  const keys = Object.keys(a.files);
  return (
    keys.length === Object.keys(b.files).length && keys.every((k) => a.files[k] === b.files[k])
  );
}

/** Numeric x.y.z comparison (prerelease suffix ignored): <0, 0 or >0. */
export function compareVersions(a, b) {
  const core = (v) =>
    v
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const [pa, pb] = [core(a), core(b)];
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Immutable <version>/ root. `publishedText` is the integrity.json already in
 * the root (null = none). Returns { action: 'upload' | 'skip', reason };
 * throws when a DIFFERENT build of this version is already published.
 */
export function planImmutable(publishedText, built, where) {
  if (publishedText === null) {
    return { action: 'upload', reason: `${built.version} not published yet` };
  }
  const published = parseIntegrity(publishedText, where);
  if (sameIntegrity(published, built)) {
    return { action: 'skip', reason: `${where} already holds this exact build` };
  }
  throw new Error(
    `${where} already holds a DIFFERENT build of ${built.version} — refusing to ` +
      `overwrite an immutable, SRI-pinned release. Published: ${JSON.stringify(published)} ` +
      `Built: ${JSON.stringify(built)}. Ship the change as a new release instead.`
  );
}

/**
 * Floating v<major>/ alias. Returns { action: 'upload' | 'skip', reason }.
 * A malformed published manifest is repaired (upload), never trusted.
 */
export function planFloating(publishedText, built, where) {
  if (publishedText === null) return { action: 'upload', reason: 'alias not published yet' };
  let published;
  try {
    published = parseIntegrity(publishedText, where);
  } catch {
    return { action: 'upload', reason: 'published alias manifest is malformed' };
  }
  if (compareVersions(published.version, built.version) > 0) {
    return {
      action: 'skip',
      reason: `alias serves ${published.version}, newer than ${built.version} — not rolling it back`,
    };
  }
  return { action: 'upload', reason: `alias serves ${published.version}` };
}
