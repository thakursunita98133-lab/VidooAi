import type { VideoProject } from '../types/video';
import cosmicNebulaImg from '../assets/images/scene_cosmic_nebula_1796714495761.jpg';
import mountainDawnImg from '../assets/images/scene_mountain_dawn_1796714495290.jpg';
import architecturalCityImg from '../assets/images/scene_architectural_city_1796714494127.jpg';
import ancientTempleImg from '../assets/images/scene_ancient_temple_1796714496587.jpg';

export interface StudioTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  language: string;
  style: string;
  recommendedScenes: number;
  topicPrompt: string;
}

export const DEMO_PROJECT: VideoProject = {
  id: 'proj_demo_cosmos',
  title: 'Voyage Beyond Time — Unlimited Documentary',
  aspectRatio: '16:9',
  language: 'English',
  style: 'Documentary Cinema',
  ambientTrack: 'warm-pad',
  showSubtitles: true,
  updatedAt: 1796714496000,
  scenes: [
    {
      id: 'scene_demo_1',
      title: 'Pillars of Starlight',
      narration:
        'Deep within the cosmic frontier, immense clouds of glowing dust drift in silence, cradling the birth of a thousand suns.',
      subtitle: 'Where gravity ignites the earliest stars across cosmic clouds.',
      durationSec: 9,
      cameraMotion: 'ken-burns-in',
      transition: 'crossfade',
      visualAtmosphere: 'nebula',
      primaryColor: '#0f172a',
      secondaryColor: '#1e3a8a',
      accentColor: '#60a5fa',
      visualPrompt: 'Deep blue and gold cosmic nebula with newborn stars.',
      mediaType: 'image',
      mediaUrl: cosmicNebulaImg,
      voiceName: 'Kore',
    },
    {
      id: 'scene_demo_2',
      title: 'Above the Cloud Line',
      narration:
        'Back on Earth, morning light breaks across jagged granite ridges, revealing a quiet world sculpted over millions of years.',
      subtitle: 'First light across alpine peaks sculpted over millennia.',
      durationSec: 9,
      cameraMotion: 'pan-right',
      transition: 'wipe-left',
      visualAtmosphere: 'mountain-rays',
      primaryColor: '#111827',
      secondaryColor: '#1f2937',
      accentColor: '#f59e0b',
      visualPrompt: 'Golden sunrise illuminating misty mountain peaks.',
      mediaType: 'image',
      mediaUrl: mountainDawnImg,
      voiceName: 'Kore',
    },
    {
      id: 'scene_demo_3',
      title: 'Carved in Memory',
      narration:
        'Centuries of human curiosity turned stone sanctuaries into astronomical calendars aligned with the solstices.',
      subtitle: 'Ancient stone sanctuaries built to track the turning heavens.',
      durationSec: 9,
      cameraMotion: 'ken-burns-out',
      transition: 'zoom-dissolve',
      visualAtmosphere: 'temple-light',
      primaryColor: '#1c1917',
      secondaryColor: '#292524',
      accentColor: '#fbbf24',
      visualPrompt: 'Sunbeams cutting across an ancient carved stone courtyard.',
      mediaType: 'image',
      mediaUrl: ancientTempleImg,
      voiceName: 'Kore',
    },
    {
      id: 'scene_demo_4',
      title: 'Horizons of Glass',
      narration:
        'Today, our skylines glow with new ambition—and with unlimited AI storyboards, you can keep extending every chapter as long as your story demands.',
      subtitle: 'Add unlimited scenes and export seamless full-length videos.',
      durationSec: 9,
      cameraMotion: 'float-up',
      transition: 'crossfade',
      visualAtmosphere: 'city-horizon',
      primaryColor: '#090d16',
      secondaryColor: '#1e293b',
      accentColor: '#38bdf8',
      visualPrompt: 'Twilight architectural skyline overlooking reflective water.',
      mediaType: 'image',
      mediaUrl: architecturalCityImg,
      voiceName: 'Kore',
    },
  ],
};

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl_doc_long',
    title: 'Long-Form Documentary (10+ Min)',
    category: 'Documentary',
    description:
      'Multi-chapter investigative narrative with measured narration pacing, atmospheric camera motion, and endless AI chapter continuation.',
    language: 'English',
    style: 'Documentary Cinema',
    recommendedScenes: 20,
    topicPrompt:
      'The hidden engineering marvels of the deep ocean: from hydrothermal vents to autonomous submersibles.',
  },
  {
    id: 'tpl_hindi_story',
    title: 'Hindi / Hinglish YouTube Deep Dive',
    category: 'Creator Explainer',
    description:
      'Engaging conversational Hindi/Hinglish storytelling built for long-form YouTube explainers, science channels, and historical narrations.',
    language: 'Hinglish',
    style: 'Warm Editorial Story',
    recommendedScenes: 12,
    topicPrompt:
      'ISRO ke Chandrayaan aur Aditya-L1 missions ki complete story: kaise Bharat ne space history banayi.',
  },
  {
    id: 'tpl_short_reel',
    title: 'Vertical Story Reel (9:16)',
    category: 'Shorts & Reels',
    description:
      'Fast-paced visual hooks with bold captions and crisp narration tailored for vertical mobile viewing.',
    language: 'English',
    style: 'Bold Cinematic',
    recommendedScenes: 6,
    topicPrompt:
      '5 mind-bending facts about black holes that change how we understand time and gravity.',
  },
  {
    id: 'tpl_tech_launch',
    title: 'Product & AI Concept Film',
    category: 'Brand Film',
    description:
      'Clean architectural pacing for founder stories, startup product walkthroughs, and concept presentations.',
    language: 'English',
    style: 'Modern Tech & Science',
    recommendedScenes: 10,
    topicPrompt:
      'How next-generation clean fusion energy and grid-scale batteries can power cities cleanly around the clock.',
  },
];
