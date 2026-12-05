import { Redis } from '@upstash/redis';
import { handleContent, send } from './_lib.js';

const KEY = 'portfolio:content';
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const store = {
  get: async () => (redis ? redis.get(KEY) : null),
  set: async (value) => {
    if (!redis) throw new Error('Storage is not connected (Upstash Redis env vars missing)');
    await redis.set(KEY, value);
  },
};

export default async function handler(req, res) {
  try {
    const r = await handleContent(
      { method: req.method, authorization: req.headers.authorization, body: req.body },
      store,
      process.env.ADMIN_PASSWORD_HASH,
    );
    send(res, r);
  } catch (e) {
    send(res, { status: 500, json: { error: e.message } });
  }
}
