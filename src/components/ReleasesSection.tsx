import React, { useState } from 'react';
import { Check, Copy, Download, Package } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

const WORKFLOW_TEMPLATE = `name: Build Android APK & Publish Release

on:
  push:
    branches:
      - main
      - master
    tags:
      - 'v*'
  workflow_dispatch:
    inputs:
      release_tag:
        description: 'Release tag name (e.g. v1.0.0)'
        required: true
        default: 'v1.0.0'

permissions:
  contents: write

jobs:
  build-android-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - id: meta
        run: |
          if [ "\${{ github.ref_type }}" = "tag" ]; then
            echo "tag=\${{ github.ref_name }}" >> "\$GITHUB_OUTPUT"
          elif [ "\${{ github.event_name }}" = "workflow_dispatch" ]; then
            echo "tag=\${{ github.event.inputs.release_tag }}" >> "\$GITHUB_OUTPUT"
          else
            echo "tag=v1.0.\${{ github.run_number }}" >> "\$GITHUB_OUTPUT"
          fi
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '21'
      - uses: android-actions/setup-android@v3
      - run: npm install --legacy-peer-deps && npm run build
      - run: |
          npm install --legacy-peer-deps @capacitor/core@8 @capacitor/cli@8 @capacitor/android@8
          rm -rf android
          CI=true npx cap add android
          cp public/pwa-512x512.png android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png || true
          cp public/pwa-512x512.png android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png || true
          cp public/pwa-192x192.png android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png || true
          cp public/pwa-192x192.png android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png || true
          CI=true npx cap sync android
          cd android && chmod +x gradlew && ./gradlew assembleDebug
          mkdir -p ../release-assets && cp app/build/outputs/apk/debug/app-debug.apk ../release-assets/FrameCraftStudio-android.apk
      - uses: actions/upload-artifact@v4
        with:
          name: FrameCraftStudio-android-apk
          path: release-assets/FrameCraftStudio-android.apk
      - uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ steps.meta.outputs.tag }}
          name: FrameCraft Studio \${{ steps.meta.outputs.tag }}
          files: release-assets/FrameCraftStudio-android.apk
`;

export const ReleasesSection: React.FC = () => {
  const [copiedSteps, setCopiedSteps] = useState(false);

  const handleDownloadWorkflow = () => {
    const blob = new Blob([WORKFLOW_TEMPLATE], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'android-apk-release.yml';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCommand = async () => {
    const cmd = 'git tag v1.0.0 && git push origin v1.0.0';
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedSteps(true);
      setTimeout(() => setCopiedSteps(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <section
      id="releases-section"
      aria-label="App releases and Android APK build"
      className="bg-[#11151e] border border-slate-800/80 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="text-lg font-display font-semibold text-slate-100">
              Releases & Android APK Build
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Install FrameCraft Studio directly on Android as a standalone app, or run the included GitHub Actions pipeline to publish an APK to your GitHub Releases page.
          </p>
        </div>

        <PWAInstallButton />
      </div>

      <div className="border border-slate-800 rounded-xl bg-[#0b0d12] divide-y divide-slate-800/70">
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-300">
              <span className="font-semibold text-slate-100">v1.0.0</span>
              <span aria-hidden="true">·</span>
              <span>Android PWA (Standalone) + Capacitor APK Pipeline</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Package ID <span className="font-mono-tabular text-slate-300">com.framecraft.studio</span> · Pre-configured in{' '}
              <span className="font-mono-tabular text-slate-300">.github/workflows/android-apk-release.yml</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleDownloadWorkflow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Workflow (.yml)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#11151e] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedSteps ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied Release Tag</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Release Command</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-4 text-xs text-slate-400 space-y-1.5">
          <p className="text-slate-300 font-medium">How to build & publish the APK into GitHub Releases:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Save this project to GitHub using the AI Studio toolbar (Save to GitHub) so <span className="font-mono-tabular text-slate-200">capacitor.config.json</span>, <span className="font-mono-tabular text-slate-200">package-lock.json</span>, <span className="font-mono-tabular text-slate-200">.npmrc</span>, and the workflow file are pushed.</li>
            <li>
              Pushing to <span className="font-mono-tabular text-slate-200">main</span> automatically starts <span className="text-slate-200">Build Android APK & Publish Release</span> in GitHub Actions (or you can trigger a custom tag via <span className="text-slate-200">Run workflow</span>).
            </li>
            <li>
              GitHub Actions compiles <span className="font-mono-tabular text-slate-200">FrameCraftStudio-android.apk</span> with Android SDK & Gradle and publishes it straight into your repository&apos;s <span className="text-slate-200">Releases</span> section.
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
};
