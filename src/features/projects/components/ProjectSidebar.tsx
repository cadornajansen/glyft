import { FileUp, Folder, Layout, Monitor, Plus, Smartphone, BookOpen, Image as ImageIcon, type LucideIcon } from "lucide-react";
import type { Project } from "../../../types";
import { ProjectList } from "./ProjectList";

interface Preset { name: string; width: number; height: number; category: string; icon: LucideIcon }
export const STARTER_PRESETS: Preset[] = [
  { name: "Open Graph (OG) Image", width: 1200, height: 630, category: "Web", icon: Folder },
  { name: "Hero Banner (Standard)", width: 1200, height: 480, category: "Web", icon: Monitor },
  { name: "Blog Cover", width: 1000, height: 500, category: "Web", icon: BookOpen },
  { name: "Product Card UI", width: 600, height: 600, category: "Commerce", icon: Layout },
  { name: "Social Post (Square)", width: 1080, height: 1080, category: "Social", icon: Smartphone },
  { name: "App Icon / Favicon", width: 512, height: 512, category: "App", icon: ImageIcon },
];

interface Props {
  projects: Project[]; activeProjectId: string | null; isImporting: boolean;
  onCreate(name: string, width: number, height: number): void; onOpen(id: string): void;
  onRename(id: string, name: string): Promise<void>; onDuplicate(id: string): Promise<void>; onDelete(id: string): Promise<void>;
  onImport(): void;
}
export function ProjectSidebar(props: Props) {
  const createDefault = () => props.onCreate("Untitled Graphic", 1200, 630);
  return <div className="space-y-3">
    <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-[#555]">Local Storage</span><button id="btn-new-project" type="button" onClick={createDefault} className="flex cursor-pointer items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-bold text-black">New Asset <Plus size={12} /></button></div>
    <div className="flex justify-end"><button id="btn-import-template" type="button" disabled={props.isImporting} onClick={props.onImport} className="flex h-6 items-center gap-1.5 rounded border border-[#2d2d2d] bg-[#151515] px-2 text-[9px] font-semibold text-[#8d8d8d]"><FileUp size={11} />Import .glyft</button></div>
    <ProjectList projects={props.projects} activeProjectId={props.activeProjectId} onCreate={createDefault} onOpen={props.onOpen} onRename={props.onRename} onDuplicate={props.onDuplicate} onDelete={props.onDelete} />
  </div>;
}

export function StarterPresetGrid({ onCreate }: { onCreate(name: string, width: number, height: number): void }) {
  return <div className="grid grid-cols-1 gap-2">{STARTER_PRESETS.map((preset) => {
    const Icon = preset.icon;
    return <button key={preset.name} id={`preset-${preset.name.replace(/\s+/g, "-").toLowerCase()}`} type="button" onClick={() => onCreate(preset.name, preset.width, preset.height)} className="group flex cursor-pointer items-center rounded-lg border border-transparent p-2.5 text-left transition-all hover:bg-[#161616]/70"><div className="mr-3 rounded border border-white/5 bg-[#1a1a1a] p-2 text-[#707070]"><Icon size={14} /></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold text-white">{preset.name}</div><div className="mt-0.5 text-[10px] text-[#707070]">{preset.width} × {preset.height} px · {preset.category}</div></div></button>;
  })}</div>;
}
