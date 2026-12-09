import React from 'react';
import { Film } from 'lucide-react';
import { APP_BRAND_NAME, BrandLogoMark } from './BrandLogo';

export type StudioTab = 'studio' | 'director' | 'templates' | 'projects' | 'billing';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'director', label: 'AI Director' },
  { id: 'templates', label: 'Templates' },
  { id: 'projects', label: 'Projects' },
  { id: 'billing', label: 'Billing' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenExport,
}) => {
  return (
    <div className="border-b border-slate-800/80 bg-[#0b0d12] shrink-0">
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="inline-flex items-center gap-2.5 text-base sm:text-lg font-display font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
        >
          <BrandLogoMark size={24} />
          <span>{APP_BRAND_NAME}</span>
        </button>

        {/* Zone 2: Clean text navigation links (Desktop 3-zone header) */}
        <nav aria-label="Workspace navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded ${
                  isActive ? 'text-slate-50' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Film className="w-4 h-4" aria-hidden="true" />
            <span>Export Video</span>
          </button>
        </div>
      </header>

      {/* Mobile navigation sub-bar so links never clip at 390px */}
      <nav
        aria-label="Mobile workspace navigation"
        className="flex md:hidden items-center justify-around border-t border-slate-800/70 px-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'text-slate-50' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-1 bottom-0 h-0.5 bg-blue-500" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
