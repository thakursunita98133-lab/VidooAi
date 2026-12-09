import React, { useRef, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import type { BillingSummary } from '../types/billing';
import type { VideoProject } from '../types/video';
import { getMaxExportQuality } from '../utils/billingRules';
import { exportProjectToWebm, type ExportProgress } from '../utils/videoExporter';
import { formatTimecode, getTotalDuration } from '../utils/videoTimeline';

interface ExportModalProps {
  project: VideoProject;
  billingSummary: BillingSummary;
  ownerToken: string | null;
  onClose: () => void;
  onBillingUpdated: (summary: BillingSummary) => void;
  onRequireSubscription: (reason: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  billingSummary,
  ownerToken,
  onClose,
  onBillingUpdated,
  onRequireSubscription,
}) => {
  const maxQuality = getMaxExportQuality(billingSummary.planId);
  const [quality, setQuality] = useState<'720p' | '1080p'>(maxQuality);
  const [fps, setFps] = useState<24 | 30>(30);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const totalSec = getTotalDuration(project.scenes);

  const handleStartExport = async () => {
    setError(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    if (quality === '1080p' && maxQuality === '720p') {
      onClose();
      onRequireSubscription('1080p Full HD export requires Pro Creator or Studio Unlimited.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setProgress({
      percent: 0,
      currentSec: 0,
      totalSec,
      currentSceneTitle: project.scenes[0]?.title ?? '',
    });

    try {
      const headers: Record<string, string> = {};
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }
      const quotaRes = await fetch('/api/billing/consume-export', {
        method: 'POST',
        headers,
      });
      const quotaData = await quotaRes.json();
      if (quotaRes.status === 402 || quotaData.code === 'SUBSCRIPTION_REQUIRED') {
        if (quotaData.summary) {
          onBillingUpdated(quotaData.summary);
        }
        setIsExporting(false);
        onClose();
        onRequireSubscription(
          quotaData.error || 'Free video limit reached. Upgrade to continue exporting.'
        );
        return;
      }
      if (!quotaRes.ok) {
        throw new Error(quotaData.error || 'Unable to verify export quota.');
      }
      if (quotaData.summary) {
        onBillingUpdated(quotaData.summary);
      }

      const blob = await exportProjectToWebm(project, {
        quality,
        fps,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (err: unknown) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Export failed.');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleCancel = () => {
    if (isExporting && abortRef.current) {
      abortRef.current.abort();
    }
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }
    onClose();
  };

  const safeFileName = `${project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'framecraft-video'}.webm`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#11151e] border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 id="export-modal-title" className="text-base font-display font-semibold text-slate-100">
            Export Full Video
          </h2>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close export dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-xs text-slate-400 font-mono-tabular">
            {project.scenes.length} scenes · Duration {formatTimecode(totalSec)} · {project.aspectRatio}
            {billingSummary.planId === 'free'
              ? ` · ${billingSummary.videosUsed}/${billingSummary.pricing.freeVideoLimit} free used`
              : ' · Unlimited Plan'}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="export-quality" className="block text-xs font-medium text-slate-400 mb-1">
                Resolution
              </label>
              <select
                id="export-quality"
                disabled={isExporting}
                value={quality}
                onChange={(e) => setQuality(e.target.value as '720p' | '1080p')}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="720p">720p HD</option>
                <option value="1080p">
                  1080p Full HD {maxQuality === '720p' ? '(Pro)' : ''}
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="export-fps" className="block text-xs font-medium text-slate-400 mb-1">
                Frame Rate
              </label>
              <select
                id="export-fps"
                disabled={isExporting}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as 24 | 30)}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value={30}>30 fps Smooth</option>
                <option value={24}>24 fps Cinema</option>
              </select>
            </div>
          </div>

          {progress && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-300 font-mono-tabular">
                <span className="truncate pr-2">
                  {isExporting ? `Rendering: ${progress.currentSceneTitle}` : 'Render complete'}
                </span>
                <span>{progress.percent}%</span>
              </div>
              <div className="h-2 w-full bg-[#0b0d12] rounded-full overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400 font-mono-tabular">
                {formatTimecode(progress.currentSec)} / {formatTimecode(progress.totalSec)}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              {isExporting ? 'Cancel Render' : 'Close'}
            </button>

            {downloadUrl ? (
              <a
                href={downloadUrl}
                download={safeFileName}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Video (.webm)</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleStartExport}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Rendering Video...</span>
                  </>
                ) : (
                  <span>Start Render</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
