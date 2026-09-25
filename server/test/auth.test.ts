import { DEMO_USER_EMAIL } from '@taskmaster/shared';
import { describe, expect, it } from 'vitest';
import { api, registerUser } from './helpers';

describe('auth', () => {
  it('registers a user, returns an access token and sets an httpOnly refresh cookie', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha Rao', email: 'Asha@Example.com', password: 'correct-horse-1' })
      .expect(201);

    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(typeof res.body.accessToken).toBe('string');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/tm_refresh=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Path=\/api\/auth/);
  });

  it('rejects invalid input with a consistent error shape', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(['name', 'email', 'password']),
    );
  });

  it('rejects duplicate emails', async () => {
    const body = { name: 'Dup User', email: 'dup@example.com', password: 'correct-horse-1' };
    await api().post('/api/auth/register').send(body).expect(201);
    const res = await api().post('/api/auth/register').send(body).expect(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials and rejects a wrong password', async () => {
    const u = await registerUser('Login User');
    await api()
      .post('/api/auth/login')
      .send({ email: u.user.email, password: 'correct-horse-1' })
      .expect(200);
    const res = await api()
      .post('/api/auth/login')
      .send({ email: u.user.email, password: 'wrong-password' })
      .expect(401);
    expect(res.body.error).toEqual({ code: 'UNAUTHORIZED', message: 'Invalid email or password' });
  });

  it('protects /me and returns the current user with a valid token', async () => {
    await api().get('/api/auth/me').expect(401);
    await api().get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);
    const u = await registerUser('Me User');
    const res = await api().get('/api/auth/me').set(u.auth).expect(200);
    expect(res.body.user.id).toBe(u.user.id);
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const u = await registerUser('Refresh User');

    const first = await api().post('/api/auth/refresh').set('Cookie', u.cookie).expect(200);
    expect(typeof first.body.accessToken).toBe('string');
    const rotated = String(first.headers['set-cookie']).split(';')[0];
    expect(rotated).not.toBe(u.cookie);

    // Reusing the original (already rotated) token is treated as theft.
    await api().post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
    // ...and the whole family, including the newest token, is revoked.
    await api().post('/api/auth/refresh').set('Cookie', rotated).expect(401);
  });

  it('treats a refresh without any cookie as "no session" (204)', async () => {
    await api().post('/api/auth/refresh').expect(204);
    await api().post('/api/auth/refresh').set('Cookie', 'tm_refresh=forged').expect(401);
  });

  it('logout revokes the refresh token', async () => {
    const u = await registerUser('Logout User');
    await api().post('/api/auth/logout').set('Cookie', u.cookie).expect(204);
    await api().post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
  });

  it('demo login seeds the demo workspace on first use', async () => {
    const res = await api().post('/api/auth/demo').expect(200);
    expect(res.body.user.email).toBe(DEMO_USER_EMAIL);
    const projects = await api()
      .get('/api/projects')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(projects.body.projects.length).toBeGreaterThanOrEqual(2);
    const atlas = projects.body.projects.find((p: { key: string }) => p.key === 'ATL');
    const tasks = await api()
      .get(`/api/projects/${atlas.id}/tasks`)
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(tasks.body.tasks).toHaveLength(30);
  });
});
