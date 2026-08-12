"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Entry = {
  id: number;
  created_by_user_id: number;
  body: string;
  created_at: string;
  created_by_username?: string | null;
};

export default function LearningPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) return;

    async function load() {
      try {
        const me = await fetch(`${apiBaseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (me.ok) {
          const meJson = await me.json();
          setRole(meJson.role ?? null);
        }

        // only admins can fetch entries
        const resp = await fetch(`${apiBaseUrl}/learning`, { headers: { Authorization: `Bearer ${token}` } });
        if (!resp.ok) return;
        const data: Entry[] = await resp.json();
        setEntries(data);
      } catch (err) {
        // ignore
      }
    }

    void load();
  }, []);

  async function handleSave() {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    if (role !== "admin") {
      // should not happen because UI hides controls, but guard anyway
      return;
    }

    if (!text.trim()) return;
    setSaving(true);

    try {
      const resp = await fetch(`${apiBaseUrl}/learning`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ body: text.trim() }),
      });
      if (!resp.ok) throw new Error("Unable to save");
      const created: Entry = await resp.json();
      setEntries((s) => [created, ...s]);
      setText("");
    } catch (err) {
      // could show a toast
      // console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(entry: Entry) {
    setEditingId(entry.id);
    setEditingText(entry.body);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingText("");
  }

  async function saveEdit() {
    if (editingId == null || !editingText.trim()) return;
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) return;
    try {
      const resp = await fetch(`${apiBaseUrl}/learning/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ body: editingText.trim() }),
      });
      if (!resp.ok) throw new Error("Unable to update");
      const updated: Entry = await resp.json();
      setEntries((s) => s.map((e) => (e.id === updated.id ? updated : e)));
      cancelEdit();
    } catch (err) {
      // ignore
    }
  }

  async function handleDelete(id: number) {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) return;
    try {
      const resp = await fetch(`${apiBaseUrl}/learning/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok && resp.status !== 204) throw new Error("Unable to delete");
      setEntries((s) => s.filter((e) => e.id !== id));
    } catch (err) {
      // ignore
    }
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Learning</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Learning</h1>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        </section>

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Add quick learning</div>
          {role !== "admin" ? (
            <p className="hint">Only admins can add or view learning entries.</p>
          ) : (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a quick note or learning..."
                style={{ width: "100%", minHeight: 120, marginTop: 12 }}
              />
              <div style={{ marginTop: 12 }}>
                <button className="button" type="button" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}

          <div style={{ marginTop: 24 }}>
            <div className="eyebrow">Saved notes</div>
            {entries.length === 0 ? <p className="lede">No saved notes yet.</p> : null}
            <div style={{ marginTop: 12 }}>
              {entries.map((entry) => (
                <article key={entry.id} className="panel card" style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: "0.9rem", color: "#666", marginBottom: 6 }}>
                    {entry.created_by_username ?? "You"} • {new Date(entry.created_at).toLocaleString()}
                  </div>
                      {editingId === entry.id ? (
                    <>
                      <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} style={{ width: "100%", minHeight: 80 }} />
                      <div style={{ marginTop: 8 }}>
                        <button className="button" onClick={saveEdit} style={{ marginRight: 8 }}>
                          Save
                        </button>
                        <button className="button-secondary" onClick={cancelEdit}>
                          Cancel
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{entry.body}</ReactMarkdown>
                      </div>
                      {role === "admin" ? (
                        <div style={{ marginTop: 8 }}>
                          <button className="button-secondary" onClick={() => handleEdit(entry)} style={{ marginRight: 8 }}>
                            Edit
                          </button>
                          <button className="button" onClick={() => handleDelete(entry.id)}>
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
