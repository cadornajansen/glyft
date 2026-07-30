import { Layout, LoaderCircle } from "lucide-react";
import type { ReadyMadeTemplate } from "../catalog/catalog";
export function TemplateCard({ template, loading, onInstall }: { template: ReadyMadeTemplate; loading: boolean; onInstall(): void }) {
  return <button type="button" disabled={loading} onClick={onInstall} className="group flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-[#161616] disabled:cursor-wait disabled:opacity-60">
    {template.preview ? <img src={template.preview} alt="" className="h-9 w-14 shrink-0 rounded border border-[#2a2a2a] object-cover" /> : <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded border border-[#2a2a2a] bg-[#151515] text-[#555]"><Layout size={14} /></span>}
    <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-white">{template.name}</span><span className="mt-0.5 block text-[9px] text-[#707070]">{template.width} × {template.height} px · {template.category}</span></span>{loading && <LoaderCircle size={12} className="shrink-0 animate-spin text-[#888]" />}
  </button>;
}
