import { useEffect, useState } from 'react';
import { AiDirectorView, type DirectorFormPayload } from './components/AiDirectorView';
import { BillingView } from './components/BillingView';
import { ExportModal } from './components/ExportModal';
import { MasterPreviewPlayer } from './components/MasterPreviewPlayer';
import { ProjectsView } from './components/ProjectsView';
import { SceneInspector } from './components/SceneInspector';
import { TemplatesView } from './components/TemplatesView';
import { TimelineTrack } from './components/TimelineTrack';
import { TopBar, type StudioTab } from './components/TopBar';
import { UpgradeModal } from './components/UpgradeModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { DEMO_PROJECT, type StudioTemplate } from './data/demoProject';
import type { BillingSummary, OwnerDeveloperOverview } from './types/billing';
import type { VideoProject, VideoScene, VoiceName } from './types/video';
import {
  createSceneId,
  duplicateSceneById,
  getSceneStartTimes,
  moveScene,
  normalizeAiScenes,
} from './utils/videoTimeline';

const STORAGE_KEY = 'framecraft_projects_v1';

const INITIAL_BILLING: BillingSummary = {
  planId: 'free',
  videosUsed: 0,
  subscribedAt: null,
  pricing: {
    currency: 'INR',
    proPrice: 499,
    studioPrice: 1499,
    freeVideoLimit: 3,
  },
  payoutAccount: {
    accountHolderName: 'Komal Rajput',
    bankName: '',
    accountNumberMasked: '',
    accountNumberLast4: '',
    ifscOrSwift: '',
    upiId: '7015749808@ptyes',
    billingEmail: 'komalrajput5515@gmail.com',
    isConfigured: true,
  },
  ownerClaimed: false,
  envPasscodeConfigured: false,
  paymentCount: 0,
  publicLimits: {
    maxScenesPerBatch: 30,
    defaultVoice: 'Kore',
    allowPublicDirector: true,
    allowPublicExport: true,
  },
  payments: [],
};

function loadSavedProjects(): VideoProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [DEMO_PROJECT];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to demo project
  }
  return [DEMO_PROJECT];
}

export default function App() {
  const [projects, setProjects] = useState<VideoProject[]>(loadSavedProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadSavedProjects()[0]?.id ?? DEMO_PROJECT.id
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    () => loadSavedProjects()[0]?.scenes[0]?.id ?? DEMO_PROJECT.scenes[0].id
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Director & AI states
  const [directorSeed, setDirectorSeed] = useState<{
    topic: string;
    language: string;
    style: string;
    sceneCount: number;
  }>({
    topic: '',
    language: 'English',
    style: 'Documentary Cinema',
    sceneCount: 8,
  });
  const [isGeneratingDirector, setIsGeneratingDirector] = useState(false);
  const [directorError, setDirectorError] = useState<string | null>(null);
  const [isExtending, setIsExtending] = useState(false);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isBatchVoicing, setIsBatchVoicing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);

  // Billing, Subscription & Owner Developer Session (Bearer token held strictly in memory)
  const [billingSummary, setBillingSummary] = useState<BillingSummary>(INITIAL_BILLING);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerOverview, setOwnerOverview] = useState<OwnerDeveloperOverview | null>(null);
  const [upgradeModal, setUpgradeModal] = useState<{
    open: boolean;
    plan: 'pro' | 'studio';
    reason: string | null;
  }>({ open: false, plan: 'pro', reason: null });

  const refreshOwnerOverviewIfUnlocked = (tokenOverride?: string | null) => {
    const activeToken = tokenOverride ?? ownerToken;
    if (!activeToken) return;
    fetch('/api/dev/overview', {
      headers: { Authorization: `Bearer ${activeToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.overview) {
          setOwnerOverview(data.overview);
          setBillingSummary(data.overview.summary);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/billing')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.planId === 'string') {
          setBillingSummary(data);
        }
      })
      .catch(() => {});
  }, []);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? DEMO_PROJECT;

  const selectedSceneIndex = Math.max(
    0,
    activeProject.scenes.findIndex((s) => s.id === selectedSceneId)
  );
  const selectedScene = activeProject.scenes[selectedSceneIndex] ?? activeProject.scenes[0] ?? null;

  // Persist projects cleanly to localStorage (skip ephemeral blob: mediaUrls cleanly if huge, keep dataUrls)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota exceeded if user adds very large inline audio
    }
  }, [projects]);

  const updateActiveProject = (updater: (proj: VideoProject) => VideoProject) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id ? { ...updater(p), updatedAt: Date.now() } : p
      )
    );
  };

  const updateSelectedScene = (patch: Partial<VideoScene>) => {
    if (!selectedScene) return;
    updateActiveProject((proj) => ({
      ...proj,
      scenes: proj.scenes.map((s) =>
        s.id === selectedScene.id ? { ...s, ...patch } : s
      ),
    }));
  };

  const synthesizeVoiceForScene = async (
    text: string,
    voiceName: VoiceName
  ): Promise<{ audioDataUrl: string; durationSec: number }> => {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voiceName }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Voiceover request failed.');
    }
    return {
      audioDataUrl: data.audioDataUrl,
      durationSec: data.durationSec,
    };
  };

  const handleGenerateVoice = async () => {
    if (!selectedScene || !selectedScene.narration.trim()) return;
    setIsGeneratingVoice(true);
    setVoiceError(null);
    try {
      const { audioDataUrl, durationSec } = await synthesizeVoiceForScene(
        selectedScene.narration,
        selectedScene.voiceName
      );
      updateSelectedScene({
        audioDataUrl,
        audioDurationSec: durationSec,
        durationSec: Math.max(selectedScene.durationSec, Math.ceil(durationSec + 0.8)),
      });
    } catch (err: unknown) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to generate voice.');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleGenerateAllVoices = async () => {
    if (isBatchVoicing || activeProject.scenes.length === 0) return;
    setIsBatchVoicing(true);
    setStudioNotice(null);
    setVoiceError(null);

    try {
      const updatedScenes = [...activeProject.scenes];
      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        if (!sc.narration.trim() || sc.audioDataUrl) continue;
        const { audioDataUrl, durationSec } = await synthesizeVoiceForScene(
          sc.narration,
          sc.voiceName
        );
        updatedScenes[i] = {
          ...sc,
          audioDataUrl,
          audioDurationSec: durationSec,
          durationSec: Math.max(sc.durationSec, Math.ceil(durationSec + 0.8)),
        };
      }
      updateActiveProject((proj) => ({ ...proj, scenes: updatedScenes }));
    } catch (err: unknown) {
      setStudioNotice(err instanceof Error ? err.message : 'Batch voice generation failed.');
    } finally {
      setIsBatchVoicing(false);
    }
  };

  const handleDirectorGenerate = async (payload: DirectorFormPayload) => {
    setIsGeneratingDirector(true);
    setDirectorError(null);
    setIsPlaying(false);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }
      const res = await fetch('/api/director', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 402 || data.code === 'SUBSCRIPTION_REQUIRED') {
        if (data.summary) {
          setBillingSummary(data.summary);
        }
        setUpgradeModal({
          open: true,
          plan: 'pro',
          reason: data.error || 'Free video limit reached. Upgrade to continue creating videos.',
        });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate AI storyboard.');
      }
      if (data.billingSummary) {
        setBillingSummary(data.billingSummary);
        refreshOwnerOverviewIfUnlocked();
      }

      const normalizedScenes = normalizeAiScenes(
        Array.isArray(data.scenes) ? data.scenes : [],
        payload.defaultVoice,
        true
      );
      if (normalizedScenes.length === 0) {
        throw new Error('Director returned zero scenes. Please try a clearer prompt.');
      }

      if (payload.autoGenerateVoice) {
        for (let i = 0; i < normalizedScenes.length; i++) {
          const sc = normalizedScenes[i];
          if (!sc.narration.trim()) continue;
          try {
            const { audioDataUrl, durationSec } = await synthesizeVoiceForScene(
              sc.narration,
              sc.voiceName
            );
            normalizedScenes[i] = {
              ...sc,
              audioDataUrl,
              audioDurationSec: durationSec,
              durationSec: Math.max(sc.durationSec, Math.ceil(durationSec + 0.8)),
            };
          } catch {
            // Continue remaining scenes even if one TTS call fails
          }
        }
      }

      const newProj: VideoProject = {
        id: `proj_${Date.now().toString(36)}`,
        title: String(data.projectTitle || payload.topic).slice(0, 80),
        aspectRatio: payload.aspectRatio,
        language: payload.language,
        style: payload.style,
        ambientTrack: 'warm-pad',
        showSubtitles: true,
        scenes: normalizedScenes,
        updatedAt: Date.now(),
      };

      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setSelectedSceneId(normalizedScenes[0].id);
      setCurrentTime(0);
      setActiveTab('studio');
    } catch (err: unknown) {
      setDirectorError(err instanceof Error ? err.message : 'AI Director request failed.');
    } finally {
      setIsGeneratingDirector(false);
    }
  };

  const handleExtendWithAi = async () => {
    if (isExtending) return;
    setIsExtending(true);
    setStudioNotice(null);
    try {
      const existingSummary = activeProject.scenes
        .slice(-5)
        .map((s, idx) => `Scene ${idx + 1} (${s.title}): ${s.narration}`)
        .join('\n');

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }
      const res = await fetch('/api/extend-script', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          projectTitle: activeProject.title,
          existingSummary,
          language: activeProject.language,
          style: activeProject.style,
          additionalScenes: 4,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to extend storyboard.');
      }

      const defaultVoice = selectedScene?.voiceName ?? 'Kore';
      const appended = normalizeAiScenes(
        Array.isArray(data.scenes) ? data.scenes : [],
        defaultVoice,
        true
      );
      if (appended.length > 0) {
        updateActiveProject((proj) => ({
          ...proj,
          scenes: [...proj.scenes, ...appended],
        }));
        setSelectedSceneId(appended[0].id);
      }
    } catch (err: unknown) {
      setStudioNotice(err instanceof Error ? err.message : 'Could not extend video scenes.');
    } finally {
      setIsExtending(false);
    }
  };

  const handleAddBlankScene = () => {
    const newScene: VideoScene = {
      id: createSceneId(),
      title: `Chapter ${activeProject.scenes.length + 1}`,
      narration: 'Write your narration here or customize the motion graphics.',
      subtitle: `Chapter ${activeProject.scenes.length + 1}`,
      durationSec: 10,
      cameraMotion: 'ken-burns-in',
      transition: 'crossfade',
      visualAtmosphere: 'aurora-waves',
      primaryColor: '#0f172a',
      secondaryColor: '#1e3a8a',
      accentColor: '#3b82f6',
      visualPrompt: '',
      mediaType: 'generative',
      voiceName: selectedScene?.voiceName ?? 'Kore',
    };
    const starts = getSceneStartTimes(activeProject.scenes);
    const prevTotal =
      starts.length > 0
        ? starts[starts.length - 1] + activeProject.scenes[activeProject.scenes.length - 1].durationSec
        : 0;

    updateActiveProject((proj) => ({
      ...proj,
      scenes: [...proj.scenes, newScene],
    }));
    setSelectedSceneId(newScene.id);
    setCurrentTime(prevTotal);
  };

  const handleDuplicateScene = () => {
    if (!selectedScene) return;
    const nextScenes = duplicateSceneById(activeProject.scenes, selectedScene.id);
    updateActiveProject((proj) => ({ ...proj, scenes: nextScenes }));
  };

  const handleDeleteScene = () => {
    if (!selectedScene || activeProject.scenes.length <= 1) return;
    const nextScenes = activeProject.scenes.filter((s) => s.id !== selectedScene.id);
    updateActiveProject((proj) => ({ ...proj, scenes: nextScenes }));
    setSelectedSceneId(nextScenes[Math.max(0, selectedSceneIndex - 1)].id);
    setCurrentTime(0);
  };

  const handleMoveScene = (direction: -1 | 1) => {
    if (!selectedScene) return;
    const targetIdx = selectedSceneIndex + direction;
    if (targetIdx < 0 || targetIdx >= activeProject.scenes.length) return;
    const nextScenes = moveScene(activeProject.scenes, selectedSceneIndex, targetIdx);
    updateActiveProject((proj) => ({ ...proj, scenes: nextScenes }));
  };

  const handleUseTemplate = (tpl: StudioTemplate) => {
    setDirectorSeed({
      topic: tpl.topicPrompt,
      language: tpl.language,
      style: tpl.style,
      sceneCount: tpl.recommendedScenes,
    });
    setActiveTab('director');
  };

  const handleCreateBlankProject = () => {
    const firstScene: VideoScene = {
      id: createSceneId(),
      title: 'Opening Scene',
      narration: 'Welcome to a brand new unlimited-duration video project.',
      subtitle: 'Opening Scene',
      durationSec: 8,
      cameraMotion: 'ken-burns-in',
      transition: 'crossfade',
      visualAtmosphere: 'aurora-waves',
      primaryColor: '#0f172a',
      secondaryColor: '#1e293b',
      accentColor: '#3b82f6',
      visualPrompt: '',
      mediaType: 'generative',
      voiceName: 'Kore',
    };
    const proj: VideoProject = {
      id: `proj_${Date.now().toString(36)}`,
      title: 'Untitled Unlimited Video',
      aspectRatio: '16:9',
      language: 'English',
      style: 'Documentary Cinema',
      ambientTrack: 'warm-pad',
      showSubtitles: true,
      scenes: [firstScene],
      updatedAt: Date.now(),
    };
    setProjects((prev) => [proj, ...prev]);
    setActiveProjectId(proj.id);
    setSelectedSceneId(firstScene.id);
    setCurrentTime(0);
    setActiveTab('studio');
  };

  return (
    <div className="min-h-screen bg-[#0b0d12] text-slate-100 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (isPlaying) setIsPlaying(false);
          setActiveTab(tab);
        }}
        onOpenExport={() => {
          if (isPlaying) setIsPlaying(false);
          setShowExportModal(true);
        }}
      />

      <main className="flex-1 flex flex-col min-h-0">
        {studioNotice && activeTab === 'studio' && (
          <div
            role="alert"
            className="mx-4 mt-3 px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-center justify-between gap-4"
          >
            <span>{studioNotice}</span>
            <button
              type="button"
              onClick={() => setStudioNotice(null)}
              className="text-red-300 hover:text-white font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'studio' && (
          <div className="flex-1 flex flex-col gap-3 p-4 max-w-[1440px] w-full mx-auto min-h-0">
            <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
              <MasterPreviewPlayer
                project={activeProject}
                currentTime={currentTime}
                isPlaying={isPlaying}
                onTimeChange={setCurrentTime}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onChangeAspectRatio={(aspectRatio) =>
                  updateActiveProject((proj) => ({ ...proj, aspectRatio }))
                }
                onToggleSubtitles={() =>
                  updateActiveProject((proj) => ({
                    ...proj,
                    showSubtitles: !proj.showSubtitles,
                  }))
                }
                onChangeAmbient={(ambientTrack) =>
                  updateActiveProject((proj) => ({ ...proj, ambientTrack }))
                }
                onUpdateProjectTitle={(title) =>
                  updateActiveProject((proj) => ({ ...proj, title }))
                }
              />

              <SceneInspector
                scene={selectedScene}
                sceneIndex={selectedSceneIndex}
                totalScenes={activeProject.scenes.length}
                isGeneratingVoice={isGeneratingVoice}
                voiceError={voiceError}
                onUpdateScene={updateSelectedScene}
                onGenerateVoice={handleGenerateVoice}
                onDuplicateScene={handleDuplicateScene}
                onDeleteScene={handleDeleteScene}
                onMoveScene={handleMoveScene}
              />
            </div>

            <TimelineTrack
              scenes={activeProject.scenes}
              selectedSceneId={selectedScene?.id ?? ''}
              currentTime={currentTime}
              isExtending={isExtending}
              isBatchVoicing={isBatchVoicing}
              onSelectScene={(id, startSec) => {
                if (isPlaying) setIsPlaying(false);
                setSelectedSceneId(id);
                setCurrentTime(startSec);
                setVoiceError(null);
              }}
              onAddBlankScene={handleAddBlankScene}
              onExtendWithAi={handleExtendWithAi}
              onGenerateAllVoices={handleGenerateAllVoices}
            />
          </div>
        )}

        {activeTab === 'director' && (
          <AiDirectorView
            key={`${directorSeed.topic}_${directorSeed.language}_${directorSeed.sceneCount}_${billingSummary.publicLimits.maxScenesPerBatch}_${billingSummary.publicLimits.defaultVoice}`}
            initialTopic={directorSeed.topic}
            initialLanguage={directorSeed.language}
            initialStyle={directorSeed.style}
            initialSceneCount={directorSeed.sceneCount}
            billingSummary={billingSummary}
            isOwnerUnlocked={Boolean(ownerToken)}
            isGenerating={isGeneratingDirector}
            error={directorError}
            onGenerate={handleDirectorGenerate}
            onOpenUpgrade={() =>
              setUpgradeModal({
                open: true,
                plan: 'pro',
                reason: `Free plan limit reached (${billingSummary.pricing.freeVideoLimit} videos). Subscribe to create unlimited videos.`,
              })
            }
          />
        )}

        {activeTab === 'templates' && <TemplatesView onUseTemplate={handleUseTemplate} />}

        {activeTab === 'projects' && (
          <ProjectsView
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={(id) => {
              const found = projects.find((p) => p.id === id);
              if (found) {
                setActiveProjectId(found.id);
                setSelectedSceneId(found.scenes[0]?.id ?? '');
                setCurrentTime(0);
                setActiveTab('studio');
              }
            }}
            onCreateBlankProject={handleCreateBlankProject}
            onDeleteProject={(id) => {
              const remaining = projects.filter((p) => p.id !== id);
              if (remaining.length > 0) {
                setProjects(remaining);
                if (activeProjectId === id) {
                  setActiveProjectId(remaining[0].id);
                  setSelectedSceneId(remaining[0].scenes[0]?.id ?? '');
                  setCurrentTime(0);
                }
              }
            }}
            onOpenDeveloperAccess={() => setActiveTab('billing')}
          />
        )}

        {activeTab === 'billing' && (
          <BillingView
            summary={billingSummary}
            ownerToken={ownerToken}
            ownerOverview={ownerOverview}
            onOwnerAuthenticated={(token, overview) => {
              setOwnerToken(token);
              setOwnerOverview(overview);
              setBillingSummary(overview.summary);
            }}
            onLockOwner={() => {
              setOwnerToken(null);
              setOwnerOverview(null);
            }}
            onOverviewUpdated={(overview) => {
              setOwnerOverview(overview);
              setBillingSummary(overview.summary);
            }}
            onOpenUpgrade={(plan) =>
              setUpgradeModal({ open: true, plan, reason: null })
            }
          />
        )}
      </main>

      {showExportModal && (
        <ExportModal
          project={activeProject}
          billingSummary={billingSummary}
          ownerToken={ownerToken}
          onClose={() => setShowExportModal(false)}
          onBillingUpdated={(nextSummary) => {
            setBillingSummary(nextSummary);
            refreshOwnerOverviewIfUnlocked();
          }}
          onRequireSubscription={(reason) =>
            setUpgradeModal({ open: true, plan: 'pro', reason })
          }
        />
      )}

      {upgradeModal.open && (
        <UpgradeModal
          summary={billingSummary}
          initialPlan={upgradeModal.plan}
          quotaReason={upgradeModal.reason}
          onClose={() => setUpgradeModal((prev) => ({ ...prev, open: false }))}
          onSubscribed={(nextSummary) => {
            setBillingSummary(nextSummary);
            setDirectorError(null);
            refreshOwnerOverviewIfUnlocked();
          }}
          onGoToPayoutSettings={() => setActiveTab('billing')}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
