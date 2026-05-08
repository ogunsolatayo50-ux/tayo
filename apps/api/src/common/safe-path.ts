import { isAbsolute, relative, resolve } from 'path';

export function resolveInsideRoot(root: string, childPath: string) {
  const resolvedRoot = resolve(root);
  const resolvedPath = resolve(resolvedRoot, childPath);
  const pathFromRoot = relative(resolvedRoot, resolvedPath);

  if (
    pathFromRoot &&
    !pathFromRoot.startsWith('..') &&
    !isAbsolute(pathFromRoot)
  ) {
    return resolvedPath;
  }

  return null;
}
