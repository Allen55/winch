// A user-defined workspace group in the sidebar (#3069): a collapsible header
// with the group's name and count, then its rows. Display-only — the rows are
// the list's own WorkspaceItem rows, unchanged.
//
// The header is the Sidebar's settled-group header, as the Bots page's folders
// use it (DESIGN.md › Bots › Folders), and shares their name field, menu shell
// and menu key (Bots/BotFolderUi.tsx): a 12px/500 button in 70% --text-main, a
// disclosure chevron (right, turned 90° down while open), the name and the
// count — no fill or rule, no uppercase or tracking, no count drawn at zero,
// hover --hover-fill. Right-click or Shift+F10 / the Menu key opens Rename,
// Collapse / Expand and Delete group; double-click renames in place.
//
// Winch project tree (slice 1): the group is a Project. Its header adds the
// project's color as an 8px dot before the name, the strongest status of its
// sessions (projectStatusRollup), and menu items for Pin to top, Color, the
// folder and New session here. The header drags to reorder projects, and a
// session row dropped on the header or the body is filed into the project.
import { useCallback, useId, useRef, useState } from 'react';
import { useStore } from '../../stores';
import { selectWorkspaceAttentionClasses } from '../../stores/selectors/fleet';
import { StatusMarkView } from './AgentMarks';
import { projectDropMove, projectPrChecks, projectStatusRollup, sessionDropFiles } from './workspaceGroupRows';
import { CheckMark } from '../Git/PrChecks';
import { WORKSPACE_COLOR_HEX, WORKSPACE_COLOR_IDS, workspaceColorHex, workspaceColorLabelKey } from '../../../shared/workspaceColors';
import { useT } from '../../hooks/useT';
import { FOCUS_RING } from '../focusRing';
import { IconChevron } from '../icons';
import { InlineConfirm } from '../Bots/InlineConfirm';
import { FOLDER_MENU_ITEM, FolderContextMenu, FolderNameInput, menuKeyPoint } from '../Bots/BotFolderUi';
import { normalizeWorkspaceGroupName, WORKSPACE_GROUP_NAME_MAX, type WorkspaceGroup } from '../../../shared/workspaceGroups';

/** The drag data type a project header carries (its id). */
const PROJECT_DRAG_TYPE = 'application/x-winch-project';
/** The project header being dragged. dragover cannot read drag data, only
 *  its types, so the id is kept here for the drop targets (cleared on dragend). */
let draggedProjectId: string | null = null;
/** A read-only sidebar (the web viewer) offers no drag. */
function readOnlyDrop(): boolean {
  return useStore.getState().readOnly === true;
}

export default function WorkspaceGroupSection({ group, count, forceOpen = false, containsActive = false, children }: {
  group: WorkspaceGroup;
  /** Top-level rows listed under the group (nested tasks ride with their owner). */
  count: number;
  /** Shown open whatever the stored state (a filter is narrowing the list). */
  forceOpen?: boolean;
  /** The open workspace is one of the group's rows. */
  containsActive?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const listId = useId();
  const renaming = useStore((s) => s.workspaceGroupRenamingId === group.id);
  // Every workspace filed here, drawn or not (settled, snoozed, filtered out):
  // deleting the group takes them all out of it.
  const members = useStore((s) => s.workspaces.filter((w) => w.groupId === group.id).length);
  // The header's menu; `confirmDelete` swaps its items for the delete confirm.
  const [menu, setMenu] = useState<{ x: number; y: number; confirmDelete: boolean } | null>(null);
  const headRef = useRef<HTMLButtonElement>(null);
  // The strongest status of every session in the project, drawn or not, as
  // one string so the header re-renders only when the roll-up changes.
  const rollupKey = useStore((s) => {
    const classes = selectWorkspaceAttentionClasses(s);
    const r = projectStatusRollup(s.workspaces.filter((w) => w.groupId === group.id).map((w) => classes[w.id] ?? 'idle'));
    return `${r.status}:${r.needsYou}`;
  });
  const [rollupStatus, rollupCount] = rollupKey.split(':') as ['awaiting_input' | 'error' | 'running' | 'idle', string];
  const needsYou = Number(rollupCount);
  // The worst CI state among the project's open PRs (Winch slice 05), from
  // the PR state each row already carries: no gh call of its own, and
  // nothing without gh (no row then has a PR).
  const prChecks = useStore((s) => projectPrChecks(s.workspaces.filter((w) => w.groupId === group.id).map((w) => w.metadata?.pr)));
  // A session row or another project header is being dragged over this one.
  const [dropMark, setDropMark] = useState(false);
  const open = forceOpen || !group.collapsed;
  // Folded over the open workspace: the header stands in for its selected row.
  const hidesActive = containsActive && !open;

  const closeMenu = useCallback(() => {
    setMenu(null);
    headRef.current?.focus();
  }, []);
  // Flips the stored state: while a filter holds the group open, `open` says
  // nothing about it.
  const toggle = () => useStore.getState().setWorkspaceGroupCollapsed(group.id, !group.collapsed);
  const startRename = () => {
    setMenu(null);
    useStore.getState().setWorkspaceGroupRenaming(group.id);
  };
  const endRename = () => {
    useStore.getState().setWorkspaceGroupRenaming(null);
    requestAnimationFrame(() => headRef.current?.focus());
  };
  const remove = () => {
    setMenu(null);
    useStore.getState().deleteWorkspaceGroup(group.id);
  };
  const togglePin = () => {
    closeMenu();
    useStore.getState().setWorkspaceGroupPinned(group.id, !group.pinned);
  };
  const pickFolder = async () => {
    closeMenu();
    const picked = await window.electronAPI?.dialog?.pickFolder?.(group.folder);
    if (picked && picked[0]) useStore.getState().setWorkspaceGroupFolder(group.id, picked[0]);
  };
  const clearFolder = () => {
    closeMenu();
    useStore.getState().setWorkspaceGroupFolder(group.id, undefined);
  };
  const newSession = () => {
    closeMenu();
    const st = useStore.getState();
    // Named after the project; started in its folder when it has one.
    st.addWorkspace(group.name, group.folder ? { startupCwd: group.folder } : undefined);
    const created = useStore.getState().activeWorkspaceId;
    if (created) useStore.getState().moveWorkspaceToGroup(created, group.id);
  };

  // ── Drag and drop ──────────────────────────────────────────────────────
  // What may be dropped here: another project's header (reorder), or a
  // session row that would be filed somewhere new. Session rows keep their
  // source in the store (draggedWorkspaceIndex), project headers in the drag
  // data, so a drag from outside the list is never accepted.
  const dropAction = (e: React.DragEvent): 'project' | 'session' | null => {
    if (readOnlyDrop()) return null;
    if (e.dataTransfer.types.includes(PROJECT_DRAG_TYPE)) {
      return draggedProjectId && draggedProjectId !== group.id ? 'project' : null;
    }
    const st = useStore.getState();
    const idx = st.draggedWorkspaceIndex;
    if (idx === null) return null;
    const ws = st.workspaces[idx];
    if (!ws) return null;
    return sessionDropFiles(ws.groupId, group.id, st.sidebarPinnedIds.includes(ws.id)) ? 'session' : null;
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!dropAction(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (!dropMark) setDropMark(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropMark(false);
  };
  const onDrop = (e: React.DragEvent) => {
    const action = dropAction(e);
    setDropMark(false);
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    const st = useStore.getState();
    if (action === 'project' && draggedProjectId) {
      const move = projectDropMove(st.workspaceGroups, draggedProjectId, group.id);
      if (move) st.reorderWorkspaceGroup(move.from, move.to, move.pin);
      return;
    }
    const idx = st.draggedWorkspaceIndex;
    const ws = idx === null ? undefined : st.workspaces[idx];
    if (ws) st.moveWorkspaceToGroup(ws.id, group.id);
    st.setDraggedWorkspaceIndex(null);
  };

  const chevron = (
    <span aria-hidden="true" className="wmux-ws-group-chevron" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>
      <IconChevron size={12} />
    </span>
  );
  const colorHex = workspaceColorHex(group.color);
  // The project's color: an 8px filled dot before the name, never a fill on
  // the header or its rows (owner decision, Winch slice 1).
  const colorDot = colorHex
    ? <span aria-hidden="true" data-project-color={group.color} className="h-2 w-2 flex-none rounded-full" style={{ background: colorHex }} />
    : null;
  const statusWords = rollupStatus === 'awaiting_input' ? t('sidebar.groups.needsYou', { count: needsYou })
    : rollupStatus === 'error' ? t('sidebar.groups.hasError')
      : rollupStatus === 'running' ? t('sidebar.groups.running') : '';
  const label = [
    group.name,
    count > 0 ? String(count) : '',
    group.pinned ? t('sidebar.groups.pinned') : '',
    statusWords,
    prChecks ? t(`workspace.prChecks.${prChecks}`) : '',
    hidesActive ? t('sidebar.groups.holdsActive') : '',
  ].filter(Boolean).join(', ');
  const title = [group.name, group.folder, hidesActive ? t('sidebar.groups.holdsActive') : ''].filter(Boolean).join(' · ');

  return (
    <div
      className="wmux-ws-group"
      data-workspace-group={group.id}
      data-project-pinned={group.pinned ? 'true' : undefined}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {renaming ? (
        <div className="wmux-ws-group-head">
          {chevron}
          {colorDot}
          <FolderNameInput
            initial={group.name}
            label={t('sidebar.groups.name')}
            testId="workspace-group-input"
            normalize={normalizeWorkspaceGroupName}
            maxLength={WORKSPACE_GROUP_NAME_MAX}
            className="wmux-ws-group-input"
            isolateKeys
            onCommit={(name) => { useStore.getState().renameWorkspaceGroup(group.id, name); endRename(); }}
            onCancel={endRename}
          />
        </div>
      ) : (
        <button
          ref={headRef}
          type="button"
          data-workspace-group-head={group.id}
          data-holds-active={hidesActive ? 'true' : undefined}
          data-drop-target={dropMark ? 'true' : undefined}
          aria-expanded={open}
          aria-controls={listId}
          aria-label={label}
          title={title}
          draggable={!readOnlyDrop()}
          onDragStart={(e) => {
            draggedProjectId = group.id;
            e.dataTransfer.setData(PROJECT_DRAG_TYPE, group.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => { draggedProjectId = null; }}
          onClick={toggle}
          onDoubleClick={(e) => { e.preventDefault(); startRename(); }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenu({ x: e.clientX, y: e.clientY, confirmDelete: false });
          }}
          onKeyDown={(e) => {
            const at = menuKeyPoint(e);
            if (at) setMenu({ ...at, confirmDelete: false });
          }}
          className={`wmux-ws-group-head ${FOCUS_RING}`}
        >
          {chevron}
          {colorDot}
          <span className="min-w-0 flex-1 truncate text-left">{group.name}</span>
          {rollupStatus !== 'idle' && (
            <span aria-hidden="true" data-project-status={rollupStatus} className="flex flex-none items-center gap-1">
              <StatusMarkView status={rollupStatus} neutralRunning quiet />
              {needsYou > 0 && <span className="tabular-nums text-[11px] text-[var(--attention-text)]">{needsYou}</span>}
            </span>
          )}
          {prChecks && (
            <span aria-hidden="true" data-project-checks={prChecks} className="flex flex-none items-center">
              <CheckMark bucket={prChecks === 'failing' ? 'fail' : 'pending'} />
            </span>
          )}
          {count > 0 && <span aria-hidden="true" className="tabular-nums wmux-ws-group-count">{count}</span>}
        </button>
      )}
      {/* Unmounted while folded, like the Snoozed / Settled groups. The rows sit
          one step in, on the same --border-soft guide as nested fan-out tasks
          (#3273), so a grouped row never reads as the ungrouped one below. */}
      <div id={listId} role="group" aria-label={group.name} className="ml-[9px] mt-0.5 space-y-0.5 border-l border-[var(--border-soft)] [&>div]:ml-1" hidden={!open}>
        {open && children}
      </div>
      {menu && (
        <FolderContextMenu x={menu.x} y={menu.y} label={t('sidebar.groups.menu')} onClose={closeMenu} marker="data-workspace-group-menu">
          {menu.confirmDelete ? (
            <div className="px-2 py-1.5 max-w-[240px]">
              <InlineConfirm
                text={t('sidebar.groups.deleteConfirm', { count: members })}
                confirmLabel={t('sidebar.groups.delete')}
                cancelLabel={t('common.cancel')}
                busy={false}
                onConfirm={remove}
                onCancel={closeMenu}
                testId="workspace-group-delete"
              />
            </div>
          ) : (
            <>
              <button type="button" role="menuitem" autoFocus data-workspace-group-action="rename" className={FOLDER_MENU_ITEM} onClick={startRename}>
                {t('sidebar.groups.rename')}
              </button>
              <button type="button" role="menuitem" data-workspace-group-action="toggle" className={FOLDER_MENU_ITEM} onClick={() => { closeMenu(); toggle(); }}>
                {group.collapsed ? t('sidebar.groups.expand') : t('sidebar.groups.collapse')}
              </button>
              <button type="button" role="menuitem" data-workspace-group-action="pin" className={FOLDER_MENU_ITEM} onClick={togglePin}>
                {group.pinned ? t('sidebar.groups.unpin') : t('sidebar.groups.pin')}
              </button>
              <div role="group" aria-label={t('sidebar.groups.color')} className="px-2 py-1.5" data-workspace-group-action="color">
                <div className="mb-1 text-[11px] text-[var(--text-muted)]">{t('sidebar.groups.color')}</div>
                {/* The workspace color tag's swatches, 8 per row (WorkspaceItem). */}
                <div className="flex w-[164px] flex-wrap items-center gap-1">
                  {WORKSPACE_COLOR_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={group.color === id}
                      aria-label={t(workspaceColorLabelKey(id))}
                      title={t(workspaceColorLabelKey(id))}
                      data-project-color-option={id}
                      className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${FOCUS_RING}`}
                      style={{
                        background: WORKSPACE_COLOR_HEX[id],
                        boxShadow: group.color === id ? '0 0 0 2px var(--bg-surface), 0 0 0 3px var(--text-main)' : 'none',
                      }}
                      onClick={() => { closeMenu(); useStore.getState().setWorkspaceGroupColor(group.id, id); }}
                    />
                  ))}
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={!group.color}
                    aria-label={t('workspace.colorNone')}
                    title={t('workspace.colorNone')}
                    data-project-color-option="none"
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] leading-none transition-transform hover:scale-110 ${FOCUS_RING}`}
                    style={{
                      border: '1px solid var(--text-muted)',
                      color: 'var(--text-muted)',
                      boxShadow: !group.color ? '0 0 0 2px var(--bg-surface), 0 0 0 3px var(--text-main)' : 'none',
                    }}
                    onClick={() => { closeMenu(); useStore.getState().setWorkspaceGroupColor(group.id, undefined); }}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <button type="button" role="menuitem" data-workspace-group-action="folder" className={FOLDER_MENU_ITEM} onClick={() => { void pickFolder(); }}>
                {group.folder ? t('sidebar.groups.changeFolder') : t('sidebar.groups.setFolder')}
              </button>
              {group.folder && (
                <button type="button" role="menuitem" data-workspace-group-action="clear-folder" className={FOLDER_MENU_ITEM} onClick={clearFolder}>
                  {t('sidebar.groups.clearFolder')}
                </button>
              )}
              <button type="button" role="menuitem" data-workspace-group-action="new-session" className={FOLDER_MENU_ITEM} onClick={newSession}>
                {t('sidebar.groups.newSession')}
              </button>
              <button
                type="button"
                role="menuitem"
                data-workspace-group-action="delete"
                className={FOLDER_MENU_ITEM}
                // An empty group goes at once; one holding rows says first
                // where they go (back to the list, still open).
                onClick={() => (members > 0 ? setMenu({ ...menu, confirmDelete: true }) : remove())}
              >
                {t('sidebar.groups.delete')}
              </button>
            </>
          )}
        </FolderContextMenu>
      )}
    </div>
  );
}
