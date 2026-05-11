# Tared Design System

## Direction

Tared should feel premium, native, fast, and conversation-first. The default alpha theme is Dark Blue Futuristic, with Soft Light Luxury and Dark Bronze Premium available as alternate theme directions.

Reference images are inspiration only. Do not copy layouts, assets, or visual compositions exactly.

## Design Principles

- Premium, not cluttered.
- Fast, not heavy.
- Native, not web-feeling.
- No ads.
- No tracking surfaces.
- No unnecessary dashboards.
- Conversation-first.
- Personality through bubbles, voice UI, frames, icons, and themes.

## Theme 1: Dark Blue Futuristic Default

Use as alpha default.

Tokens:
- `bg.primary`: `#07111F`
- `bg.secondary`: `#0B1D33`
- `surface.primary`: `#10263F`
- `surface.glass`: `rgba(22, 47, 78, 0.72)`
- `surface.raised`: `#173654`
- `text.primary`: `#F3F8FF`
- `text.secondary`: `#A9BED6`
- `accent.primary`: `#44B7FF`
- `accent.secondary`: `#FF9A3D`
- `accent.success`: `#4DE6A8`
- `border.soft`: `rgba(130, 190, 255, 0.22)`
- `shadow.glow`: cool blue glow at low opacity.

Feel:
- Dark navy base.
- Cool neon blue framing.
- Blue-orange accents.
- Premium technical calm.
- Strongest default candidate for Tared.

## Theme 2: Soft Light Luxury

Tokens:
- `bg.primary`: `#F7F1E8`
- `bg.secondary`: `#EFE3D4`
- `surface.primary`: `#FFF9F0`
- `surface.glass`: `rgba(255, 249, 240, 0.78)`
- `surface.raised`: `#F1E4D4`
- `text.primary`: `#241D18`
- `text.secondary`: `#76695D`
- `accent.primary`: `#B9855A`
- `accent.secondary`: `#6E8EA0`
- `accent.success`: `#4F8F72`
- `border.soft`: `rgba(120, 91, 65, 0.18)`

Feel:
- Warm off-white background.
- Soft beige surfaces.
- Gentle frosted cards.
- Calm premium look.
- Elegant minimal chat surfaces.

## Theme 3: Dark Bronze Premium

Tokens:
- `bg.primary`: `#090706`
- `bg.secondary`: `#15100D`
- `surface.primary`: `#201713`
- `surface.glass`: `rgba(44, 31, 24, 0.76)`
- `surface.raised`: `#2C211B`
- `text.primary`: `#FFF3E2`
- `text.secondary`: `#C9AD8E`
- `accent.primary`: `#D59A46`
- `accent.secondary`: `#8F6A3A`
- `accent.success`: `#67C08B`
- `border.soft`: `rgba(226, 166, 79, 0.24)`
- `shadow.glow`: warm bronze glow at low opacity.

Feel:
- Deep dark backgrounds.
- Bronze/gold highlights.
- Warm glowing accents.
- Luxury glass-like surfaces.
- Dark cinematic chat experience.

## Shape, Elevation, and Motion

Shape:
- Cards and panels: 16-24 pt native corner radius.
- Message bubbles: asymmetric rounded shape, larger outer corners, tighter tail-side corner.
- Voice bubbles: pill-like waveform panel with integrated play control.
- GIF previews: rounded 14-18 pt corners with subtle border.

Elevation:
- Use subtle shadows and glow sparingly.
- Glass surfaces should improve hierarchy, not obscure content.
- Avoid heavy decorative backgrounds.

Motion:
- Short, native-feeling transitions.
- Reactions pop lightly.
- Voice progress animates smoothly.
- Call screen controls fade/slide with platform conventions.

## Typography

iOS:
- Use SF Pro system typography.

Android:
- Use Roboto or platform default Material typography.

Guidelines:
- Chat text must be highly readable.
- Display type is reserved for onboarding and empty states.
- Avoid tiny contrast-poor text on glass surfaces.

## Core Components

App shell:
- Protected native shell after login.
- Bottom navigation for Chats, Stories, Profile.
- No ad slots, tracking panels, or engagement dashboards.

Chat list:
- Avatar/frame.
- Display name.
- Last message preview.
- Timestamp.
- Unread indicator.
- Premium but dense enough for repeated use.

Direct chat:
- Conversation-first layout.
- Header with peer avatar/frame and call buttons.
- Message list supports text, voice, GIF.
- Composer supports text, voice record, media attach.

Text bubbles:
- Sender and receiver visually distinct.
- High contrast.
- Room for reaction chip placement.

Voice bubbles:
- Custom play icon direction inspired by Babble/Tared style.
- Duration label.
- Play/pause/progress.
- Sender/receiver styling.
- Reaction support.

Emoji reactions:
- Curated picker.
- Receiver bubble emoji icon positioned bottom-left.
- Sender reactions positioned consistently without covering text or progress.

GIF preview:
- Animated preview where platform supports it.
- Private media loading state.
- Failed validation state should never show unsafe content.

Stories:
- Horizontal stories strip.
- Avatar frame emphasis.
- Viewed/unviewed distinction.
- Fullscreen viewer with native dismissal.

Profile/settings:
- Premium profile header.
- Frame selector.
- Theme selector.
- Basic account settings.
- Privacy-first copy; no tracking toggles because tracking does not exist.

Call screen:
- Fullscreen native call experience.
- Local preview for video.
- Remote media dominant.
- Ringing, connecting, active, ended states.
- Mute, camera, speaker where supported, end.
- Dark Blue theme should feel cinematic and clean.

## Loading, Empty, and Error States

Loading:
- Lightweight skeletons or native progress.
- Avoid flashy spinners.

Empty:
- Calm, minimal, conversation-first prompts.
- No marketing hero inside the app shell.

Error:
- Clear action and recovery.
- Do not expose internal IDs except request IDs when useful for support.

## Icon Direction

- Custom icon style may be inspired by Babble SVGs.
- Native implementation can use vector assets.
- Icons should be simple, premium, and legible.
- Call, voice, send, reaction, story, and frame icons need the most polish.

