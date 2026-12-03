"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Eye,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type Status = "draft" | "published" | "unpublished";
type Attachment = { id: string; fileName: string; fileSize: number; mimeType: string };
type Statement = {
  id: string;
  missionNumber: string;
  title: string;
  track: string;
  shortDescription: string;
  problemStatement: string;
  background: string;
  objectives: string;
  requirements: string;
  constraints: string;
  deliverables: string;
  mapX: number | null;
  mapY: number | null;
  status: Status;
  position: number;
  submissionCount: number;
  attachments: Attachment[];
};

type FormState = Omit<Statement, "id" | "position" | "submissionCount" | "attachments">;
type TextFieldName = "missionNumber" | "title" | "track" | "shortDescription" | "problemStatement" | "background" | "objectives" | "requirements" | "constraints" | "deliverables";

const emptyForm: FormState = {
  missionNumber: "",
  title: "",
  track: "",
  shortDescription: "",
  problemStatement: "",
  background: "",
  objectives: "",
  requirements: "",
  constraints: "",
  deliverables: "",
  mapX: null,
  mapY: null,
  status: "draft",
};

const fields: Array<{ name: TextFieldName; label: string; required?: boolean; hint?: string }> = [
  { name: "missionNumber", label: "Mission number", required: true, hint: "Example: 01, 02, A1" },
  { name: "title", label: "Mission title", required: true },
  { name: "track", label: "Track / category", required: true },
  { name: "shortDescription", label: "Short description", required: true },
  { name: "problemStatement", label: "Complete problem statement", required: true },
  { name: "background", label: "Background" },
  { name: "objectives", label: "Objectives" },
  { name: "requirements", label: "Requirements" },
  { name: "constraints", label: "Constraints" },
  { name: "deliverables", label: "Expected deliverables" },
];

const statusLabel: Record<Status, string> = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
};

export default function ProblemStatementsManager() {
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState(false);

  const loadStatements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/problem-statements", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load problem statements.");
      setStatements(data.statements || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load problem statements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatements();
  }, [loadStatements]);

  const notify = (message: string, isError = false) => {
    if (isError) setError(message);
    else {
      setError(null);
      setNotice(message);
      window.setTimeout(() => setNotice((current) => current === message ? null : current), 4000);
    }
  };

  const startNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setPendingFiles([]);
    setPreview(false);
    setError(null);
    setNotice(null);
  };

  const startEdit = (statement: Statement) => {
    setEditingId(statement.id);
    setForm({
      missionNumber: statement.missionNumber,
      title: statement.title,
      track: statement.track,
      shortDescription: statement.shortDescription,
      problemStatement: statement.problemStatement,
      background: statement.background,
      objectives: statement.objectives,
      requirements: statement.requirements,
      constraints: statement.constraints,
      deliverables: statement.deliverables,
      mapX: statement.mapX,
      mapY: statement.mapY,
      status: statement.status,
    });
    setPendingFiles([]);
    setPreview(false);
    setError(null);
    setNotice(null);
  };

  const uploadFiles = async (statementId: string, files: File[]) => {
    if (!files.length) return;
    if (files.length > 5) throw new Error("Choose no more than five documents per upload.");
    const body = new FormData();
    files.forEach((file) => body.append("files", file));
    const response = await fetch(`/api/admin/problem-statements/${encodeURIComponent(statementId)}/attachments`, {
      method: "POST",
      body,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not upload the documents.");
  };

  const save = async (status: Status) => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(
        editingId ? `/api/admin/problem-statements/${encodeURIComponent(editingId)}` : "/api/admin/problem-statements",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, status }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this mission.");
      const statementId = editingId || data.id;
      setEditingId(statementId);
      setForm((current) => ({ ...current, status }));
      if (pendingFiles.length) {
        await uploadFiles(statementId, pendingFiles);
        setPendingFiles([]);
      }
      await loadStatements();
      notify(status === "published" ? "Mission published." : status === "unpublished" ? "Mission unpublished." : "Draft saved.");
    } catch (saveError) {
      notify(saveError instanceof Error ? saveError.message : "Could not save this mission.", true);
    } finally {
      setSaving(false);
    }
  };

  const setStatementStatus = async (statement: Statement, status: Status) => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/problem-statements/${encodeURIComponent(statement.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...statement, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update mission status.");
      await loadStatements();
      notify(status === "published" ? "Mission published." : "Mission unpublished.");
    } catch (statusError) {
      notify(statusError instanceof Error ? statusError.message : "Could not update mission status.", true);
    } finally {
      setSaving(false);
    }
  };

  const deleteStatement = async (statement: Statement) => {
    if (!window.confirm(`Delete Mission ${statement.missionNumber}: ${statement.title}? This also removes its attachments.`)) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/problem-statements/${encodeURIComponent(statement.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this mission.");
      if (editingId === statement.id) startNew();
      await loadStatements();
      notify("Mission deleted.");
    } catch (deleteError) {
      notify(deleteError instanceof Error ? deleteError.message : "Could not delete this mission.", true);
    } finally {
      setSaving(false);
    }
  };

  const moveStatement = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= statements.length) return;
    const reordered = [...statements];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setStatements(reordered);
    const response = await fetch("/api/admin/problem-statements/reorder", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: reordered.map((statement) => statement.id) }),
    });
    const data = await response.json();
    if (!response.ok) {
      await loadStatements();
      notify(data.error || "Could not reorder missions.", true);
    } else {
      notify("Mission order updated.");
    }
  };

  const deleteAttachment = async (attachment: Attachment) => {
    if (!editingId || !window.confirm(`Remove ${attachment.fileName}?`)) return;
    const response = await fetch(
      `/api/admin/problem-statements/${encodeURIComponent(editingId)}/attachments?attachmentId=${encodeURIComponent(attachment.id)}`,
      { method: "DELETE" }
    );
    const data = await response.json();
    if (!response.ok) notify(data.error || "Could not remove this attachment.", true);
    else {
      await loadStatements();
      notify("Attachment removed.");
    }
  };

  const currentAttachments = statements.find((statement) => statement.id === editingId)?.attachments || [];
  const fieldClass = "w-full rounded-sm border border-[#d8c8d8] bg-white px-3 py-2.5 text-sm text-[#24152d] placeholder:text-[#9b8aa0] focus:border-[#df6fa2] focus:outline-none focus:ring-2 focus:ring-[#df6fa2]/20";

  return (
    <section className="space-y-6" aria-labelledby="problem-statements-admin-heading">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e5d8e8] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#bd5d91]">Challenge operations</p>
          <h2 id="problem-statements-admin-heading" className="mt-1 text-2xl font-bold tracking-tight text-[#261430]">Mission Management</h2>
          <p className="mt-1 text-xs text-[#76697b]">Draft and publish official Blueprints’27 problem statements.</p>
        </div>
        <button onClick={startNew} className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#261430] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#472251]">
          <Plus className="h-4 w-4" /> New mission
        </button>
      </div>

      {(error || notice) && (
        <div role={error ? "alert" : "status"} className={`border px-3 py-2 text-xs ${error ? "border-red-300 bg-red-50 text-red-800" : "border-[#f2b6c7] bg-[#fff7f7] text-[#5f2944]"}`}>
          {error || notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
        <div className="space-y-3">
          {loading ? (
            <div className="border border-[#e5d8e8] bg-white p-10 text-center text-xs text-[#76697b]"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading mission records…</div>
          ) : statements.length ? statements.map((statement, index) => (
            <article key={statement.id} className={`border bg-white p-4 sm:p-5 ${editingId === statement.id ? "border-[#d9689c] shadow-[0_10px_28px_rgba(112,42,87,0.08)]" : "border-[#e5d8e8]"}`}>
              <div className="flex items-start gap-3">
                <div className="flex shrink-0 flex-col gap-1 pt-1">
                  <button disabled={index === 0 || saving} aria-label={`Move Mission ${statement.missionNumber} up`} onClick={() => void moveStatement(index, -1)} className="rounded border border-[#e5d8e8] p-1 text-[#66566e] disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button disabled={index === statements.length - 1 || saving} aria-label={`Move Mission ${statement.missionNumber} down`} onClick={() => void moveStatement(index, 1)} className="rounded border border-[#e5d8e8] p-1 text-[#66566e] disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ad5684]">Mission {statement.missionNumber}</span>
                    <span className={`rounded px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${statement.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-[#f2ecf4] text-[#68566f]"}`}>{statusLabel[statement.status]}</span>
                  </div>
                  <h3 className="mt-1 truncate text-base font-bold text-[#261430]">{statement.title}</h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#8a788f]">{statement.track} · {statement.attachments.length} attachment{statement.attachments.length === 1 ? "" : "s"} · {statement.submissionCount} submissions</p>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#76697b]">{statement.shortDescription}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button onClick={() => startEdit(statement)} className="border border-[#d8c8d8] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#34243c] hover:border-[#cf6495]">Edit</button>
                    {statement.status === "published" ? (
                      <button onClick={() => void setStatementStatus(statement, "unpublished")} disabled={saving} className="border border-[#d8c8d8] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#34243c] disabled:opacity-50">Unpublish</button>
                    ) : (
                      <button onClick={() => void setStatementStatus(statement, "published")} disabled={saving} className="border border-[#d8c8d8] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#34243c] disabled:opacity-50">Publish</button>
                    )}
                    {statement.status === "published" && <a href={`/problem-statements/${encodeURIComponent(statement.id)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 border border-[#d8c8d8] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#34243c]">View <ArrowUpRight className="h-3 w-3" /></a>}
                    <button onClick={() => void deleteStatement(statement)} disabled={saving} className="inline-flex items-center gap-1 border border-red-200 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-red-800 disabled:opacity-50"><Trash2 className="h-3 w-3" /> Delete</button>
                  </div>
                </div>
              </div>
            </article>
          )) : (
            <div className="border border-dashed border-[#d9c8dc] bg-white/80 px-5 py-10 text-center">
              <FileText className="mx-auto h-6 w-6 text-[#bb7197]" />
              <h3 className="mt-3 text-sm font-bold text-[#35223d]">No mission records yet</h3>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-[#76697b]">Add the official challenge brief when it is ready. Nothing is published until you choose Publish.</p>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <form onSubmit={(event) => { event.preventDefault(); void save(form.status); }} className="space-y-4 border border-[#e5d8e8] bg-[#fffdfd] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#eee3ef] pb-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#ad5684]">{editingId ? "Mission editor" : "New briefing"}</p>
                <h3 className="mt-1 text-base font-bold text-[#261430]">{editingId ? `Mission ${form.missionNumber || ""}` : "Create mission"}</h3>
              </div>
              {editingId && <button type="button" onClick={startNew} aria-label="Close editor" className="rounded border border-[#e5d8e8] p-1.5 text-[#76697b]"><X className="h-4 w-4" /></button>}
            </div>

            <div className="space-y-2 border-b border-[#eee3ef] pb-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#55445d]">Map location</p>
                  <p className="mt-1 text-[10px] leading-4 text-[#8c7b91]">Select a point on the existing city map.</p>
                </div>
                {form.mapX !== null && form.mapY !== null && (
                  <button type="button" onClick={() => setForm((current) => ({ ...current, mapX: null, mapY: null }))} className="text-[9px] font-bold uppercase tracking-wider text-[#9a5377] underline underline-offset-2">Clear point</button>
                )}
              </div>
              <button
                type="button"
                aria-label="Choose mission location on map"
                className="admin-mission-map-picker"
                style={{ backgroundImage: "url('/images/blueprints27-mission-map.png')" }}
                onKeyDown={(event) => {
                  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
                  event.preventDefault();
                  setForm((current) => {
                    const x = current.mapX ?? 50;
                    const y = current.mapY ?? 50;
                    return {
                      ...current,
                      mapX: Math.max(0, Math.min(100, x + (event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0))),
                      mapY: Math.max(0, Math.min(100, y + (event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0))),
                    };
                  });
                }}
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const keyboardClick = event.detail === 0;
                  const mapX = keyboardClick ? 50 : Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
                  const mapY = keyboardClick ? 50 : Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
                  setForm((current) => ({ ...current, mapX: Math.round(mapX * 10) / 10, mapY: Math.round(mapY * 10) / 10 }));
                }}
              >
                {form.mapX !== null && form.mapY !== null && (
                  <span className="admin-mission-map-pin" style={{ left: `${form.mapX}%`, top: `${form.mapY}%` }} aria-hidden="true"><span /></span>
                )}
              </button>
              <p className="font-mono text-[9px] uppercase tracking-wider text-[#8c7b91]">
                {form.mapX !== null && form.mapY !== null ? `X ${form.mapX}% · Y ${form.mapY}%` : "No map point assigned"}
              </p>
            </div>

            {fields.map((field) => (
              <label key={field.name} className="block space-y-1.5">
                <span className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#55445d]">
                  {field.label}{field.required && <span className="text-[#c65081]">Required</span>}
                </span>
                {field.hint && <span className="block text-[10px] text-[#8c7b91]">{field.hint}</span>}
                {field.name === "shortDescription" || field.name === "problemStatement" || ["background", "objectives", "requirements", "constraints", "deliverables"].includes(field.name) ? (
                  <textarea required={field.required} rows={field.name === "shortDescription" ? 3 : field.name === "problemStatement" ? 6 : 4} className={fieldClass} value={form[field.name]} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} />
                ) : (
                  <input required={field.required} maxLength={field.name === "missionNumber" ? 32 : field.name === "title" ? 180 : 100} className={fieldClass} value={form[field.name]} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} />
                )}
              </label>
            ))}

            <div className="space-y-3 border-t border-[#eee3ef] pt-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#55445d]">Reference documents</p>
                <p className="mt-1 text-[10px] leading-4 text-[#8c7b91]">PDF, DOC or DOCX · up to 10 MB each · maximum 10 per mission</p>
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#d9c8dc] bg-white px-3 py-3 text-xs font-semibold text-[#55445d] hover:border-[#cf6495]">
                <Upload className="h-4 w-4" /> Choose documents
                <input type="file" multiple accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  if (files.length > 5) {
                    notify("Choose no more than five documents per upload.", true);
                    event.target.value = "";
                    return;
                  }
                  if (!editingId) setPendingFiles((current) => [...current, ...files].slice(0, 5));
                  else void uploadFiles(editingId, files).then(() => loadStatements()).then(() => notify("Documents uploaded.")).catch((uploadError) => notify(uploadError instanceof Error ? uploadError.message : "Upload failed.", true));
                  event.target.value = "";
                }} />
              </label>
              {pendingFiles.length > 0 && <p className="text-[10px] text-[#76697b]">{pendingFiles.length} file{pendingFiles.length === 1 ? "" : "s"} will upload after saving this mission.</p>}
              {currentAttachments.length > 0 && <ul className="space-y-2">{currentAttachments.map((attachment) => (
                <li key={attachment.id} className="flex min-w-0 items-center justify-between gap-2 border border-[#eee3ef] bg-white px-3 py-2">
                  <a href={`/api/admin/problem-statements/${encodeURIComponent(editingId || "")}/attachments/${encodeURIComponent(attachment.id)}`} className="min-w-0 truncate text-xs font-medium text-[#3b2b43] underline decoration-[#d995b0] underline-offset-2">{attachment.fileName} <span className="font-mono text-[9px] text-[#8c7b91]">({(attachment.fileSize / 1024).toFixed(0)} KB)</span></a>
                  <button type="button" onClick={() => void deleteAttachment(attachment)} aria-label={`Remove ${attachment.fileName}`} className="shrink-0 p-1 text-red-800"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}</ul>}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[#eee3ef] pt-4">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 bg-[#261430] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white disabled:opacity-50">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save {form.status === "published" ? "changes" : "draft"}
              </button>
              <button type="button" disabled={saving} onClick={() => void save("draft")} className="border border-[#d8c8d8] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#34243c] disabled:opacity-50">Save draft</button>
              <button type="button" disabled={saving} onClick={() => void save("published")} className="border border-[#d9689c] bg-[#fff7f8] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#8e315b] disabled:opacity-50">Save & publish</button>
              <button type="button" onClick={() => setPreview((value) => !value)} className="inline-flex items-center gap-1.5 border border-[#d8c8d8] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#34243c]"><Eye className="h-3.5 w-3.5" /> {preview ? "Hide preview" : "Preview"}</button>
            </div>

            {preview && (
              <div className="mission-card border border-[#352043] p-4 text-white">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#ffad8d]">Mission {form.missionNumber || "—"} · {form.track || "Track"}</div>
                <h4 className="mt-2 text-lg font-bold">{form.title || "Mission title"}</h4>
                <p className="mt-2 text-xs leading-5 text-white/70">{form.shortDescription || "Short description preview"}</p>
                <div className="mt-4 border-t border-white/15 pt-3">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#ffad8d]">Complete problem statement</p>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/85">{form.problemStatement || "The complete official statement will appear here."}</p>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
