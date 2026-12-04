// The repo group key of a project's folder (Winch slice 05): its remote key,
// or `path:<main worktree>` without a remote, the same key repoGroups gives
// the group. Read through the shared caches (repoCache), so a folder already
// resolved for a workspace costs nothing; nothing is read while the window
// is hidden or while `enabled` is false. Null without a folder, outside a
// repo, or before the answer arrives.
import { useEffect, useState } from 'react';
import { hostPlatform } from './GitTab';
import { mainPathCached, repoKeyCached, resolveRepoCached } from './repoCache';
import { normWorktreePath } from './worktreeRows';

type Bridges = {
  diff?: { resolveRepo?: (cwd: string) => Promise<{ ok: true; repoPath: string } | { ok: false }> };
  worktree?: { list?: (p: string) => Promise<{ ok: true; mainPath: string; worktrees: { path: string }[] } | { ok: false }> };
  github?: { repoKey?: (p: string) => Promise<{ key: string | null }> };
};

export function useProjectFolderRepo(folder: string | undefined, enabled: boolean, refreshKey: number): string | null {
  const [answer, setAnswer] = useState<{ folder: string; key: string | null } | null>(null);
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    if (!folder || !enabled || hidden) return undefined;
    let live = true;
    void (async () => {
      const api = (window as unknown as { electronAPI?: Bridges }).electronAPI;
      const resolveRepo = api?.diff?.resolveRepo;
      const list = api?.worktree?.list;
      if (!resolveRepo || !list) return;
      const top = await resolveRepoCached(resolveRepo, folder, false);
      if (!live) return;
      if (top === null) { setAnswer({ folder, key: null }); return; }
      const plat = hostPlatform();
      const mainPath = await mainPathCached(list, top, plat, false);
      if (!live) return;
      if (!mainPath) { setAnswer({ folder, key: null }); return; }
      const remoteKey = await repoKeyCached(api?.github?.repoKey, mainPath, plat, false);
      if (!live) return;
      setAnswer({ folder, key: remoteKey ?? `path:${normWorktreePath(mainPath, plat)}` });
    })();
    return () => { live = false; };
  }, [folder, enabled, hidden, refreshKey]);

  return answer && answer.folder === folder ? answer.key : null;
}
