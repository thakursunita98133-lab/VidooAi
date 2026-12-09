import React from 'react';
import { ArrowRight } from 'lucide-react';
import { STUDIO_TEMPLATES, type StudioTemplate } from '../data/demoProject';

interface TemplatesViewProps {
  onUseTemplate: (template: StudioTemplate) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({ onUseTemplate }) => {
  return (
    <div className="max-w-5xl mx-auto w-full py-8 px-4">
      <div className="mb-6">
        <h1 className="text-2xl font-display font-bold text-slate-50 tracking-tight">
          Video Formats & Templates
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Start with a structured pacing preset and extend your video for as many chapters as you need.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {STUDIO_TEMPLATES.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-[#11151e] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
          >
            <div>
              <div className="text-xs text-slate-400 mb-1.5">
                {tpl.category} · {tpl.language} · {tpl.recommendedScenes} initial scenes
              </div>
              <h2 className="text-lg font-display font-semibold text-slate-100">
                {tpl.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                {tpl.description}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800/70 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 truncate">{tpl.style}</span>
              <button
                type="button"
                onClick={() => onUseTemplate(tpl)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open in Director</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
