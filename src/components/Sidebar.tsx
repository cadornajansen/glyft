import { useRef, useState, type ChangeEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Folder, Sparkles, Upload } from "lucide-react";
import { useEditorStore } from "../features/editor/state/editorStore";
import { ProjectSidebar, StarterPresetGrid } from "../features/projects/components/ProjectSidebar";
import { useProjectActions } from "../features/projects/hooks/useProjectActions";
import { useProjectImport } from "../features/projects/hooks/useProjectImport";
import { TemplateBrowser } from "../features/templates/components/TemplateBrowser";
import { READY_MADE_TEMPLATES } from "../features/templates/catalog/catalog";
import { useTemplateImport } from "../features/templates/hooks/useTemplateImport";
import type { CanvasDocumentWarning } from "../features/editor/canvas/CanvasDocumentValidator";
import type { SessionActionResult } from "../features/projects/session/projectSessionTypes";

interface SidebarProps {
  onLoadProject(id: string): Promise<SessionActionResult>;
  onDeleteProject(id: string): Promise<SessionActionResult>;
  onAddImage(url: string, position?: { x: number; y: number }): void;
  onAddSVG(svg: string, position?: { x: number; y: number }): void;
}

function showError(error: unknown) { window.alert(error instanceof Error ? error.message : "Template operation failed."); }
function showWarnings(warnings: CanvasDocumentWarning[]) {
  if (warnings.length) window.alert(warnings.length === 1 ? "Template imported with one damaged element skipped." : `Template imported with ${warnings.length} damaged elements skipped.`);
}

export function Sidebar({ onLoadProject, onDeleteProject, onAddImage, onAddSVG }: SidebarProps) {
  const { currentProjectId, activeTab, setActiveTab, isLeftSidebarOpen, setLeftSidebarOpen, lastAutosaveAt, setCurrentProject } = useEditorStore();
  const templateInputRef = useRef<HTMLInputElement>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);
  const [loadingTemplateId, setLoadingTemplateId] = useState<string | null>(null);
  const actions = useProjectActions({ activeProjectId: currentProjectId, refreshSignal: lastAutosaveAt, loadProject: onLoadProject, deleteActiveProject: onDeleteProject, onActiveProjectUpdated: setCurrentProject });
  const persistCandidate = useProjectImport({ refreshProjects: actions.refreshProjects, loadProject: onLoadProject });
  const templateImport = useTemplateImport({ onCandidate: persistCandidate, onWarnings: showWarnings, onError: showError });
  const importFile = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void templateImport.importFile(file); };
  const installTemplate = async (template: (typeof READY_MADE_TEMPLATES)[number]) => { if (loadingTemplateId) return; setLoadingTemplateId(template.id); await templateImport.importPackage(template.package); setLoadingTemplateId(null); };
  const importAsset = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    const reader = new FileReader();
    reader.onload = (loadEvent) => { const result = loadEvent.target?.result; if (typeof result === "string") file.type.includes("svg") ? onAddSVG(result) : onAddImage(result); };
    if (file.type.includes("svg")) reader.readAsText(file); else reader.readAsDataURL(file);
  };
  if (!isLeftSidebarOpen) return <button id="sidebar-trigger-open" type="button" onClick={() => setLeftSidebarOpen(true)} className="fixed left-4 top-20 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950/90 text-zinc-400 shadow-xl"><ChevronRight size={18} /></button>;
  return <div id="left-sidebar" className="z-30 flex h-full w-80 flex-col border-r border-[#222] bg-[#0a0a0a]">
    <div className="flex items-center gap-1.5 border-b border-[#222] bg-[#0a0a0a] p-2">
      <div className="relative flex-1"><button id="tab-projects" type="button" onClick={() => setActiveTab("projects")} className={`relative z-10 flex w-full items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold ${activeTab === "projects" ? "text-white" : "text-[#707070]"}`}><Folder size={13} /><span>Projects</span></button>{activeTab === "projects" && <motion.div layoutId="active-tab" className="absolute inset-0 rounded-md border border-white/5 bg-[#161616]" />}</div>
      <div className="relative flex-1"><button id="tab-assets" type="button" onClick={() => setActiveTab("assets")} className={`relative z-10 flex w-full items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold ${activeTab === "assets" ? "text-white" : "text-[#707070]"}`}><Sparkles size={13} /><span>Templates</span></button>{activeTab === "assets" && <motion.div layoutId="active-tab" className="absolute inset-0 rounded-md border border-white/5 bg-[#161616]" />}</div>
      <button id="sidebar-trigger-close" type="button" onClick={() => setLeftSidebarOpen(false)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#707070]"><ChevronLeft size={16} /></button>
    </div>
    <div className="relative flex-1 overflow-y-auto p-4 scrollbar-none"><AnimatePresence mode="wait">{activeTab === "projects" ? <motion.div key="projects-panel" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.15, ease: "easeOut" }} className="space-y-3"><ProjectSidebar projects={actions.projects} activeProjectId={currentProjectId} isImporting={templateImport.isImporting} onCreate={(name, width, height) => void actions.createProject(name, width, height)} onOpen={(id) => void actions.openProject(id)} onRename={actions.rename} onDuplicate={actions.duplicate} onDelete={actions.remove} onImport={() => templateInputRef.current?.click()} /></motion.div> : <motion.div key="assets-panel" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.15, ease: "easeOut" }} className="space-y-6"><div className="space-y-3"><span className="text-[10px] font-bold uppercase tracking-widest text-[#555]">Starter Presets</span><StarterPresetGrid onCreate={(name, width, height) => void actions.createProject(name, width, height)} /></div><TemplateBrowser isImporting={templateImport.isImporting} loadingTemplateId={loadingTemplateId} onImport={() => templateInputRef.current?.click()} onInstall={(template) => void installTemplate(template)} /><div className="space-y-3"><span className="text-[10px] font-bold uppercase tracking-widest text-[#555]">Import Assets</span><div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files?.[0]; if (file) { const transfer = new DataTransfer(); transfer.items.add(file); if (assetInputRef.current) { assetInputRef.current.files = transfer.files; assetInputRef.current.dispatchEvent(new Event("change", { bubbles: true })); } } }} onClick={() => assetInputRef.current?.click()} className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#222] bg-[#1a1a1a]/10 px-4 py-6 text-center"><Upload className="mb-2 text-[#555]" size={24} /><span className="text-xs font-semibold text-[#a1a1a1]">Drag & Drop Image</span><span className="mt-1 text-[10px] text-[#707070]">PNG, JPG, SVG, or WebP</span><input ref={assetInputRef} type="file" accept="image/png, image/jpeg, image/svg+xml, image/webp" onChange={importAsset} className="hidden" /></div></div></motion.div>}</AnimatePresence></div>
    <input ref={templateInputRef} type="file" accept=".glyft,application/vnd.glyft.template+json,application/json" onChange={importFile} className="hidden" />
  </div>;
}
