import { Queue, Worker, ConnectionOptions } from 'bullmq';
import { env } from '../config/env';
import { HttpError } from '../utils/httpError';
import { IngestJobData, processIngestItem, markItemFailed } from './ingestProcessor';

export const QUEUE_NAME = 'resume-ingest';
export const WORKER_CONCURRENCY = 4;
const MAX_ATTEMPTS = 3;

/** Build BullMQ connection options from REDIS_URL (redis:// or rediss://). */
const connection = (): ConnectionOptions => {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
};

let queue: Queue<IngestJobData> | null = null;
let worker: Worker<IngestJobData> | null = null;

/** Log a Redis problem at most once per minute instead of flooding the terminal. */
let lastWarn = 0;
const warnRedis = (where: string, err: unknown): void => {
  if (Date.now() - lastWarn < 60_000) return;
  lastWarn = Date.now();
  console.warn(`[ingest] redis problem (${where}):`, err instanceof Error ? err.message : err);
};

/** Created on first use, so importing this file never opens a connection (tests, candidate flow). */
const getQueue = (): Queue<IngestJobData> => {
  if (!queue) {
    queue = new Queue<IngestJobData>(QUEUE_NAME, {
      connection: connection(),
      defaultJobOptions: {
        attempts: MAX_ATTEMPTS,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: { age: 24 * 3600, count: 1000 },
        removeOnFail: { age: 7 * 24 * 3600 },
      },
    });
    queue.on('error', (err) => warnRedis('queue', err));
  }
  return queue;
};

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

/** Fail fast when Redis is down instead of letting the request hang. */
export const assertQueueAvailable = async (): Promise<void> => {
  try {
    const q = getQueue();
    await withTimeout(q.waitUntilReady(), 2_000);
    await withTimeout(q.isPaused(), 2_000); // any cheap command proves the connection answers
  } catch {
    throw new HttpError(503, 'Bulk processing is temporarily unavailable. Please try again shortly.', 'QUEUE_UNAVAILABLE');
  }
};

/** Add one job per file. The BatchItem id doubles as the job id, so a job is never duplicated. */
export const enqueueIngest = async (jobs: IngestJobData[]): Promise<void> => {
  await getQueue().addBulk(jobs.map((data) => ({ name: 'ingest', data, opts: { jobId: data.itemId } })));
};

/** Start the background worker (call once, from server.ts). */
export const startIngestWorker = (): Worker<IngestJobData> => {
  if (worker) return worker;
  worker = new Worker<IngestJobData>(
    QUEUE_NAME,
    (job) => processIngestItem(job.data, { final: job.attemptsMade + 1 >= (job.opts.attempts ?? 1) }),
    { connection: connection(), concurrency: WORKER_CONCURRENCY }
  );
  worker.on('error', (err) => warnRedis('worker', err));
  // Safety net (stalled or crashed jobs that ran out of attempts): never leave an item "processing".
  worker.on('failed', (job) => {
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      void markItemFailed(
        job.data.itemId,
        job.data.tmpPath,
        'Processing failed after several attempts. Please upload this file again.'
      ).catch(() => undefined);
    }
  });
  return worker;
};

export const closeIngest = async (): Promise<void> => {
  await Promise.allSettled([worker?.close(), queue?.close()]);
  worker = null;
  queue = null;
};
