import React, { useEffect, useState } from "react";
import { createNote, deleteNote, fetchNotes, updateNote } from "../../api";
import { useI18n } from "../../i18n";

const emptyNote = { content: "", goals: "", progress: "" };

const StudentNotesList = ({ studentId, canEdit = true }) => {
  const { t, locale } = useI18n();
  const [notes, setNotes] = useState([]);
  const [draft, setDraft] = useState(emptyNote);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const loadNotes = async () => {
    try {
      setNotes(await fetchNotes(studentId));
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => {
    loadNotes();
    // Load once per student.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const saveNote = async (event) => {
    event.preventDefault();
    try {
      if (editingId) {
        await updateNote(studentId, editingId, draft);
      } else {
        await createNote(studentId, draft);
      }
      setDraft(emptyNote);
      setEditingId(null);
      await loadNotes();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const editNote = (note) => {
    setEditingId(note.id);
    setDraft({
      content: note.content,
      goals: note.goals || "",
      progress: note.progress || "",
    });
  };

  const removeNote = async (noteId) => {
    try {
      await deleteNote(studentId, noteId);
      await loadNotes();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <section className="student-notes">
      <h2>{t("personalNotes")}</h2>
      {error && <p role="alert" className="student-error">{error}</p>}
      {notes.length === 0 && !error && <p>{t("noNotes")}</p>}
      <ul>
        {notes.map((note) => (
          <li key={note.id} className="student-note">
            <p>{note.content}</p>
            {note.goals && <p><strong>{t("goals")}:</strong> {note.goals}</p>}
            {note.progress && <p><strong>{t("progress")}:</strong> {note.progress}</p>}
            <small>{new Date(note.createdAt).toLocaleDateString(locale)}</small>
            {canEdit && (
              <div>
                <button type="button" onClick={() => editNote(note)}>{t("edit")}</button>
                <button type="button" onClick={() => removeNote(note.id)}>{t("delete")}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form onSubmit={saveNote} className="student-note-form">
          <label>
            {t("noteRequired")}
            <textarea
              required
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
            />
          </label>
          <label>
            {t("goals")}
            <textarea
              value={draft.goals}
              onChange={(event) => setDraft({ ...draft, goals: event.target.value })}
            />
          </label>
          <label>
            {t("progress")}
            <textarea
              value={draft.progress}
              onChange={(event) => setDraft({ ...draft, progress: event.target.value })}
            />
          </label>
          <button type="submit">{editingId ? t("updateNote") : t("addNote")}</button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setDraft(emptyNote);
                setEditingId(null);
              }}
            >
              {t("cancelAction")}
            </button>
          )}
        </form>
      )}
    </section>
  );
};

export default StudentNotesList;
