import { describe, expect, it } from 'vitest';
import { api } from './helpers';

describe('app', () => {
  it('reports health', async () => {
    const res = await api().get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('returns JSON 404s for unknown routes', async () => {
    const res = await api().get('/api/nope').set('Authorization', 'Bearer x').expect(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    const root = await api().get('/nope').expect(404);
    expect(root.body.error.code).toBe('NOT_FOUND');
  });

  it('handles malformed JSON bodies', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('sets security headers', async () => {
    const res = await api().get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
