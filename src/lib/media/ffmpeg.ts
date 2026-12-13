import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { uploadBufferToR2 } from '@/lib/storage/r2';
import { safeDownloadPublicFile } from '@/lib/security/ssrf';

const execFileAsync = promisify(execFile);

const MAX_CLIP_BYTES = 85 * 1024 * 1024; // 85 MB per clip
const DOWNLOAD_TIMEOUT_MS = 45_000;
const FFMPEG_TIMEOUT_MS = 180_000;

const ALLOWED_CONTAINER_FORMATS = new Set([
  'mov',
  'mp4',
  'm4a',
  '3gp',
  '3g2',
  'mj2',
  'matroska',
  'webm',
  'mpegts',
  'avi',
  'ogg',
  'flv',
]);
const BLOCKED_CONTAINER_FORMATS = new Set([
  'hls',
  'applehttp',
  'concat',
  'crypto',
  'rtp',
  'rtsp',
  'sdp',
  'tty',
  'subrip',
  'webvtt',
  'ass',
]);

// Serialize heavy FFmpeg / video-buffering operations on the 900 MB container.
const globalVideoQueue = globalThis as unknown as { __v3VideoQueue?: Promise<void> };

export function withVideoQueue<T>(fn: () => Promise<T>): Promise<T> {
  const prev = globalVideoQueue.__v3VideoQueue ?? Promise.resolve();
  const next = prev.then(fn, fn);
  globalVideoQueue.__v3VideoQueue = next.then(
    () => {},
    () => {}
  );
  return next;
}

export type VideoProbeInfo = {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
};

async function downloadToFile(rawUrl: string, destPath: string): Promise<void> {
  await safeDownloadPublicFile(rawUrl, destPath, {
    maxBytes: MAX_CLIP_BYTES,
    timeoutMs: DOWNLOAD_TIMEOUT_MS,
  });
}

export async function probeVideoFile(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-protocol_whitelist',
      'file',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ],
    { timeout: 20_000, maxBuffer: 4 * 1024 * 1024 }
  );

  const parsed = JSON.parse(stdout || '{}') as {
    format?: { duration?: string; format_name?: string };
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };

  const formatNames = String(parsed.format?.format_name || '')
    .toLowerCase()
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);
  if (
    formatNames.length === 0 ||
    formatNames.some((f) => BLOCKED_CONTAINER_FORMATS.has(f)) ||
    !formatNames.some((f) => ALLOWED_CONTAINER_FORMATS.has(f))
  ) {
    throw new Error('Unsupported or unsafe video container format');
  }

  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  if (!videoStream) {
    throw new Error('Input file does not contain a valid video stream');
  }
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const rawDur =
    Number(parsed.format?.duration) || Number(videoStream?.duration) || 5;

  return {
    durationSec: Number.isFinite(rawDur) && rawDur > 0.1 ? rawDur : 5,
    width: videoStream?.width && videoStream.width > 0 ? videoStream.width : 1280,
    height: videoStream?.height && videoStream.height > 0 ? videoStream.height : 720,
    hasAudio: Boolean(audioStream),
  };
}

/**
 * Extracts the exact final frame from a video URL and persists it to R2
 * so the next scene can lock onto it as `first_frame` for seamless continuity.
 */
export async function extractLastFrameToR2(videoUrl: string): Promise<{
  frameUrl: string;
  durationSec: number;
  width: number;
  height: number;
}> {
  return withVideoQueue(async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aiiv-frame-'));
    try {
      const inputPath = path.join(tmpDir, 'input.mp4');
      const outputPath = path.join(tmpDir, 'last-frame.jpg');
      await downloadToFile(videoUrl, inputPath);
      const info = await probeVideoFile(inputPath);

      // Seek near end to grab the exact crisp final visual frame
      try {
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-v',
            'error',
            '-protocol_whitelist',
            'file',
            '-threads',
            '1',
            '-sseof',
            '-0.12',
            '-i',
            inputPath,
            '-update',
            '1',
            '-frames:v',
            '1',
            '-q:v',
            '2',
            outputPath,
          ],
          { timeout: 30_000 }
        );
      } catch {
        // Fallback for edge-case short streams
      }

      let frameBytes: Buffer | null = null;
      try {
        const stat = await fs.stat(outputPath);
        if (stat.size > 0) {
          frameBytes = await fs.readFile(outputPath);
        }
      } catch {
        frameBytes = null;
      }

      if (!frameBytes) {
        const seekSec = Math.max(0, info.durationSec - 0.25).toFixed(2);
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-v',
            'error',
            '-protocol_whitelist',
            'file',
            '-threads',
            '1',
            '-ss',
            seekSec,
            '-i',
            inputPath,
            '-frames:v',
            '1',
            '-q:v',
            '2',
            outputPath,
          ],
          { timeout: 30_000 }
        );
        frameBytes = await fs.readFile(outputPath);
      }

      const key = `v3/frames/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.jpg`;
      const uploaded = await uploadBufferToR2({
        body: frameBytes,
        key,
        contentType: 'image/jpeg',
      });
      if (!uploaded.ok || !uploaded.url) {
        throw new Error(uploaded.error || 'Failed to upload extracted frame to R2');
      }

      return {
        frameUrl: uploaded.url,
        durationSec: Math.round(info.durationSec * 10) / 10,
        width: info.width,
        height: info.height,
      };
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });
}

export type StitchTransition = 'cut' | 'crossfade';

/**
 * Normalizes and stitches 2-8 video clips (from any mix of Veo, Kling, Seedance, HappyWan, etc.)
 * into a single continuous MP4 with aligned audio/video streams and uploads it to R2.
 */
export async function stitchVideosToR2(params: {
  clipUrls: string[];
  expiresAt: string;
  transition: StitchTransition;
}): Promise<{
  videoUrl: string;
  totalDurationSec: number;
  width: number;
  height: number;
  aspectRatio: string;
}> {
  const { clipUrls, transition } = params;
  if (clipUrls.length < 2 || clipUrls.length > 8) {
    throw new Error('Please select between 2 and 8 video clips to stitch');
  }

  return withVideoQueue(async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aiiv-stitch-'));
    try {
      const localPaths: string[] = [];
      const probes: VideoProbeInfo[] = [];

      // Download and validate clips sequentially directly to disk to stay well within 900 MB RAM
      for (let idx = 0; idx < clipUrls.length; idx++) {
        const p = path.join(tmpDir, `clip_${idx}.mp4`);
        await downloadToFile(clipUrls[idx], p);
        probes[idx] = await probeVideoFile(p);
        localPaths[idx] = p;
      }

      // Choose target canvas from Clip 1 orientation (HD 720p/1080sq for fast & crisp server rendering)
      const first = probes[0];
      const ratio = first.width / Math.max(1, first.height);
      let targetW = 1280;
      let targetH = 720;
      let aspectRatio = '16:9';
      if (ratio < 0.85) {
        targetW = 720;
        targetH = 1280;
        aspectRatio = '9:16';
      } else if (ratio <= 1.15) {
        targetW = 1080;
        targetH = 1080;
        aspectRatio = '1:1';
      }

      const args: string[] = ['-y', '-v', 'error'];
      for (const p of localPaths) {
        args.push('-protocol_whitelist', 'file', '-threads', '1', '-i', p);
      }

      const filterParts: string[] = [];
      const n = localPaths.length;

      // Normalize every clip's video (scale+pad, 30fps, yuv420p, SAR 1:1) and audio (48kHz stereo, silent fallback if missing)
      for (let i = 0; i < n; i++) {
        const dur = probes[i].durationSec;
        filterParts.push(
          `[${i}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS[v${i}]`
        );
        if (probes[i].hasAudio) {
          filterParts.push(
            `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${i}]`
          );
        } else {
          filterParts.push(
            `anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${dur.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`
          );
        }
      }

      const fadeDur = 0.4;
      const canCrossfade =
        transition === 'crossfade' && probes.every((p) => p.durationSec > fadeDur * 2 + 0.3);

      let totalDurationSec = probes.reduce((acc, p) => acc + p.durationSec, 0);

      if (!canCrossfade) {
        const concatInputs = Array.from({ length: n }, (_, i) => `[v${i}][a${i}]`).join('');
        filterParts.push(`${concatInputs}concat=n=${n}:v=1:a=1[vout][aout]`);
      } else {
        // Chain xfade + acrossfade across all N clips
        let prevV = '[v0]';
        let prevA = '[a0]';
        let timelineLen = probes[0].durationSec;

        for (let i = 1; i < n; i++) {
          const offset = Math.max(0.1, timelineLen - fadeDur);
          const outV = i === n - 1 ? '[vout]' : `[vx${i}]`;
          const outA = i === n - 1 ? '[aout]' : `[ax${i}]`;
          filterParts.push(
            `${prevV}[v${i}]xfade=transition=fade:duration=${fadeDur}:offset=${offset.toFixed(3)}${outV}`
          );
          filterParts.push(`${prevA}[a${i}]acrossfade=d=${fadeDur}${outA}`);
          prevV = outV;
          prevA = outA;
          timelineLen = offset + probes[i].durationSec;
        }
        totalDurationSec = timelineLen;
      }

      const outputPath = path.join(tmpDir, 'stitched.mp4');
      args.push(
        '-filter_threads',
        '1',
        '-filter_complex',
        filterParts.join(';'),
        '-map',
        '[vout]',
        '-map',
        '[aout]',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-threads',
        '1',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        outputPath
      );

      await execFileAsync('ffmpeg', args, {
        timeout: FFMPEG_TIMEOUT_MS,
        maxBuffer: 8 * 1024 * 1024,
      });

      const outBytes = await fs.readFile(outputPath);
      if (outBytes.byteLength === 0) {
        throw new Error('Stitched output video is empty');
      }

      const key = 'v3/retained/' + Date.parse(params.expiresAt) + '/' + crypto.randomUUID() + '.mp4';
      const uploaded = await uploadBufferToR2({
        body: outBytes,
        key,
        contentType: 'video/mp4',
      });
      if (!uploaded.ok || !uploaded.url) {
        throw new Error(uploaded.error || 'Failed to upload stitched video to R2');
      }

      return {
        videoUrl: uploaded.url,
        totalDurationSec: Math.round(totalDurationSec * 10) / 10,
        width: targetW,
        height: targetH,
        aspectRatio,
      };
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });
}

// Seedance Fast inherits the input framing and has no aspect_ratio field.
export async function fitSeedanceVideo(body: Buffer, ratio: string, resolution: string) {
  const short = resolution === '1080p' ? 1080 : 720;
  const long = short * 16 / 9;
  const width = ratio === '16:9' ? long : short;
  const height = ratio === '9:16' ? long : short;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aiiv-seedance-'));
  try {
    const input = path.join(dir, 'in.mp4');
    const output = path.join(dir, 'out.mp4');
    await fs.writeFile(input, body);
    const info = await probeVideoFile(input);
    if (info.width === width && info.height === height) return body;
    const size = width + ':' + height;
    await execFileAsync('ffmpeg', [
      '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov', '-threads', '1', '-i', input,
      '-map', '0:v:0', '-map', '0:a?', '-filter_threads', '1',
      '-vf', 'scale=' + size + ':force_original_aspect_ratio=increase,crop=' + size + ',setsar=1',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '18',
      '-threads', '1', '-c:a', 'aac', '-movflags', '+faststart', output,
    ], { timeout: FFMPEG_TIMEOUT_MS });
    return await fs.readFile(output);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
