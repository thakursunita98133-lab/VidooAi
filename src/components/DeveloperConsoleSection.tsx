import React, { useEffect, useState } from 'react';
import { Download, Lock, RotateCcw, Save, Terminal } from 'lucide-react';
import type { OwnerDeveloperOverview, PlanId } from '../types/billing';
import type { VoiceName } from '../types/video';

interface DeveloperConsoleSectionProps {
  ownerToken: string;
  overview: OwnerDeveloperOverview;
  onOverviewUpdated: (nextOverview: OwnerDeveloperOverview) => void;
  onLockOwner: () => void;
}

export const DeveloperConsoleSection: React.FC<DeveloperConsoleSectionProps> = ({
  ownerToken,
  overview,
  onOverviewUpdated,
  onLockOwner,
}) => {
  const [developerEmail, setDeveloperEmail] = useState(overview.developerConfig.developerEmail);
  const [maxScenesPerBatch, setMaxScenesPerBatch] = useState(
    overview.developerConfig.maxScenesPerBatch
  );
  const [defaultVoice, setDefaultVoice] = useState<VoiceName>(
    overview.developerConfig.defaultVoice
  );
  const [allowPublicDirector, setAllowPublicDirector] = useState(
    overview.developerConfig.allowPublicDirector
  );
  const [allowPublicExport, setAllowPublicExport] = useState(
    overview.developerConfig.allowPublicExport
  );

  const [savingConfig, setSavingConfig] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDeveloperEmail(overview.developerConfig.developerEmail);
    setMaxScenesPerBatch(overview.developerConfig.maxScenesPerBatch);
    setDefaultVoice(overview.developerConfig.defaultVoice);
    setAllowPublicDirector(overview.developerConfig.allowPublicDirector);
    setAllowPublicExport(overview.developerConfig.allowPublicExport);
  }, [overview.developerConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingConfig(true);
    try {
      const res = await fetch('/api/dev/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          developerEmail,
          maxScenesPerBatch: Number(maxScenesPerBatch),
          defaultVoice,
          allowPublicDirector,
          allowPublicExport,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save developer settings.');
      }
      onOverviewUpdated(data.overview);
      setNotice('Backend developer configuration updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save developer settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleQuotaOverride = async (patch: { planId?: PlanId; videosUsed?: number }) => {
    setError(null);
    setNotice(null);
    setSavingQuota(true);
    try {
      const res = await fetch('/api/dev/quota', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to override quota.');
      }
      onOverviewUpdated(data.overview);
      setNotice('Server quota and subscription state updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update quota.');
    } finally {
      setSavingQuota(false);
    }
  };

  const handleDownloadBackup = async () => {
    setError(null);
    setDownloadingBackup(true);
    try {
      const res = await fetch('/api/dev/backup', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to export backup.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `framecraft-backend-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('Sanitized backend backup downloaded (passcode hashes omitted).');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Backup download failed.');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const formatTimestamp = (ts: number) =>
    new Date(ts).toLocaleString('en-IN', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  return (
    <section
      aria-label="Backend developer console"
      className="bg-[#11151e] border border-slate-800/80 rounded-xl p-6 space-y-6"
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="text-lg font-display font-semibold text-slate-100">
              Backend Developer Console
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Owner-only runtime controls, quota overrides, audit history, and sanitized server backups.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={downloadingBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloadingBackup ? 'Exporting...' : 'Download Backup (.json)'}</span>
          </button>

          <button
            type="button"
            onClick={onLockOwner}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#0b0d12] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Session</span>
          </button>
        </div>
      </div>

      {/* Environment & Secret Safeguard Summary (Booleans Only — Zero Raw Secrets) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0b0d12] border border-slate-800 rounded-xl p-4 text-xs">
        <div>
          <span className="block text-slate-500">Gemini API Key</span>
          <span
            className={
              overview.envStatus.hasGeminiKey ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'
            }
          >
            {overview.envStatus.hasGeminiKey ? 'Configured on Server' : 'Missing in Env'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Admin Passcode Secret</span>
          <span className="text-slate-200 font-medium">
            {overview.envStatus.hasAdminPasscode ? 'ADMIN_PASSCODE Env' : 'Claimed Scrypt Hash'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Store Path Isolation</span>
          <span className="text-slate-200 font-medium">
            {overview.envStatus.storeConfined ? 'Confined (data/)' : 'Unverified'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Node Runtime</span>
          <span className="text-slate-200 font-mono-tabular">{overview.envStatus.nodeVersion}</span>
        </div>
      </div>

      {/* AI & Public Endpoint Controls */}
      <form onSubmit={handleSaveConfig} className="space-y-4 border-t border-slate-800/80 pt-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="dev-email" className="block text-xs font-medium text-slate-400 mb-1">
              Registered Developer Email
            </label>
            <input
              id="dev-email"
              type="email"
              required
              value={developerEmail}
              onChange={(e) => setDeveloperEmail(e.target.value)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="dev-max-scenes" className="block text-xs font-medium text-slate-400 mb-1">
              Max Scenes Per Batch (1–30)
            </label>
            <input
              id="dev-max-scenes"
              type="number"
              min={1}
              max={30}
              value={maxScenesPerBatch}
              onChange={(e) =>
                setMaxScenesPerBatch(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
              }
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="dev-default-voice" className="block text-xs font-medium text-slate-400 mb-1">
              Default Narrator Voice
            </label>
            <select
              id="dev-default-voice"
              value={defaultVoice}
              onChange={(e) => setDefaultVoice(e.target.value as VoiceName)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="Kore">Kore</option>
              <option value="Puck">Puck</option>
              <option value="Charon">Charon</option>
              <option value="Fenrir">Fenrir</option>
              <option value="Zephyr">Zephyr</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-xs text-slate-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowPublicDirector}
              onChange={(e) => setAllowPublicDirector(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span>Allow public visitors to run AI Director</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowPublicExport}
              onChange={(e) => setAllowPublicExport(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span>Allow public visitors to export videos</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="text-xs">
            {error && (
              <span role="alert" className="text-red-400">
                {error}
              </span>
            )}
            {notice && <span className="text-emerald-400">{notice}</span>}
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savingConfig ? 'Saving...' : 'Save Developer Settings'}</span>
          </button>
        </div>
      </form>

      {/* Manual Quota & Plan Controls */}
      <div className="border-t border-slate-800/80 pt-5 space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-100">
              Quota & Subscription Override
            </h3>
            <p className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              Active plan: {overview.summary.planId} · Videos recorded: {overview.summary.videosUsed}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={savingQuota}
              onClick={() => handleQuotaOverride({ videosUsed: 0 })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Usage (0)</span>
            </button>

            <button
              type="button"
              disabled={savingQuota}
              onClick={() => handleQuotaOverride({ planId: 'free' })}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#0b0d12] border border-slate-800 hover:border-slate-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              Set Free
            </button>

            <button
              type="button"
              disabled={savingQuota}
              onClick={() => handleQuotaOverride({ planId: 'pro' })}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#0b0d12] border border-slate-800 hover:border-slate-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              Grant Pro
            </button>

            <button
              type="button"
              disabled={savingQuota}
              onClick={() => handleQuotaOverride({ planId: 'studio' })}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#0b0d12] border border-slate-800 hover:border-slate-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              Grant Studio
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log */}
      <div className="border-t border-slate-800/80 pt-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-semibold text-slate-100">
            Recent Backend Audit Events
          </h3>
          <span className="text-xs font-mono-tabular text-slate-400">
            {overview.auditLogs.length} events
          </span>
        </div>

        {overview.auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No backend events recorded yet.</p>
        ) : (
          <div className="max-h-56 overflow-y-auto border border-slate-800 rounded-lg bg-[#0b0d12] divide-y divide-slate-800/60">
            {overview.auditLogs.map((evt) => (
              <div
                key={evt.id}
                className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular text-blue-400 shrink-0">{evt.action}</span>
                  <span className="text-slate-300 truncate">{evt.summary}</span>
                </div>
                <span className="font-mono-tabular text-slate-500 shrink-0">
                  {formatTimestamp(evt.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
