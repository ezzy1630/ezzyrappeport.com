/**
 * Turning a card's frames into files, and serving them. The PNG is frame 0; the MP4 is the whole loop
 * (H.264, BT.709 so its colors match the PNG on Apple screens, moov atom up front so it starts at once).
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
import sharp from 'sharp';
import { conditions, type Conditions } from './conditions.ts';
import { FPS } from './motion.ts';
import { CARD, type Shot } from './render.ts';

export async function png(shot: Shot): Promise<Uint8Array<ArrayBuffer>> {
  const f = shot.frame(0);
  const out = await sharp(Buffer.from(f.buffer, f.byteOffset, f.byteLength), { raw: { width: CARD.w, height: CARD.h, channels: 3 } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  return new Uint8Array(out);
}

/** ffmpeg-static's binary when it's there (it is on Vercel); otherwise one on the PATH. */
const FFMPEG = (ffmpegStatic as unknown as string | null) || 'ffmpeg';

export async function mp4(shot: Shot): Promise<Uint8Array<ArrayBuffer>> {
  const dir = await mkdtemp(join(tmpdir(), 'og-'));
  const out = join(dir, 'card.mp4');
  try {
    // prettier-ignore
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${CARD.w}x${CARD.h}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv',
      '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', '-an', '-y', out,
    ];
    const ff = spawn(FFMPEG, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    ff.stderr.on('data', (d) => (err += d));
    const done = new Promise<void>((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`[og] ffmpeg exited ${code}: ${err.trim()}`))));
    });
    done.catch(() => {});
    // If ffmpeg dies (or never starts), writes fail with EPIPE and 'drain' never comes: `done` carries the error.
    ff.stdin.on('error', () => {});
    for (let i = 0; i < shot.frames; i++) {
      if (!ff.stdin.write(shot.frame(i))) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done]);
    }
    ff.stdin.end();
    await done;
    return new Uint8Array(await readFile(out));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Always the whole file: Vercel keeps each card (ISR, see astro.config) and answers byte ranges from that
 * copy itself, which Safari needs for video. A partial response from here couldn't be kept.
 */
function respond(body: Uint8Array<ArrayBuffer>, type: string): Response {
  return new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=300' } });
}

/**
 * One card endpoint: `draw` builds the card for the room as it is now (or as ?t= and ?w= say, in dev;
 * Vercel's kept copies ignore the query), and the response is its PNG or MP4.
 */
export async function serveCard(request: Request, format: 'png' | 'mp4', draw: (now: Conditions) => Promise<Shot>): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const shot = await draw(await conditions(new Date(), { t: q.get('t'), w: q.get('w') }));
  const body = format === 'png' ? await png(shot) : await mp4(shot);
  return respond(body, format === 'png' ? 'image/png' : 'video/mp4');
}
