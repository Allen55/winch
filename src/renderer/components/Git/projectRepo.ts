// The Git page scoped to a project (Winch slice 05,
// docs/winch/slices/05-github-panel-per-project.md). Pure: which repo group
// a project's Git page shows, which project a repo group belongs to, and
// All repos' groups sectioned by project. Nothing here reads the store or gh.
//
// A "project" is a workspace group (src/shared/workspaceGroups.ts); its
// sessions are the workspaces whose `groupId` names it. A repo group
// (repoGroups.ts) lists the workspaces sitting on each of its checkouts.

/** What these helpers read of a repo group (repoGroups.ts's RepoGroup). */
export interface RepoGroupShape {
  key: string;
  active?: boolean;
  checkouts: readonly { workspaces: readonly { workspaceId: string }[] }[];
}

/** The workspaces sitting on a repo group (not those it was only found in). */
function workspaceIdsOf(group: Pick<RepoGroupShape, 'checkouts'>): string[] {
  return group.checkouts.flatMap((c) => c.workspaces.map((w) => w.workspaceId));
}

/**
 * The repo group a project's Git page shows, by key, or null when none of
 * its sessions is in a repo.
 *
 * 1. The repo of the project's folder, when a session of the project is in
 *    it (`folderKey` is that repo's group key, resolved by the caller).
 * 2. Else the repo most of the project's sessions are in.
 * 3. A tie goes to the repo the active workspace is in, then to the
 *    earlier group (the groups come sorted: active first, then by name).
 */
export function projectRepo(
  projectId: string,
  groups: readonly RepoGroupShape[],
  groupIdOf: Readonly<Record<string, string | undefined>>,
  folderKey: string | null = null,
): string | null {
  let best: { key: string; n: number; active: boolean } | null = null;
  for (const g of groups) {
    const n = new Set(workspaceIdsOf(g).filter((id) => groupIdOf[id] === projectId)).size;
    if (n === 0) continue;
    if (folderKey !== null && g.key === folderKey) return g.key;
    const active = !!g.active;
    if (!best || n > best.n || (n === best.n && active && !best.active)) best = { key: g.key, n, active };
  }
  return best?.key ?? null;
}

/**
 * The project a repo group belongs to: the one holding most of its
 * workspaces; a tie goes to the project listed first. Null when none of its
 * workspaces is in a project, or when more of them are in no project than in
 * that one (a repo mostly worked on loose is not the project's).
 */
export function projectOfRepoGroup(
  group: Pick<RepoGroupShape, 'checkouts'>,
  groupIdOf: Readonly<Record<string, string | undefined>>,
  projectOrder: readonly string[],
): string | null {
  const counts = new Map<string, number>();
  let loose = 0;
  for (const id of new Set(workspaceIdsOf(group))) {
    const p = groupIdOf[id];
    if (p && projectOrder.includes(p)) counts.set(p, (counts.get(p) ?? 0) + 1);
    else loose += 1;
  }
  let best: string | null = null;
  for (const p of projectOrder) {
    const n = counts.get(p) ?? 0;
    if (n > 0 && (best === null || n > (counts.get(best) ?? 0))) best = p;
  }
  return best !== null && (counts.get(best) ?? 0) >= loose ? best : null;
}

export interface ProjectSection<G> {
  /** The project, or null for repos in no project. */
  project: { id: string; name: string } | null;
  groups: G[];
}

/**
 * All repos' groups sectioned by project, so a project whose sessions span
 * several repos reads as one labelled block. Projects keep the sidebar's
 * order; the section holding the active repo comes first; repos in no
 * project close the list. Within a section the groups keep their order.
 * With no repo in any project, one unlabelled section (nothing changes).
 */
export function sectionsByProject<G extends Pick<RepoGroupShape, 'checkouts' | 'active'>>(
  groups: readonly G[],
  groupIdOf: Readonly<Record<string, string | undefined>>,
  projects: readonly { id: string; name: string }[],
): ProjectSection<G>[] {
  const order = projects.map((p) => p.id);
  const byProject = new Map<string | null, G[]>();
  for (const g of groups) {
    const p = projectOfRepoGroup(g, groupIdOf, order);
    byProject.set(p, [...(byProject.get(p) ?? []), g]);
  }
  if (byProject.size === 1 && byProject.has(null)) return [{ project: null, groups: [...groups] }];
  const sections: ProjectSection<G>[] = projects
    .filter((p) => byProject.has(p.id))
    .map((p) => ({ project: { id: p.id, name: p.name }, groups: byProject.get(p.id)! }));
  const at = sections.findIndex((s) => s.groups.some((g) => g.active));
  if (at > 0) sections.unshift(...sections.splice(at, 1));
  const loose = byProject.get(null);
  if (loose) sections.push({ project: null, groups: loose });
  return sections;
}
