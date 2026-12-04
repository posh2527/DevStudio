import {
  ArrowLeft,
  Move,
  Palette,
  Plug,
  PlugZap,
  PlusSquare,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useCollaboration } from '../collaboration';
import { Badge } from '../components/ui/Badge';

const COLOR_SWATCHES = ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#0EA5E9'];

export function CollaborationTest() {
  const [projectId, setProjectId] = useState('dev-room-1');
  const [username, setUsername] = useState(
    () => `Dev-${Math.floor(100 + Math.random() * 900)}`,
  );
  const [userId] = useState(() => `usr-${crypto.randomUUID().slice(0, 6)}`);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const {
    objects,
    connectors,
    collaborators,
    connectionStatus,
    isSynced,
    connect,
    disconnect,
    addObject,
    moveObject,
    updateObject,
    deleteObject,
    insertText,
    deleteText,
    updateCursorPosition,
    updateSelectedObjects,
  } = useCollaboration({
    projectId,
    userId,
    username,
    boardId: 'test-board',
    autoConnect: false,
  });

  const activeObject = useMemo(
    () => objects.find((o) => o.id === selectedId) ?? objects[0] ?? null,
    [objects, selectedId],
  );

  const stickyNote = useMemo(
    () => objects.find((o) => o.type === 'sticky-note') ?? null,
    [objects],
  );

  const handleAddRectangle = () => {
    const offset = (objects.length % 6) * 28;
    const created = addObject({
      boardId: 'test-board',
      type: 'rectangle',
      x: 40 + offset,
      y: 40 + offset,
      width: 110,
      height: 70,
      fill: COLOR_SWATCHES[objects.length % COLOR_SWATCHES.length],
      stroke: '#E2E8F0',
      rotation: 0,
      text: `Rect ${objects.length + 1}`,
      createdBy: userId,
    });
    setSelectedId(created.id);
    updateSelectedObjects([created.id]);
  };

  const handleMoveObject = () => {
    if (!activeObject) return;
    moveObject(activeObject.id, 24, 16);
  };

  const handleChangeColor = () => {
    if (!activeObject) return;
    const idx = COLOR_SWATCHES.indexOf(activeObject.fill);
    const nextColor = COLOR_SWATCHES[(idx + 1) % COLOR_SWATCHES.length];
    updateObject(activeObject.id, { fill: nextColor });
  };

  const handleDeleteObject = () => {
    if (!activeObject) return;
    deleteObject(activeObject.id);
    if (selectedId === activeObject.id) {
      setSelectedId(null);
      updateSelectedObjects([]);
    }
  };

  const handleEnsureStickyNote = () => {
    if (stickyNote) return;
    const created = addObject({
      boardId: 'test-board',
      type: 'sticky-note',
      x: 260,
      y: 50,
      width: 160,
      height: 110,
      fill: '#F59E0B',
      stroke: '#FDE68A',
      rotation: 0,
      text: 'Shared note...',
      createdBy: userId,
    });
    setSelectedId(created.id);
  };

  /**
   * Diffs old vs new string to issue character-level Y.Text insert/delete
   * operations instead of replacing the entire string.
   */
  const handleStickyTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    if (!stickyNote) return;
    const nextText = e.target.value;
    const prevText = stickyNote.text;

    let start = 0;
    while (
      start < prevText.length &&
      start < nextText.length &&
      prevText[start] === nextText[start]
    ) {
      start++;
    }

    let prevEnd = prevText.length;
    let nextEnd = nextText.length;
    while (
      prevEnd > start &&
      nextEnd > start &&
      prevText[prevEnd - 1] === nextText[nextEnd - 1]
    ) {
      prevEnd--;
      nextEnd--;
    }

    const deleteLen = prevEnd - start;
    const insertStr = nextText.slice(start, nextEnd);

    if (deleteLen > 0) {
      deleteText(stickyNote.id, start, deleteLen);
    }
    if (insertStr.length > 0) {
      insertText(stickyNote.id, start, insertStr);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] text-[#F1F3F9]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#212430] bg-[#0F1117] px-5 py-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] hover:bg-[#1B1F2C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
          <h1 className="text-sm font-semibold">
            Collaboration Engine Test Harness
          </h1>
          <Badge variant="accent">Task 4 Dev Route</Badge>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Badge
            variant={connectionStatus === 'connected' ? 'success' : 'neutral'}
          >
            Status: {connectionStatus}
          </Badge>
          <Badge variant={isSynced ? 'success' : 'subtle'}>
            {isSynced ? 'Initial Sync: Complete' : 'Initial Sync: Pending'}
          </Badge>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-5 p-5 lg:grid-cols-12">
        {/* Left Controls */}
        <section className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
              Session Controls
            </h2>
            <div>
              <label className="block text-xs text-[#9CA3B8]">Project ID</label>
              <input
                type="text"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="mt-1 h-8 w-full rounded-lg border border-[#272B39] bg-[#0B0C10] px-2.5 text-xs text-[#F1F3F9]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3B8]">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 h-8 w-full rounded-lg border border-[#272B39] bg-[#0B0C10] px-2.5 text-xs text-[#F1F3F9]"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={connect}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plug className="h-3.5 w-3.5" />
                Connect
              </button>
              <button
                type="button"
                onClick={disconnect}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#2B3040] bg-[#161923] px-3 text-xs font-medium text-[#D5DAE6] hover:bg-[#1E2230]"
              >
                <PlugZap className="h-3.5 w-3.5" />
                Disconnect
              </button>
            </div>
          </div>

          {/* Object Operations */}
          <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
              Canvas Operations
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleAddRectangle}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#2B3040] bg-[#161923] px-2.5 text-xs font-medium hover:bg-[#1E2230]"
              >
                <PlusSquare className="h-3.5 w-3.5 text-indigo-400" />
                Add Rectangle
              </button>
              <button
                type="button"
                onClick={handleMoveObject}
                disabled={!activeObject}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#2B3040] bg-[#161923] px-2.5 text-xs font-medium hover:bg-[#1E2230] disabled:opacity-40"
              >
                <Move className="h-3.5 w-3.5 text-sky-400" />
                Move (+24, +16)
              </button>
              <button
                type="button"
                onClick={handleChangeColor}
                disabled={!activeObject}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#2B3040] bg-[#161923] px-2.5 text-xs font-medium hover:bg-[#1E2230] disabled:opacity-40"
              >
                <Palette className="h-3.5 w-3.5 text-amber-400" />
                Change Colour
              </button>
              <button
                type="button"
                onClick={handleDeleteObject}
                disabled={!activeObject}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Object
              </button>
            </div>
          </div>

          {/* Collaborative Sticky Note Text */}
          <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
                Shared Sticky Note (Y.Text)
              </h2>
              {!stickyNote && (
                <button
                  type="button"
                  onClick={handleEnsureStickyNote}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                >
                  <StickyNote className="h-3 w-3" />
                  Create Note
                </button>
              )}
            </div>
            <textarea
              rows={3}
              disabled={!stickyNote}
              value={stickyNote?.text ?? ''}
              onChange={handleStickyTextChange}
              placeholder={
                stickyNote
                  ? 'Type to test Y.Text character-level merge...'
                  : 'Click "Create Note" to test collaborative text...'
              }
              className="w-full rounded-lg border border-[#272B39] bg-[#0B0C10] p-2.5 text-xs text-[#F1F3F9] placeholder-[#6B7285] disabled:opacity-50"
            />
          </div>

          {/* Collaborators */}
          <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
              Active Collaborators ({collaborators.length})
            </h2>
            <ul className="space-y-1.5 text-xs">
              {collaborators.map((c) => (
                <li
                  key={c.clientId}
                  className="flex items-center justify-between rounded-lg border border-[#1E222E] bg-[#0D0F15] px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: c.cursorColor }}
                    />
                    <span className="font-medium text-[#E5E8F0]">
                      {c.username}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-[#8A91A6]">
                    {c.cursorPosition
                      ? `(${Math.round(c.cursorPosition.x)}, ${Math.round(c.cursorPosition.y)})`
                      : 'idle'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right Visual Preview + Object List + JSON */}
        <section className="space-y-4 lg:col-span-8">
          <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
                Visual Object Preview ({objects.length} objects)
              </h2>
              <span className="text-[11px] text-[#7D859A]">
                Move pointer here to broadcast world coordinates
              </span>
            </div>

            <div
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                updateCursorPosition({
                  x: e.clientX - rect.left,
                  y: e.clientY - rect.top,
                });
              }}
              onPointerLeave={() => updateCursorPosition(null)}
              className="relative h-64 w-full overflow-hidden rounded-lg border border-[#232735] bg-[#090B10]"
            >
              {objects.map((obj) => (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(obj.id);
                    updateSelectedObjects([obj.id]);
                  }}
                  style={{
                    left: obj.x,
                    top: obj.y,
                    width: obj.width,
                    height: obj.height,
                    backgroundColor: obj.fill,
                    borderColor:
                      selectedId === obj.id ? '#FFFFFF' : obj.stroke,
                  }}
                  className="absolute flex items-center justify-center rounded-md border-2 px-2 text-center text-[11px] font-medium text-white shadow-md transition-all"
                >
                  <span className="truncate">{obj.text || obj.type}</span>
                </button>
              ))}

              {collaborators
                .filter((c) => c.userId !== userId && c.cursorPosition)
                .map((c) => (
                  <div
                    key={c.clientId}
                    style={{
                      left: c.cursorPosition!.x,
                      top: c.cursorPosition!.y,
                    }}
                    className="pointer-events-none absolute -translate-x-1 -translate-y-1"
                  >
                    <span
                      className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"
                      style={{ backgroundColor: c.cursorColor }}
                    >
                      {c.username}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
                Objects List
              </h2>
              <div className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
                {objects.length === 0 ? (
                  <p className="text-[#757C90]">No objects in room.</p>
                ) : (
                  objects.map((obj) => (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => setSelectedId(obj.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left ${
                        activeObject?.id === obj.id
                          ? 'border-indigo-500/60 bg-indigo-500/10'
                          : 'border-[#1E222E] bg-[#0D0F15]'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {obj.text || obj.type}
                      </span>
                      <span className="font-mono text-[10px] text-[#8A91A6]">
                        ({obj.x}, {obj.y})
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#222532] bg-[#11131A] p-4">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#8A91A6]">
                Shared Data Viewer (JSON)
              </h2>
              <pre className="max-h-52 overflow-auto rounded-lg bg-[#090B10] p-2.5 font-mono text-[10px] text-[#9CA3B8]">
                {JSON.stringify({ objects, connectors }, null, 2)}
              </pre>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
