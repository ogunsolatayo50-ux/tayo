import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { unlink } from 'fs/promises';
import { mkdir, writeFile } from 'fs/promises';
import { basename, join } from 'path';
import { CacheService } from '../../cache/cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveInsideRoot } from '../../common/safe-path';

export type UploadedStyleFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

export type StartTransformInput = {
  userId: string;
  styleId: string;
  strength?: string;
  currentAvatarUrl?: string | null;
  file?: UploadedStyleFile;
};

type ReplicatePrediction = {
  id: string;
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  output?: string[] | string | null;
  error?: string | null;
  urls?: { get?: string; cancel?: string };
};

type StyleConfig = {
  label: string;
  description: string;
  prompt: string;
  negativePrompt: string;
  swatch: string;
};

const AVATAR_STYLES: Record<string, StyleConfig> = {
  anime: {
    label: 'Anime',
    description: 'Vibrant anime-style character portrait.',
    prompt:
      'anime portrait, studio ghibli style, vibrant colors, detailed expressive eyes, clean linework, high quality',
    negativePrompt: 'realistic, photo, 3d render, blurry, low quality',
    swatch: 'from-pink-300 via-purple-400 to-indigo-500',
  },
  watercolor: {
    label: 'Watercolor',
    description: 'Soft flowing watercolor painting.',
    prompt:
      'watercolor portrait, soft color washes, painterly brush strokes, artistic, dreamy, beautiful',
    negativePrompt: 'harsh lines, digital art, photo realistic, blurry',
    swatch: 'from-sky-200 via-teal-300 to-blue-400',
  },
  'oil-painting': {
    label: 'Oil Painting',
    description: 'Rich oil painting with deep tones.',
    prompt:
      'oil painting portrait, thick expressive brush strokes, old masters style, dramatic lighting, rich colors',
    negativePrompt: 'flat, digital, anime, cartoon, blurry',
    swatch: 'from-amber-300 via-orange-400 to-red-500',
  },
  'pixel-art': {
    label: 'Pixel Art',
    description: 'Retro 16-bit pixel art portrait.',
    prompt:
      'pixel art portrait, 16-bit retro game style, colorful pixels, detailed sprite, NES SNES era',
    negativePrompt: 'smooth, realistic, photo, blurry, watercolor',
    swatch: 'from-lime-300 via-green-400 to-emerald-500',
  },
  'pencil-sketch': {
    label: 'Pencil Sketch',
    description: 'Expressive hand-drawn pencil lines.',
    prompt:
      'pencil sketch portrait, graphite drawing, detailed cross-hatching, hand-drawn lines, monochrome, fine art',
    negativePrompt: 'color, digital, photo, anime, blurry',
    swatch: 'from-slate-200 via-slate-400 to-slate-600',
  },
  cyberpunk: {
    label: 'Cyberpunk',
    description: 'Neon-lit futuristic digital portrait.',
    prompt:
      'cyberpunk neon portrait, glowing neon lights, dark atmosphere, synthwave colors, futuristic, high contrast',
    negativePrompt: 'natural light, pastoral, vintage, low contrast, blurry',
    swatch: 'from-fuchsia-500 via-cyan-400 to-slate-900',
  },
  impressionist: {
    label: 'Impressionist',
    description: 'Monet-inspired dabs of light and color.',
    prompt:
      'impressionist painting portrait, monet style, colorful brushstrokes, dappled light, painterly texture',
    negativePrompt: 'sharp, digital, anime, photo, blurry',
    swatch: 'from-violet-300 via-rose-300 to-amber-300',
  },
  fantasy: {
    label: 'Fantasy Portrait',
    description: 'Ethereal magical character illustration.',
    prompt:
      'fantasy portrait, magical ethereal lighting, detailed painterly, cinematic, epic, high fantasy art',
    negativePrompt: 'modern, realistic photo, mundane, blurry, low quality',
    swatch: 'from-indigo-400 via-purple-500 to-pink-400',
  },
  'comic-book': {
    label: 'Comic Book',
    description: 'Bold graphic novel illustration.',
    prompt:
      'comic book portrait, bold black outlines, flat bright colors, graphic novel style, halftone dots, Marvel DC style',
    negativePrompt: 'realistic, photo, soft, blurry, painterly',
    swatch: 'from-yellow-300 via-red-400 to-blue-500',
  },
  minimalist: {
    label: 'Minimalist',
    description: 'Clean flat design illustration.',
    prompt:
      'minimalist flat design portrait, clean geometric shapes, limited color palette, modern illustration, simple',
    negativePrompt: 'complex, detailed, realistic, photo, blurry',
    swatch: 'from-white via-sky-100 to-slate-300',
  },
};

export type StyleInfo = {
  id: string;
  label: string;
  description: string;
  swatch: string;
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_SOURCE_FILE_MB = 10;
const MAX_SOURCE_FILE_BYTES =
  Number(process.env.MAX_AVATAR_STYLE_UPLOAD_MB ?? MAX_SOURCE_FILE_MB) *
  1024 *
  1024;

const RATE_LIMIT_WINDOW_SECONDS = 60;
const RATE_LIMIT_MAX = 3;

const TERMINAL_STATUSES = new Set(['succeeded', 'failed', 'canceled']);

const DEFAULT_REPLICATE_PROMPT_STRENGTH = 0.7;
const STRENGTH_MAP: Record<string, number> = {
  subtle: 0.5,
  balanced: 0.7,
  strong: 0.85,
};

@Injectable()
export class AvatarStyleService {
  private readonly logger = new Logger(AvatarStyleService.name);
  private readonly uploadsRoot = join(process.cwd(), 'uploads');
  private readonly publicBaseUrl = (
    process.env.PUBLIC_UPLOADS_BASE_URL ?? 'http://localhost:4000/uploads'
  ).replace(/\/+$/, '');

  private readonly rateLimitFallback = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  getStyles(): StyleInfo[] {
    return Object.entries(AVATAR_STYLES).map(([id, cfg]) => ({
      id,
      label: cfg.label,
      description: cfg.description,
      swatch: cfg.swatch,
    }));
  }

  async startTransformation(input: StartTransformInput) {
    await this.assertRateLimit(input.userId);

    const style = this.resolveStyle(input.styleId);
    const promptStrength =
      STRENGTH_MAP[input.strength ?? ''] ?? DEFAULT_REPLICATE_PROMPT_STRENGTH;

    const { sourceImageUrl, sourceStorageKey } = input.file
      ? await this.saveSourceFile(input.file)
      : this.resolveCurrentAvatarSource(input.currentAvatarUrl);

    this.logger.log(
      `Starting style transformation [${input.styleId}] for user ${input.userId}`,
    );

    const prediction = await this.createReplicatePrediction({
      imageUrl: sourceImageUrl,
      prompt: style.prompt,
      negativePrompt: style.negativePrompt,
      promptStrength,
    });

    await this.prisma.avatarTransformation.create({
      data: {
        userId: input.userId,
        predictionId: prediction.id,
        status: prediction.status,
        styleId: input.styleId,
        sourceImageUrl,
        sourceStorageKey: sourceStorageKey ?? null,
      },
    });

    this.logger.log(
      `Prediction created: ${prediction.id} (status=${prediction.status})`,
    );

    return { predictionId: prediction.id, status: prediction.status };
  }

  async getTransformationStatus(userId: string, predictionId: string) {
    const record = await this.assertOwnership(userId, predictionId);

    if (TERMINAL_STATUSES.has(record.status)) {
      return this.formatRecord(record);
    }

    const cacheKey = `replicate:pred:${predictionId}`;
    const cached = await this.cache.get<ReplicatePrediction>(cacheKey);

    let prediction: ReplicatePrediction;

    if (cached) {
      prediction = cached;
    } else {
      prediction = await this.fetchReplicatePrediction(predictionId);
      const cacheTtl = TERMINAL_STATUSES.has(prediction.status) ? 300 : 5;
      await this.cache.set(cacheKey, prediction, cacheTtl);
    }

    const updated = await this.syncPredictionToDb(record.id, prediction);

    return this.formatRecord(updated);
  }

  async saveTransformedAvatar(userId: string, predictionId: string) {
    const record = await this.assertOwnership(userId, predictionId);

    if (record.status !== 'succeeded') {
      throw new BadRequestException(
        'The transformation has not completed successfully.',
      );
    }

    if (!record.outputImageUrl) {
      throw new BadRequestException('No output image is available to save.');
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: record.outputImageUrl },
      include: { settings: true },
    });

    this.logger.log(
      `Avatar saved from transformation ${predictionId} for user ${userId}`,
    );

    return user;
  }

  async listTransformations(
    userId: string,
    input: { limit?: string; cursor?: string } = {},
  ) {
    const requestedLimit = Number(input.limit);
    const limit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.min(Math.floor(requestedLimit), 50)
        : 20;

    const records = await this.prisma.avatarTransformation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(input.cursor
        ? { cursor: { predictionId: input.cursor }, skip: 1 }
        : {}),
      select: {
        predictionId: true,
        status: true,
        styleId: true,
        outputImageUrl: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const hasMore = records.length > limit;
    const items = hasMore ? records.slice(0, limit) : records;
    const lastItem = items[items.length - 1];

    return {
      transformations: items.map((r) => ({
        predictionId: r.predictionId,
        status: r.status,
        styleId: r.styleId,
        outputImageUrl: r.outputImageUrl,
        error: r.errorMessage,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
      nextCursor: hasMore && lastItem ? lastItem.predictionId : null,
      hasMore,
    };
  }

  async cancelTransformation(userId: string, predictionId: string) {
    const record = await this.assertOwnership(userId, predictionId);

    if (!TERMINAL_STATUSES.has(record.status)) {
      await this.cancelReplicatePrediction(predictionId);
    }

    await this.prisma.avatarTransformation.delete({
      where: { predictionId },
    });

    // Clean up uploaded source file best-effort
    if (record.sourceStorageKey) {
      const sourcePath = resolveInsideRoot(
        this.uploadsRoot,
        record.sourceStorageKey,
      );
      if (sourcePath) {
        await unlink(sourcePath).catch((err: NodeJS.ErrnoException) => {
          if (err.code !== 'ENOENT') {
            this.logger.warn(
              `Could not delete source file ${record.sourceStorageKey}: ${err.message}`,
            );
          }
        });
      }
    }

    // Clean up output file best-effort (only if it was rehosted by us)
    if (record.outputStorageKey) {
      const outputPath = resolveInsideRoot(
        this.uploadsRoot,
        record.outputStorageKey,
      );
      if (outputPath) {
        await unlink(outputPath).catch((err: NodeJS.ErrnoException) => {
          if (err.code !== 'ENOENT') {
            this.logger.warn(
              `Could not delete output file ${record.outputStorageKey}: ${err.message}`,
            );
          }
        });
      }
    }

    await this.cache.del(`replicate:pred:${predictionId}`);

    this.logger.log(
      `Transformation ${predictionId} cancelled and removed for user ${userId}`,
    );

    return { ok: true };
  }

  private resolveStyle(styleId: string): StyleConfig {
    const style = AVATAR_STYLES[styleId];
    if (!style) {
      throw new BadRequestException(
        `Unknown style "${styleId}". Choose a valid style.`,
      );
    }
    return style;
  }

  private async saveSourceFile(
    file: UploadedStyleFile,
  ): Promise<{ sourceImageUrl: string; sourceStorageKey: string }> {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Use a JPG, PNG, or WEBP image.');
    }

    if (file.size > MAX_SOURCE_FILE_BYTES) {
      throw new BadRequestException(
        `Image must be ${MAX_SOURCE_FILE_MB}MB or smaller.`,
      );
    }

    const ext =
      file.mimetype === 'image/webp'
        ? '.webp'
        : file.mimetype === 'image/png'
          ? '.png'
          : '.jpg';
    const storageKey = `avatar-style-src-${randomUUID()}${ext}`;
    const filePath = this.resolveUploadPath(storageKey);

    await mkdir(this.uploadsRoot, { recursive: true });
    await writeFile(filePath, file.buffer);

    return {
      sourceImageUrl: `${this.publicBaseUrl}/${storageKey}`,
      sourceStorageKey: storageKey,
    };
  }

  private resolveCurrentAvatarSource(avatarUrl?: string | null): {
    sourceImageUrl: string;
    sourceStorageKey: null;
  } {
    if (!avatarUrl?.trim()) {
      throw new BadRequestException(
        'Add a profile photo or upload a new photo first.',
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(avatarUrl);
    } catch {
      throw new BadRequestException('Your current avatar URL is not valid.');
    }

    const fileName = basename(parsed.pathname);
    if (!/\.(jpe?g|png|webp)$/i.test(fileName)) {
      throw new BadRequestException(
        'Your current avatar format is not supported.',
      );
    }

    return { sourceImageUrl: avatarUrl, sourceStorageKey: null };
  }

  private async createReplicatePrediction(params: {
    imageUrl: string;
    prompt: string;
    negativePrompt: string;
    promptStrength: number;
  }): Promise<ReplicatePrediction> {
    const token = process.env.REPLICATE_API_TOKEN;
    if (!token) {
      throw new ServiceUnavailableException(
        'Avatar Style Transformer is not configured yet.',
      );
    }

    const modelVersion = process.env.REPLICATE_MODEL_VERSION;
    const modelOwner = process.env.REPLICATE_MODEL_OWNER ?? 'stability-ai';
    const modelName = process.env.REPLICATE_MODEL_NAME ?? 'sdxl';

    const endpoint = modelVersion
      ? 'https://api.replicate.com/v1/predictions'
      : `https://api.replicate.com/v1/models/${modelOwner}/${modelName}/predictions`;

    const body: Record<string, unknown> = {
      input: {
        image: params.imageUrl,
        prompt: params.prompt,
        negative_prompt: params.negativePrompt,
        image_strength: params.promptStrength,
        guidance_scale: 7.5,
        num_inference_steps: 25,
      },
    };

    if (modelVersion) {
      body.version = modelVersion;
    }

    let response: Response;

    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Token ${token}`,
          'Content-Type': 'application/json',
          Prefer: 'wait',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Could not reach the style transformation service. Please try again.',
      );
    }

    const payload = (await response
      .json()
      .catch(() => null)) as ReplicatePrediction | null;

    if (!response.ok) {
      if (response.status === 401) {
        throw new ServiceUnavailableException(
          'Style transformer API key is invalid.',
        );
      }

      if (response.status === 422) {
        throw new BadRequestException(
          'Style transformation input was rejected. Try a different image or style.',
        );
      }

      if (response.status === 429) {
        throw new HttpException(
          'Style transformer is busy right now. Please wait and try again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new ServiceUnavailableException(
        'Could not start the style transformation. Please try again.',
      );
    }

    if (!payload?.id) {
      throw new ServiceUnavailableException(
        'Unexpected response from style transformer service.',
      );
    }

    return payload;
  }

  private async fetchReplicatePrediction(
    predictionId: string,
  ): Promise<ReplicatePrediction> {
    const token = process.env.REPLICATE_API_TOKEN;
    if (!token) {
      throw new ServiceUnavailableException(
        'Avatar Style Transformer is not configured yet.',
      );
    }

    let response: Response;

    try {
      response = await fetch(
        `https://api.replicate.com/v1/predictions/${predictionId}`,
        {
          headers: { Authorization: `Token ${token}` },
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        'Could not check transformation status. Please try again.',
      );
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new NotFoundException('Transformation not found.');
      }
      throw new ServiceUnavailableException(
        'Could not retrieve transformation status.',
      );
    }

    const payload = (await response
      .json()
      .catch(() => null)) as ReplicatePrediction | null;

    if (!payload?.id) {
      throw new ServiceUnavailableException(
        'Unexpected response when checking transformation status.',
      );
    }

    return payload;
  }

  private async cancelReplicatePrediction(predictionId: string): Promise<void> {
    const token = process.env.REPLICATE_API_TOKEN;
    if (!token) return;

    try {
      await fetch(
        `https://api.replicate.com/v1/predictions/${predictionId}/cancel`,
        {
          method: 'POST',
          headers: { Authorization: `Token ${token}` },
        },
      );
    } catch (err) {
      this.logger.warn(
        `Could not cancel Replicate prediction ${predictionId}: ${String(err)}`,
      );
    }
  }

  private async syncPredictionToDb(
    recordId: string,
    prediction: ReplicatePrediction,
  ) {
    const updateData: {
      status: string;
      outputImageUrl?: string | null;
      outputStorageKey?: string | null;
      errorMessage?: string | null;
    } = { status: prediction.status };

    if (prediction.status === 'succeeded' && prediction.output) {
      const outputUrl = Array.isArray(prediction.output)
        ? prediction.output[0]
        : prediction.output;

      if (outputUrl) {
        const { localUrl, storageKey } = await this.downloadOutput(
          outputUrl,
        ).catch((err) => {
          this.logger.warn(`Failed to download output image: ${String(err)}`);
          return { localUrl: outputUrl, storageKey: null };
        });

        updateData.outputImageUrl = localUrl;
        updateData.outputStorageKey = storageKey;
      }
    }

    if (prediction.status === 'failed') {
      updateData.errorMessage =
        typeof prediction.error === 'string'
          ? prediction.error
          : 'Transformation failed.';
    }

    return this.prisma.avatarTransformation.update({
      where: { id: recordId },
      data: updateData,
    });
  }

  private async downloadOutput(
    outputUrl: string,
  ): Promise<{ localUrl: string; storageKey: string }> {
    const response = await fetch(outputUrl);

    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const storageKey = `avatar-style-out-${randomUUID()}.webp`;
    const filePath = this.resolveUploadPath(storageKey);

    await mkdir(this.uploadsRoot, { recursive: true });
    await writeFile(filePath, buffer);

    return {
      localUrl: `${this.publicBaseUrl}/${storageKey}`,
      storageKey,
    };
  }

  private async assertOwnership(userId: string, predictionId: string) {
    const record = await this.prisma.avatarTransformation.findUnique({
      where: { predictionId },
    });

    if (!record) {
      throw new NotFoundException('Transformation not found.');
    }

    if (record.userId !== userId) {
      throw new NotFoundException('Transformation not found.');
    }

    return record;
  }

  private async assertRateLimit(userId: string) {
    const key = `rate:avatar-transform:${userId}`;

    if (this.cache.available) {
      const count = await this.cache.incr(key);
      if (count === 1) {
        await this.cache.expire(key, RATE_LIMIT_WINDOW_SECONDS);
      }
      if (count > RATE_LIMIT_MAX) {
        const remaining = await this.cache.ttl(key);
        const waitMsg = remaining > 0 ? ` Try again in ${remaining}s.` : '';
        throw new HttpException(
          `Too many transformation requests.${waitMsg}`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      return;
    }

    const now = Date.now();
    const existing = this.rateLimitFallback.get(userId);

    if (!existing || existing.resetAt <= now) {
      this.rateLimitFallback.set(userId, {
        count: 1,
        resetAt: now + RATE_LIMIT_WINDOW_SECONDS * 1_000,
      });
      return;
    }

    if (existing.count >= RATE_LIMIT_MAX) {
      throw new HttpException(
        'Please wait before requesting more style transformations.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count += 1;
  }

  private resolveUploadPath(fileName: string): string {
    const filePath = resolveInsideRoot(this.uploadsRoot, fileName);
    if (!filePath) {
      throw new BadRequestException('Invalid file path.');
    }
    return filePath;
  }

  private formatRecord(record: {
    predictionId: string;
    status: string;
    styleId: string;
    outputImageUrl: string | null;
    errorMessage: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      predictionId: record.predictionId,
      status: record.status,
      styleId: record.styleId,
      outputImageUrl: record.outputImageUrl,
      error: record.errorMessage,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
