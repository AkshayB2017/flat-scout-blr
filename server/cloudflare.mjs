// The Cloudflare server. Cloudflare sends the files in public/ itself, so only /api/ addresses reach this code.
// Settings are in wrangler.jsonc.
import { DurableObject } from 'cloudflare:workers';
import config from './config.js';
import limits from './limits.js';
import api from './api.js';

const json = ({ code, data }) => Response.json(data, { status: code, headers: { ...config.SECURITY_HEADERS, 'Cache-Control': 'no-store' } });

// Cloudflare runs many copies of a server at once. Every call goes through this single object instead,
// so the daily Ola limit, the visitor limit and the 1-request-a-second queue count everyone together.
export class Api extends DurableObject {
  constructor(state, env) {
    super(state, env);
    // Cloudflare clears memory when the site is quiet, so the day's Ola count is also written down.
    limits.keepUsage(state.storage.kv.get('ola'), usage => state.storage.kv.put('ola', usage));
  }

  async fetch(request) {
    // Cloudflare sets this header itself, so a visitor cannot pretend to be someone else.
    return json(await api.answer(new URL(request.url), request.headers.get('CF-Connecting-IP') || 'unknown'));
  }
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ code: 405, data: { error: 'Not allowed' } });
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    return env.API.get(env.API.idFromName('all'), { locationHint: 'apac' }).fetch(request);
  },
};
