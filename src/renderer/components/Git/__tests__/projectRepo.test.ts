// Winch slice 05: which repo a project's Git page shows, and All repos by project (pure).
import { describe, it, expect } from 'vitest';
import { projectOfRepoGroup, projectRepo, sectionsByProject } from '../projectRepo';

const group = (key: string, ids: string[], active = false) => ({
  key, active, checkouts: [{ mainPath: `/${key}`, label: key, workspaces: ids.map((workspaceId) => ({ workspaceId, name: workspaceId, pr: null })) }],
});

describe('projectRepo', () => {
  const groupIdOf = { a: 'p', b: 'p', c: 'p', d: 'q', e: undefined };
  it('takes the repo most of the project\'s sessions are in', () => {
    expect(projectRepo('p', [group('x', ['a']), group('y', ['b', 'c', 'e'])], groupIdOf)).toBe('y');
  });
  it('takes the folder\'s repo when a session of the project is in it', () => {
    expect(projectRepo('p', [group('x', ['a']), group('y', ['b', 'c'])], groupIdOf, 'x')).toBe('x');
    // A folder repo none of its sessions is in is not shown: the majority is.
    expect(projectRepo('p', [group('x', ['d']), group('y', ['b'])], groupIdOf, 'x')).toBe('y');
  });
  it('breaks a tie with the active repo, then the earlier group', () => {
    expect(projectRepo('p', [group('x', ['a']), group('y', ['b'], true)], groupIdOf)).toBe('y');
    expect(projectRepo('p', [group('x', ['a']), group('y', ['b'])], groupIdOf)).toBe('x');
  });
  it('is null when none of its sessions is in a repo', () => {
    expect(projectRepo('p', [group('x', ['d', 'e'])], groupIdOf)).toBeNull();
    expect(projectRepo('p', [], groupIdOf)).toBeNull();
  });
  it('counts a session once, however many checkouts it shows in', () => {
    const twice = { key: 'x', checkouts: [group('x1', ['a']).checkouts[0], group('x2', ['a']).checkouts[0]] };
    expect(projectRepo('p', [twice, group('y', ['b', 'c'])], groupIdOf)).toBe('y');
  });
});

describe('projectOfRepoGroup', () => {
  const groupIdOf = { a: 'p', b: 'q', c: 'q', d: undefined, e: 'gone' };
  it('is the project holding most of the repo\'s sessions; a tie goes to the project listed first', () => {
    expect(projectOfRepoGroup(group('x', ['a', 'b', 'c']), groupIdOf, ['p', 'q'])).toBe('q');
    expect(projectOfRepoGroup(group('x', ['a', 'b']), groupIdOf, ['q', 'p'])).toBe('q');
  });
  it('is null when more of its sessions are loose than in the project', () => {
    expect(projectOfRepoGroup(group('x', ['a', 'd', 'e']), groupIdOf, ['p', 'q'])).toBeNull();
    expect(projectOfRepoGroup(group('x', ['a', 'd']), groupIdOf, ['p', 'q'])).toBe('p');
  });
});

describe('sectionsByProject', () => {
  const projects = [{ id: 'p', name: 'web' }, { id: 'q', name: 'tools' }];
  const groupIdOf = { a: 'p', b: 'q', c: 'q', d: undefined };
  const shape = (secs: ReturnType<typeof sectionsByProject<ReturnType<typeof group>>>) =>
    secs.map((s) => [s.project?.name ?? null, ...s.groups.map((g) => g.key)]);

  it('is one unlabelled section when no repo is in a project', () => {
    expect(shape(sectionsByProject([group('x', ['d'])], groupIdOf, projects))).toEqual([[null, 'x']]);
  });
  it('keeps the sidebar\'s project order, the active repo\'s project first, loose repos last', () => {
    const gs = [group('w', ['a']), group('x', ['b']), group('y', ['c'], true), group('z', ['d'])];
    expect(shape(sectionsByProject(gs, groupIdOf, projects))).toEqual([['tools', 'x', 'y'], ['web', 'w'], [null, 'z']]);
  });
});
