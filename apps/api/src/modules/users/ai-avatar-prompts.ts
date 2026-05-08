export type AiAvatarStyleId =
  | '3d-animated'
  | 'pencil-sketch'
  | 'pop-art'
  | 'renaissance-portrait'
  | 'oil-painting'
  | 'cyberpunk'
  | 'minimal-line-art'
  | 'cartoon-sticker';

type Mood = 'clean' | 'dramatic' | 'funny' | 'premium';
type Background = 'original' | 'studio' | 'colorful' | 'plain' | 'transparent';
type Strength = 'subtle' | 'balanced' | 'strong';

export type AiAvatarPromptOptions = {
  styleId: AiAvatarStyleId;
  mood?: Mood;
  background?: Background;
  strength?: Strength;
  advancedInstruction?: string;
};

export const AI_AVATAR_STYLE_IDS = new Set<AiAvatarStyleId>([
  '3d-animated',
  'pencil-sketch',
  'pop-art',
  'renaissance-portrait',
  'oil-painting',
  'cyberpunk',
  'minimal-line-art',
  'cartoon-sticker',
]);

const STYLE_PROMPTS: Record<AiAvatarStyleId, string> = {
  '3d-animated':
    "Transform this profile photo into a polished 3D animated avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use cinematic soft lighting, expressive eyes, clean skin detail, and a friendly modern animated look. Keep the face centered and suitable for a profile picture.",
  'pencil-sketch':
    "Transform this profile photo into a clean pencil sketch avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use graphite linework, soft shading, clear facial details, and a simple clean background. Keep it readable as a small profile picture.",
  'pop-art':
    "Transform this profile photo into a bold pop art avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use comic-style shading, strong shapes, vibrant colors, and a clean graphic background. Keep the face clear and centered.",
  'renaissance-portrait':
    "Transform this profile photo into a Renaissance-inspired painted portrait. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use warm oil-paint texture, classical lighting, elegant tones, and a timeless portrait composition. Keep it suitable for a profile avatar.",
  'oil-painting':
    "Transform this profile photo into a premium oil painting avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use visible brush texture, soft realistic lighting, rich colors, and a refined portrait background.",
  cyberpunk:
    "Transform this profile photo into a cyberpunk avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use neon lighting, futuristic atmosphere, high contrast, and a clean cinematic portrait composition.",
  'minimal-line-art':
    "Transform this profile photo into a minimal line art avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use clean elegant lines, subtle shading, simple shapes, and a plain background. Keep the face easy to recognize.",
  'cartoon-sticker':
    "Transform this profile photo into a clean cartoon sticker avatar. Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Use bold outlines, playful expression, polished colors, and a transparent or simple background if supported.",
};

const MOOD_PROMPTS: Record<Mood, string> = {
  clean: 'Use a clean, bright, approachable mood.',
  dramatic:
    'Use a dramatic, cinematic mood with strong but flattering contrast.',
  funny:
    'Use a playful, funny mood while keeping the person attractive and recognizable.',
  premium: 'Use a premium, polished, elegant mood with refined detail.',
};

const BACKGROUND_PROMPTS: Record<Background, string> = {
  original:
    'Keep the original background only if it supports a clean profile avatar.',
  studio: 'Use a clean studio portrait background.',
  colorful: 'Use a tasteful colorful background that complements the face.',
  plain: 'Use a simple plain background with no distractions.',
  transparent:
    'Use a transparent background if supported; otherwise use a simple clean background.',
};

const STRENGTH_PROMPTS: Record<Strength, string> = {
  subtle: 'Apply the style subtly and keep the photo close to the original.',
  balanced:
    'Apply a balanced transformation with clear style and natural identity.',
  strong: 'Apply a strong stylized transformation while preserving identity.',
};

const SHARED_GUARDRAILS =
  "Preserve the person's recognizable facial identity, facial structure, expression, hairstyle, and key features. Make it suitable for a profile avatar. Keep the face clear and centered. Avoid changing the person into a different identity. Produce a clean square avatar composition.";

function cleanAdvancedInstruction(value?: string) {
  return value?.replace(/\s+/g, ' ').trim().slice(0, 500) ?? '';
}

export function buildAiAvatarPrompt(options: AiAvatarPromptOptions) {
  const basePrompt = STYLE_PROMPTS[options.styleId];
  const moodPrompt = MOOD_PROMPTS[options.mood ?? 'clean'];
  const backgroundPrompt = BACKGROUND_PROMPTS[options.background ?? 'studio'];
  const strengthPrompt = STRENGTH_PROMPTS[options.strength ?? 'balanced'];
  const advancedInstruction = cleanAdvancedInstruction(
    options.advancedInstruction,
  );

  return [
    basePrompt,
    SHARED_GUARDRAILS,
    moodPrompt,
    backgroundPrompt,
    strengthPrompt,
    advancedInstruction
      ? `Additional user preference: ${advancedInstruction}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
