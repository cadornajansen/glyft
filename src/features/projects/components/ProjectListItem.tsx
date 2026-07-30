import { useState, type MouseEvent } from "react";
import { Copy, Trash2 } from "lucide-react";
import type { Project } from "../../../types";

interface ProjectListItemProps {
  project: Project;
  isActive: boolean;
  onOpen(projectId: string): void;
  onRename(projectId: string, name: string): Promise<void>;
  onDuplicate(projectId: string): Promise<void>;
  onDelete(projectId: string): Promise<void>;
}

export function ProjectListItem({ project, isActive, onOpen, onRename, onDuplicate, onDelete }: ProjectListItemProps) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(project.name);
  const stop = (event: MouseEvent) => event.stopPropagation();

  return <div
    id={`project-card-${project.id}`}
    data-deleting={deleting ? "true" : undefined}
    onClick={() => !deleting && onOpen(project.id)}
    className={`group relative flex cursor-pointer flex-col rounded-lg border p-3 transition-all ${isActive ? "border-white/10 bg-[#141414] shadow-md" : "border-transparent bg-transparent hover:bg-[#1a1a1a]/30"}`}
  >
    {deleting ? <div className="flex flex-col gap-2 py-1" onClick={stop}>
      <span className="text-xs font-semibold text-red-400">Delete this project?</span>
      <span className="text-[10px] leading-relaxed text-[#707070]">This action is irreversible and cannot be undone.</span>
      <div className="mt-1 flex gap-2">
        <button id={`confirm-del-${project.id}`} type="button" onClick={async () => { await onDelete(project.id); setDeleting(false); }} className="cursor-pointer rounded bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white">Delete</button>
        <button id={`cancel-del-${project.id}`} type="button" onClick={() => setDeleting(false)} className="cursor-pointer rounded border border-[#333] bg-[#1a1a1a]/80 px-2.5 py-1 text-[10px] font-semibold text-[#707070]">Cancel</button>
      </div>
    </div> : <>
      <div className="flex items-start justify-between">
        {editing ? <input id={`rename-input-${project.id}`} value={name} autoFocus onClick={stop} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter" && name.trim()) void onRename(project.id, name.trim()).then(() => setEditing(false));
          if (event.key === "Escape") setEditing(false);
        }} className="w-[70%] rounded border border-[#333] bg-[#1a1a1a] px-1.5 py-0.5 text-xs font-semibold text-white" /> :
          <span onDoubleClick={(event) => { stop(event); setEditing(true); }} className="truncate pr-6 text-xs font-semibold text-white">{project.name}</span>}
        <div className="project-card-actions absolute right-2 top-2.5 flex items-center gap-1 rounded border border-white/5 bg-[#0a0a0a]/95 py-0.5 pl-2 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          <button id={`btn-dup-${project.id}`} type="button" title="Duplicate project" onClick={(event) => { stop(event); void onDuplicate(project.id); }} className="rounded p-1 text-[#707070]"><Copy size={12} /></button>
          <button id={`btn-rename-${project.id}`} type="button" title="Rename" onClick={(event) => { stop(event); setEditing(true); }} className="rounded p-1 font-mono text-[9px] text-[#707070]">RENAME</button>
          <button id={`btn-del-${project.id}`} type="button" title="Delete" onClick={(event) => { stop(event); setDeleting(true); }} className="rounded p-1 text-[#707070]"><Trash2 size={12} /></button>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-[#707070]"><span>{project.width} × {project.height} px</span><span>{new Date(project.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div>
      {project.thumbnail && <div className="mt-2.5 aspect-[1.91/1] overflow-hidden rounded-md border border-[#222] bg-[#141414]"><img src={project.thumbnail} alt={project.name} referrerPolicy="no-referrer" className="h-full w-full object-cover opacity-60 transition-opacity group-hover:opacity-100" /></div>}
    </>}
  </div>;
}
