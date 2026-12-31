import { existsSync } from 'node:fs';
import { join } from 'node:path';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { authRoutes } from './auth.ts';
import { backupRoutes } from './backup.ts';
import type { DB } from './db.ts';
import { type App, HttpError } from './http.ts';
import { deliver, loadVapid, pushRoutes, startScheduler } from './push.ts';
import { reminderRoutes } from './reminders.ts';
import { lessonRoutes } from './routes/lessons.ts';
import { meRoutes } from './routes/me.ts';
import { homeworkRoutes, paymentRoutes } from './routes/money.ts';
import { overviewRoutes } from './routes/overview.ts';
import { studentRoutes } from './routes/students.ts';

export interface Options {
  db: DB;
  now?: () => Date;
  signup?: boolean;
  logger?: boolean;
  /** How many reverse proxies stand in front of the server. */
  proxies?: number;
  scheduler?: boolean;
  /** Folder of the built web client. */
  web?: string;
  rateLimit?: number;
  pushHosts?: RegExp;
}

const PUSH_SERVICES = /^https:\/\/(fcm\.googleapis\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com|([\w-]+\.)?push\.apple\.com)\//;

export async function buildApp(o: Options): Promise<App> {
  const http: FastifyInstance = Fastify({
    logger: o.logger ? { level: 'warn' } : false,
    trustProxy: (_address: string, hop: number) => hop < (o.proxies ?? 0),
    bodyLimit: 512 * 1024,
  });

  await http.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], styleSrcAttr: ["'unsafe-inline'"], imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"],
        // Would break plain http://localhost use.
        upgradeInsecureRequests: null,
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  });
  await http.register(cookie);
  await http.register(rateLimit, {
    max: o.rateLimit ?? 900, timeWindow: '1 minute',
    // Only the data counts. Opening a page also loads a dozen of its own files.
    allowList: (req) => !req.url.startsWith('/api/'),
    errorResponseBuilder: () => new HttpError(429, 'יותר מדי בקשות. אפשר לנסות שוב בעוד כמה דקות.', 'throttled'),
  });

  http.addHook('onSend', async (req, reply) => {
    if (req.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
  });

  http.setErrorHandler((err: any, req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message, ...err.extra });
    if (err.statusCode === 413) return reply.code(413).send({ error: 'too_big', message: 'הקובץ או הטקסט גדולים מדי.' });
    if (err.statusCode >= 400 && err.statusCode < 500) return reply.code(err.statusCode).send({ error: 'invalid', message: 'הבקשה לא תקינה.' });
    req.log.error(err);
    return reply.code(500).send({ error: 'server', message: 'משהו השתבש בשרת. הנתונים שכבר נשמרו לא נפגעו; אפשר לנסות שוב.' });
  });

  const app: App = {
    http, db: o.db, now: o.now ?? (() => new Date()), poke: () => {}, vapid: await loadVapid(o.db), pushHosts: o.pushHosts ?? PUSH_SERVICES,
    deliver: (id, fresh) => void deliver(app, id, fresh).catch((e) => http.log.error(e)),
  };

  authRoutes(app, { signup: o.signup ?? true });
  meRoutes(app);
  studentRoutes(app);
  lessonRoutes(app);
  paymentRoutes(app);
  homeworkRoutes(app);
  overviewRoutes(app);
  backupRoutes(app);
  reminderRoutes(app);
  pushRoutes(app);

  const web = o.web && existsSync(join(o.web, 'index.html')) ? o.web : null;
  if (web) {
    await http.register(fastifyStatic, {
      root: web, cacheControl: false,
      setHeaders: (res, path) => {
        res.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }
  http.setNotFoundHandler((req, reply) => {
    if (/^\/(api|assets)\//.test(req.url) || req.method !== 'GET' || !web) return reply.code(404).send({ error: 'not_found', message: 'הכתובת לא קיימת.' });
    return reply.header('cache-control', 'no-cache').sendFile('index.html');
  });

  if (o.scheduler) {
    const stop = startScheduler(app);
    http.addHook('onClose', async () => stop());
  }
  await http.ready();
  return app;
}
