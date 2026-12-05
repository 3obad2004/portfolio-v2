import { Redis } from '@upstash/redis';
import { handleMessage, send } from './_lib.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;
const KEY = 'portfolio:messages'; // hash: id -> message JSON

const store = {
  hit: async (ip) => {
    const k = `portfolio:rate:${ip}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, 3600);
    return n;
  },
  add: (msg) => redis.hset(KEY, { [msg.id]: JSON.stringify(msg) }),
  list: async () => Object.values((await redis.hgetall(KEY)) || {}).map((v) => (typeof v === 'string' ? JSON.parse(v) : v)),
  remove: (id) => redis.hdel(KEY, id),
};

export default async function handler(req, res) {
  try {
    if (!redis) return send(res, { status: 500, json: { error: 'Storage is not connected' } });
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress;
    send(res, await handleMessage(
      { method: req.method, authorization: req.headers.authorization, body: req.body, ip, query: req.query },
      store, process.env.ADMIN_PASSWORD_HASH,
    ));
  } catch (e) {
    send(res, { status: 500, json: { error: e.message } });
  }
}
