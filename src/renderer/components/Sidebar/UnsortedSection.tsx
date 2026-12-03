// Winch project tree (slice 1): the "Unsorted" header over the sessions that
// belong to no project. Drawn only once at least one project exists, so a
// sidebar with no projects is exactly wmux's list. It is the project header's
// shape (WorkspaceGroupSection: chevron, name, count) with no menu, color or
// drag of its own; its fold state is persisted as `unsortedCollapsed`.
// A session row dragged here from a project is taken out of it.
import { useId, useState } from 'react';
import { useStore } from '../../stores';
import { useT } from '../../hooks/useT';
import { FOCUS_RING } from '../focusRing';
import { IconChevron } from '../icons';
import { sessionDropFiles } from './workspaceGroupRows';

export default function UnsortedSection({ count, forceOpen = false, containsActive = false, children }: {
  /** Top-level rows listed under Unsorted. */
  count: number;
  /** Shown open whatever the stored state (a filter is narrowing the list). */
  forceOpen?: boolean;
  /** The open workspace is one of the rows. */
  containsActive?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const listId = useId();
  const collapsed = useStore((s) => s.unsortedCollapsed);
  const [dropMark, setDropMark] = useState(false);
  const open = forceOpen || !collapsed;
  const hidesActive = containsActive && !open;
  const name = t('sidebar.groups.unsorted');
  const label = [name, count > 0 ? String(count) : '', hidesActive ? t('sidebar.groups.holdsActive') : '']
    .filter(Boolean).join(', ');

  const draggedSession = () => {
    const st = useStore.getState();
    if (st.readOnly || st.draggedWorkspaceIndex === null) return undefined;
    const ws = st.workspaces[st.draggedWorkspaceIndex];
    if (!ws || !sessionDropFiles(ws.groupId, undefined, st.sidebarPinnedIds.includes(ws.id))) return undefined;
    return ws;
  };

  return (
    <div
      className="wmux-ws-group"
      data-unsorted-group
      onDragOver={(e) => {
        if (!draggedSession()) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!dropMark) setDropMark(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropMark(false);
      }}
      onDrop={(e) => {
        setDropMark(false);
        const ws = draggedSession();
        if (!ws) return;
        e.preventDefault();
        const st = useStore.getState();
        st.moveWorkspaceToGroup(ws.id, undefined);
        st.setDraggedWorkspaceIndex(null);
      }}
    >
      <button
        type="button"
        data-unsorted-head
        data-holds-active={hidesActive ? 'true' : undefined}
        data-drop-target={dropMark ? 'true' : undefined}
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        title={name}
        onClick={() => useStore.getState().setUnsortedCollapsed(!collapsed)}
        className={`wmux-ws-group-head ${FOCUS_RING}`}
      >
        <span aria-hidden="true" className="wmux-ws-group-chevron" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>
          <IconChevron size={12} />
        </span>
        <span className="min-w-0 flex-1 truncate text-left">{name}</span>
        {count > 0 && <span aria-hidden="true" className="tabular-nums wmux-ws-group-count">{count}</span>}
      </button>
      {/* Same indent and guide as a project's rows (DESIGN.md › Sidebar ›
          Groups): with Unsorted drawn, every row sits under some header. */}
      <div id={listId} role="group" aria-label={name} className="ml-[9px] mt-0.5 space-y-0.5 border-l border-[var(--border-soft)] [&>div]:ml-1" hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}
