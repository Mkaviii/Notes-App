import React, { useEffect, useMemo, useState } from "react";



const STORAGE_KEY = "notes_v2"; // bump when schema changes

export default function App() {
  const [notes, setNotes] = useState([]); // all notes (including archived/trashed)
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("notes"); // notes | archive | trash
  const [selectedTags, setSelectedTags] = useState([]);
  const [modalNote, setModalNote] = useState(null); // note opened in modal (view/edit)
  const [form, setForm] = useState({ title: "", content: "", tags: "", pin: false });

  // load from localStorage once
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setNotes(JSON.parse(raw));
    } catch (e) {
      console.error("Failed to read notes from localStorage", e);
    }
  }, []);

  // save on notes change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error("Failed to write notes to localStorage", e);
    }
  }, [notes]);

  // Derived:
  const allTags = useMemo(() => {
    const s = new Set();
    notes.forEach((n) => (n.tags || []).forEach((t) => s.add(t)));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  // Create note
  function createNote(e) {
    e?.preventDefault();
    const t = form.title.trim();
    const c = form.content.trim();
    if (!t && !c) return alert("Add a title or some content before saving.");

    const note = {
      id: Date.now().toString(),
      title: t || "Untitled",
      content: c,
      tags: form.tags
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      pin: !!form.pin,
      status: "active", // active | archived | trashed
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setNotes((prev) => [note, ...prev]);
    setForm({ title: "", content: "", tags: "", pin: false });
  }

  // Update note by id (partial)
  function updateNote(id, patch) {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)));
  }

  // Move to archive
  function archiveNote(id) {
    updateNote(id, { status: "archived", pin: false });
  }

  // Trash a note
  function trashNote(id) {
    updateNote(id, { status: "trashed", pin: false });
  }

  // Restore from trash or archive -> active
  function restoreNote(id) {
    updateNote(id, { status: "active" });
  }

  // Permanently delete
  function deleteForever(id) {
    if (!confirm("Permanently delete this note? This cannot be undone.")) return;
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }

  // Toggle pin (only for active notes)
  function togglePin(id) {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pin: !n.pin, updatedAt: Date.now() } : n)));
  }

  // Open modal for view/edit
  function openModal(note) {
    setModalNote({ ...note });
  }

  // Save changes from modal (edit)
  function saveModal() {
    if (!modalNote) return;
    const clean = {
      title: modalNote.title.trim() || "Untitled",
      content: modalNote.content,
      tags: (modalNote.tags || []).map((t) => t.trim()).filter(Boolean),
    };
    updateNote(modalNote.id, clean);
    setModalNote(null);
  }

  // Filtered list for current tab
  const visibleNotes = useMemo(() => {
    let list = notes.filter((n) => n.status === (activeTab === "notes" ? "active" : activeTab));

    // search
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
    }

    // tag filtering (AND)
    if (selectedTags.length) {
      list = list.filter((n) => selectedTags.every((t) => (n.tags || []).includes(t)));
    }

    // pinned go first
    list.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.updatedAt - a.updatedAt);
    return list;
  }, [notes, activeTab, query, selectedTags]);

  // Quick UI helpers
  function toggleTagFilter(tag) {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  function moveSelectedToTrash() {
    if (!confirm("Move all visible notes to trash?")) return;
    const ids = visibleNotes.map((n) => n.id);
    setNotes((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, status: "trashed", pin: false } : n)));
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">Notes Manager</h1>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-600">Data: localStorage</div>
            <button
              className="text-sm px-3 py-1 rounded bg-indigo-600 text-white"
              onClick={() => {
                if (!confirm("Reset demo data? This clears all notes.")) return;
                setNotes([]);
              }}
            >
              Reset
            </button>
          </div>
        </header>

        <nav className="flex gap-2 mb-6">
          <TabButton active={activeTab === "notes"} onClick={() => setActiveTab("notes")}>
            Notes
          </TabButton>
          <TabButton active={activeTab === "archive"} onClick={() => setActiveTab("archive")}>
            Archive
          </TabButton>
          <TabButton active={activeTab === "trash"} onClick={() => setActiveTab("trash")}>
            Trash
          </TabButton>
        </nav>

        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column - form & filters */}
          <section className="lg:col-span-1 bg-white p-4 rounded-lg shadow-sm">
            <h2 className="font-medium mb-2">Create a note</h2>
            <form onSubmit={createNote} className="space-y-3">
              <input
                value={form.title}
                onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
                placeholder="Title"
                className="w-full px-3 py-2 border rounded-md outline-none"
              />

              <textarea
                rows={5}
                value={form.content}
                onChange={(e) => setForm((s) => ({ ...s, content: e.target.value }))}
                placeholder="Write your note..."
                className="w-full px-3 py-2 border rounded-md outline-none resize-vertical"
              />

              <input
                value={form.tags}
                onChange={(e) => setForm((s) => ({ ...s, tags: e.target.value }))}
                placeholder="Tags (comma separated)"
                className="w-full px-3 py-2 border rounded-md outline-none"
              />

              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.pin}
                  onChange={(e) => setForm((s) => ({ ...s, pin: e.target.checked }))}
                />
                Pin this note
              </label>

              <div className="flex gap-2">
                <button className="px-4 py-2 bg-indigo-600 text-white rounded" type="submit">
                  Add note
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ title: "", content: "", tags: "", pin: false })}
                  className="px-4 py-2 bg-gray-100 rounded"
                >
                  Clear
                </button>
              </div>

              <hr className="mt-3" />

              <div className="mt-3">
                <h3 className="text-sm font-medium">Search & Filters</h3>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title or content"
                  className="w-full mt-2 px-3 py-2 border rounded-md outline-none"
                />

                <div className="mt-3 text-sm text-gray-600">Tags</div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {allTags.length ? (
                    allTags.map((t) => (
                      <button
                        key={t}
                        onClick={() => toggleTagFilter(t)}
                        className={`px-3 py-1 rounded-full border text-sm ${
                          selectedTags.includes(t) ? "bg-indigo-600 text-white" : "bg-white"
                        }`}
                      >
                        {t}
                      </button>
                    ))
                  ) : (
                    <div className="text-xs text-gray-400">No tags yet</div>
                  )}
                </div>

                {activeTab === "notes" && (
                  <div className="mt-4">
                    <button onClick={moveSelectedToTrash} className="text-sm text-red-500">
                      Move visible notes to Trash
                    </button>
                  </div>
                )}
              </div>
            </form>
          </section>

          {/* Right column - notes list */}
          <section className="lg:col-span-2">
            <div className="bg-white p-4 rounded-lg shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium">{activeTab === "notes" ? "Your notes" : activeTab === "archive" ? "Archive" : "Trash"}</h3>
                <div className="text-sm text-gray-500">Showing {visibleNotes.length}</div>
              </div>

              {visibleNotes.length === 0 ? (
                <div className="p-6 text-center text-gray-500">No notes to show.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleNotes.map((n) => (
                    <NoteCard
                      key={n.id}
                      note={n}
                      onOpen={() => openModal(n)}
                      onPin={() => togglePin(n.id)}
                      onArchive={() => archiveNote(n.id)}
                      onTrash={() => trashNote(n.id)}
                      onDeleteForever={() => deleteForever(n.id)}
                      onRestore={() => restoreNote(n.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>

        <footer className="mt-6 text-center text-sm text-gray-400">
          Tip: Use commas to separate tags when creating notes. Pinned notes are always shown at the top.
        </footer>
      </div>

      {/* Modal */}
      {modalNote && (
        <Modal onClose={() => setModalNote(null)}>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-semibold">Edit note</h3>
              <div className="text-xs text-gray-500">Created: {new Date(modalNote.createdAt).toLocaleString()}</div>
            </div>

            <input
              value={modalNote.title}
              onChange={(e) => setModalNote((m) => ({ ...m, title: e.target.value }))}
              className="w-full px-3 py-2 border rounded"
            />
            <textarea
              rows={6}
              value={modalNote.content}
              onChange={(e) => setModalNote((m) => ({ ...m, content: e.target.value }))}
              className="w-full px-3 py-2 border rounded resize-vertical"
            />

            <div>
              <div className="text-sm text-gray-600">Tags (comma separated)</div>
              <input
                value={(modalNote.tags || []).join(",")}
                onChange={(e) => setModalNote((m) => ({ ...m, tags: e.target.value.split(",") }))}
                className="w-full px-3 py-2 border rounded mt-1"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => saveModal()}
                className="px-4 py-2 bg-indigo-600 text-white rounded"
              >
                Save
              </button>
              <button
                onClick={() => setModalNote(null)}
                className="px-4 py-2 bg-gray-100 rounded"
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------- Small presentational components ---------- */
function TabButton({ children, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded ${active ? "bg-indigo-600 text-white" : "bg-white border"}`}
    >
      {children}
    </button>
  );
}

function NoteCard({ note, onOpen, onPin, onArchive, onTrash, onDeleteForever, onRestore }) {
  return (
    <article className="border rounded-lg p-4 bg-white shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-medium flex items-center gap-2">
            {note.title}
            {note.pin && <span className="text-yellow-500 text-sm">★</span>}
          </h4>
          <div className="text-xs text-gray-400">{new Date(note.updatedAt).toLocaleString()}</div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button onClick={onOpen} className="text-sm text-indigo-600">Open</button>
        </div>
      </div>

      <div className="text-sm text-gray-700 line-clamp-3 whitespace-pre-wrap">{note.content}</div>

      <div className="mt-auto flex flex-wrap gap-2">
        {(note.tags || []).map((t) => (
          <span key={t} className="px-2 py-1 bg-gray-100 rounded text-xs">
            {t}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between mt-2">
        <div className="flex gap-2">
          {note.status === "active" && (
            <>
              <button onClick={onPin} className="text-sm px-2 py-1 rounded bg-gray-100">{note.pin ? "Unpin" : "Pin"}</button>
              <button onClick={onArchive} className="text-sm px-2 py-1 rounded bg-gray-100">Archive</button>
              <button onClick={onTrash} className="text-sm px-2 py-1 rounded bg-red-50 text-red-600">Trash</button>
            </>
          )}

          {note.status === "archived" && (
            <>
              <button onClick={onRestore} className="text-sm px-2 py-1 rounded bg-gray-100">Restore</button>
              <button onClick={onTrash} className="text-sm px-2 py-1 rounded bg-red-50 text-red-600">Trash</button>
            </>
          )}

          {note.status === "trashed" && (
            <>
              <button onClick={onRestore} className="text-sm px-2 py-1 rounded bg-gray-100">Restore</button>
              <button onClick={onDeleteForever} className="text-sm px-2 py-1 rounded bg-red-50 text-red-600">Delete</button>
            </>
          )}
        </div>

        <div className="text-xs text-gray-400">{note.status}</div>
      </div>
    </article>
  );
}

function Modal({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white rounded-lg p-4 shadow-lg">{children}</div>
    </div>
  );
}

