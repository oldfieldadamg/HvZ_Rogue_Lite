// The go-between for online squads (Late for Class). It runs on Cloudflare; the game's page finds it through CONFIG.online.relay.
// One Room per squad code. A Room passes on what each phone sends to the other phones in it, and nothing else:
// it does not know the rules of the game, keeps nothing and writes nothing down.
//   phone to room:  wss://<address>/r/<CODE>?id=<made up by the page>     then any text up to MAX characters
//   room to phone:  '!<n>' once, n others are here     '<id> <text>' somebody sent this     '<id>' alone: that one has left
import { DurableObject } from 'cloudflare:workers';

const MAX = 6000, PHONES = 8, PER_SECOND = 60;      // a squad is 4; the rest is room for somebody whose old connection still hangs
const ours = (o) => o === 'https://oldfieldadamg.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || '');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = /^\/r\/([A-Z]{4})$/.exec(url.pathname);
    if (url.pathname === '/') return new Response('The HvZ squad relay is running.', { headers: { 'access-control-allow-origin': '*' } });
    if (!m || !/^[a-z0-9]{6,24}$/.test(url.searchParams.get('id') || '')) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!ours(req.headers.get('Origin'))) return new Response('Only for the game', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  async fetch(req) {
    const id = new URL(req.url).searchParams.get('id'), old = this.ctx.getWebSockets(id);
    for (const w of old) { w.serializeAttachment({ id, gone: true }); try { w.close(4000, 'replaced'); } catch (e) { /* already closed */ } }      // the same page again, on a new connection
    const here = this.here(); if (here.length >= PHONES) return new Response('Full', { status: 409 });
    const { 0: phone, 1: room } = new WebSocketPair();
    this.ctx.acceptWebSocket(room, [id]); room.serializeAttachment({ id }); room.send('!' + here.length);      // accepted this way, an idle room costs nothing
    return new Response(null, { status: 101, webSocket: phone });
  }
  here() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1 && !(w.deserializeAttachment() || {}).gone); }
  pass(from, text) { for (const w of this.here()) if (w !== from) try { w.send(text); } catch (e) { /* closing just now */ } }
  webSocketMessage(ws, text) {
    const a = ws.deserializeAttachment() || {}; if (a.gone) return;
    const now = Date.now(); this.rate = this.rate || new Map(); const r = this.rate.get(a.id) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } r.n++; this.rate.set(a.id, r);
    if (typeof text !== 'string' || text.length > MAX) { this.bye(ws, 1009); return; }
    if (r.n > PER_SECOND * 3) { this.bye(ws, 1008); return; } if (r.n > PER_SECOND) return;      // a burst after a stall is fine, a flood is not
    this.pass(ws, a.id + ' ' + text);
  }
  webSocketClose(ws) { this.bye(ws, 1000); }
  webSocketError(ws) { this.bye(ws, 1011); }
  bye(ws, code) {
    const a = ws.deserializeAttachment() || {}; try { ws.close(code); } catch (e) { /* already closed */ }
    if (a.gone || !a.id) return; ws.serializeAttachment({ id: a.id, gone: true }); if (this.rate) this.rate.delete(a.id); this.pass(ws, a.id);
  }
}
