export const REPO_OWNER = 'Arggon';
export const REPO_NAME = 'zcode-model-tests';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const REPO_BLOB_BASE = `${REPO_URL}/blob/main`;

export function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedRel = relPath.startsWith('/') ? relPath.slice(1) : relPath;
  return `${normalizedBase}${normalizedRel}`;
}

export function repoBlobUrl(repoRelPath: string): string {
  const clean = repoRelPath.startsWith('/') ? repoRelPath.slice(1) : repoRelPath;
  return `${REPO_BLOB_BASE}/${clean}`;
}
