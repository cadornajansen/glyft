import { FileText } from "lucide-react";
import type { Project } from "../../../types";
import { ProjectListItem } from "./ProjectListItem";

interface ProjectListProps {
  projects: Project[];
  activeProjectId: string | null;
  onCreate(): void;
  onOpen(projectId: string): void;
  onRename(projectId: string, name: string): Promise<void>;
  onDuplicate(projectId: string): Promise<void>;
  onDelete(projectId: string): Promise<void>;
}

export function ProjectList(props: ProjectListProps) {
  if (props.projects.length === 0) return <div className="rounded border border-dashed border-[#222] bg-[#1a1a1a]/10 px-4 py-8 text-center"><FileText className="mx-auto mb-2 text-[#555]" size={24} /><p className="text-xs font-medium text-[#707070]">No assets created yet.</p><button type="button" onClick={props.onCreate} className="mt-3 cursor-pointer text-xs font-semibold text-white hover:underline">Create your first project →</button></div>;
  return <div className="space-y-2">{props.projects.map((project) => <ProjectListItem key={project.id} project={project} isActive={props.activeProjectId === project.id} onOpen={props.onOpen} onRename={props.onRename} onDuplicate={props.onDuplicate} onDelete={props.onDelete} />)}</div>;
}
