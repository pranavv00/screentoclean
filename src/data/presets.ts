/**
 * Master Presets for ScreenToClean.
 * One-click style combinations that apply background, padding, shadow,
 * rounded corners, browser frame, and aspect ratio all at once.
 */

import type { BackgroundType, BrowserFrame, AspectRatio, DeviceMockup, DeviceBezel, Headline } from '@/store/useEditorStore';

export interface MasterPreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string; // CSS gradient for preview swatch
  settings: {
    backgroundType: BackgroundType;
    backgroundValue: string;
    padding: number;
    shadow: number;
    rounded: number;
    browserFrame: BrowserFrame;
    aspectRatio: AspectRatio;
    deviceMockup?: DeviceMockup;
    deviceBezel?: DeviceBezel;
    headline?: Headline;
  };
}

const storeHeadline = (title: string, color = '#ffffff'): Headline => ({
  title,
  subtitle: 'Edit this text in the Headline section',
  position: 'top',
  align: 'center',
  color,
  size: 44,
  weight: 800,
});

export const masterPresets: MasterPreset[] = [
  {
    id: 'twitter-dark',
    name: 'Twitter Dark',
    description: 'Optimized for X/Twitter posts',
    thumbnail: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
      padding: 64,
      shadow: 40,
      rounded: 16,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'linkedin-pro',
    name: 'LinkedIn Pro',
    description: 'Clean professional look',
    thumbnail: 'linear-gradient(135deg, #dfe6e9 0%, #b8c6db 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      padding: 48,
      shadow: 20,
      rounded: 12,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'producthunt',
    name: 'Product Hunt',
    description: 'Eye-catching hero shot',
    thumbnail: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)',
      padding: 80,
      shadow: 50,
      rounded: 20,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'dribbble-pop',
    name: 'Dribbble Pop',
    description: 'Vibrant portfolio showcase',
    thumbnail: 'linear-gradient(120deg, #f093fb 0%, #f5576c 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(120deg, #f093fb 0%, #f5576c 100%)',
      padding: 96,
      shadow: 60,
      rounded: 24,
      browserFrame: 'arc',
      aspectRatio: '4/3',
    },
  },
  {
    id: 'instagram-square',
    name: 'Instagram',
    description: 'Perfect 1:1 square format',
    thumbnail: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
      padding: 64,
      shadow: 30,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: '1/1',
    },
  },
  {
    id: 'stories',
    name: 'Stories / Reels',
    description: '9:16 vertical for stories',
    thumbnail: 'linear-gradient(to bottom, #0a0015 0%, #1a0030 50%, #ff006e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(to bottom, #0a0015 0%, #1a0030 50%, #ff006e 100%)',
      padding: 48,
      shadow: 30,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: '9/16',
    },
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    description: 'Clean, zero-distraction look',
    thumbnail: '#ffffff',
    settings: {
      backgroundType: 'solid',
      backgroundValue: '#ffffff',
      padding: 40,
      shadow: 10,
      rounded: 8,
      browserFrame: 'none',
      aspectRatio: 'auto',
    },
  },
  {
    id: 'dev-dark',
    name: 'Dev Mode',
    description: 'Dark theme for developer posts',
    thumbnail: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)',
      padding: 56,
      shadow: 35,
      rounded: 12,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'blog-hero',
    name: 'Blog Hero',
    description: 'Wide banner for blog headers',
    thumbnail: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: 72,
      shadow: 45,
      rounded: 16,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'presentation',
    name: 'Presentation',
    description: 'Clean slides for decks',
    thumbnail: 'linear-gradient(to right, #0575E6 0%, #021B79 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(to right, #0575E6 0%, #021B79 100%)',
      padding: 80,
      shadow: 30,
      rounded: 20,
      browserFrame: 'none',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'og-card',
    name: 'Open Graph Card',
    description: '1200×630 link preview',
    thumbnail: 'linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)',
      padding: 56,
      shadow: 50,
      rounded: 14,
      browserFrame: 'mac',
      aspectRatio: 'custom:1200/630',
    },
  },
  {
    id: 'instagram-pastel',
    name: 'Instagram Pastel',
    description: 'Square 1080×1080 soft pastel',
    thumbnail: 'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
      padding: 80,
      shadow: 40,
      rounded: 20,
      browserFrame: 'none',
      aspectRatio: 'custom:1080/1080',
    },
  },
  {
    id: 'product-hunt',
    name: 'Product Hunt Gallery',
    description: '1270×760 launch gallery shot',
    thumbnail: 'linear-gradient(135deg, #ffd3a5 0%, #fd6585 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #ffd3a5 0%, #fd6585 100%)',
      padding: 64,
      shadow: 60,
      rounded: 12,
      browserFrame: 'mac',
      aspectRatio: 'custom:1270/760',
    },
  },
  {
    id: 'graphite-minimal',
    name: 'Graphite Minimal',
    description: 'Quiet dark backdrop, no frame',
    thumbnail: 'linear-gradient(135deg, #232526 0%, #414345 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #232526 0%, #414345 100%)',
      padding: 72,
      shadow: 70,
      rounded: 10,
      browserFrame: 'none',
      aspectRatio: 'auto',
    },
  },
  {
    id: 'app-store-shot',
    name: 'App Store shot',
    description: 'iPhone 6.9" screenshot with a headline',
    thumbnail: 'linear-gradient(160deg, #1d4ed8 0%, #7c3aed 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(160deg, #1d4ed8 0%, #7c3aed 100%)',
      padding: 48,
      shadow: 40,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: 'custom:1290/2796',
      deviceMockup: 'iphone',
      headline: storeHeadline('Your app, at its best'),
    },
  },
  {
    id: 'play-store-shot',
    name: 'Play Store shot',
    description: 'Google Play phone screenshot with a headline',
    thumbnail: 'linear-gradient(160deg, #059669 0%, #0e7490 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(160deg, #059669 0%, #0e7490 100%)',
      padding: 48,
      shadow: 40,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: 'custom:1080/1920',
      deviceMockup: 'android',
      headline: storeHeadline('Everything in one tap'),
    },
  },
  {
    id: 'laptop-hero',
    name: 'Laptop hero',
    description: 'Laptop mockup on a light backdrop for landing pages',
    thumbnail: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
      padding: 64,
      shadow: 50,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: 'custom:2880/1800',
      deviceMockup: 'macbook',
      deviceBezel: 'light',
      headline: { ...storeHeadline('Ship faster', '#0f172a'), subtitle: '' },
    },
  },
];
