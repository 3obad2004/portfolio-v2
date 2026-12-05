import { Redis } from '@upstash/redis';
import { handleContent, send } from './_lib.js';

const KEY = 'portfolio:content';
const REV_KEY = 'portfolio:rev';
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// Compare-and-set in one atomic step on the Redis server: only write if the
// stored revision still equals the one the edit started from.
// Returns the new revision, or -(current + 1) on conflict.
const CAS = `
local rev = tonumber(redis.call('GET', KEYS[2]) or '0')
if rev ~= tonumber(ARGV[1]) then return -(rev + 1) end
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], rev + 1)
return rev + 1
`;

const store = {
  get: async () => {
    if (!redis) return { content: null, rev: 0 };
    const [content, rev] = await redis.mget(KEY, REV_KEY);
    return { content: content ?? null, rev: Number(rev) || 0 };
  },
  compareAndSet: async (baseRev, content) => {
    if (!redis) throw new Error('Storage is not connected (Upstash Redis env vars missing)');
    // Strings are sent as-is, so the stored value is plain JSON that GET parses back.
    const r = Number(await redis.eval(CAS, [KEY, REV_KEY], [String(baseRev), JSON.stringify(content)]));
    return r > 0 ? { ok: true, rev: r } : { ok: false, rev: -r - 1 };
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
