import { z } from 'zod';
import { type App, f, parse, settingsSchema } from '../http.ts';
import type { Me } from '../../shared/types.ts';

export function meRoutes(app: App) {
  const { http, db } = app;

  http.get('/api/me', async (req): Promise<Me> => ({ ...req.teacher, vapid_public_key: app.vapid.publicKey }));

  http.patch('/api/me', async (req) => {
    const b = parse(z.object({ name: f.name.optional(), timezone: f.timezone.optional(), settings: settingsSchema.partial().optional() }), req.body);
    const t = req.teacher;
    await db.query('update teachers set name = $2, timezone = $3, settings = $4::jsonb where id = $1',
      [t.id, b.name ?? t.name, b.timezone ?? t.timezone, JSON.stringify({ ...t.settings, ...b.settings })]);
    app.poke();
    return { ok: true };
  });
}
