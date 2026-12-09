import React from 'react';
import { FolderOpen, KeyRound, Plus, Trash2 } from 'lucide-react';
import type { VideoProject } from '../types/video';
import { formatTimecode, getTotalDuration } from '../utils/videoTimeline';

interface ProjectsViewProps {
  projects: VideoProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateBlankProject: () => void;
  onDeleteProject: (id: string) => void;
  onOpenDeveloperAccess: () => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateBlankProject,
  onDeleteProject,
  onOpenDeveloperAccess,
}) => {
  return (
    <div className="max-w-5xl mx-auto w-full py-8 px-4">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-50 tracking-tight">
            Saved Video Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            All timelines and generated voiceovers are saved locally in your browser.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenDeveloperAccess}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#11151e] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Developer Access</span>
          </button>

          <button
            type="button"
            onClick={onCreateBlankProject}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Blank Project</span>
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-800/80 bg-[#11151e] border border-slate-800/80 rounded-xl overflow-hidden">
        {projects.map((proj) => {
          const totalSec = getTotalDuration(proj.scenes);
          const isCurrent = proj.id === activeProjectId;
          return (
            <div
              key={proj.id}
              className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#151a26] transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-display font-semibold text-slate-100 truncate">
                    {proj.title}
                  </h2>
                  {isCurrent && (
                    <span className="text-xs font-medium text-blue-400 whitespace-nowrap">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-400 font-mono-tabular">
                  {proj.scenes.length} scenes · {formatTimecode(totalSec)} · {proj.aspectRatio} · {proj.language}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectProject(proj.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open in Studio</span>
                </button>

                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Delete project ${proj.title}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
