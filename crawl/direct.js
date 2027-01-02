'use strict';
// Straight from phone to phone. CrawlDirect.wrap(relay) takes the connection through our relay and gives back one that works the same
// (send, onmsg, onleft, close: see crawl/net.js). The phones use the relay to find each other, then talk directly (WebRTC). What goes
// directly costs nothing and is faster. Where two phones can't reach each other, on some mobile and office networks, or while a
// direct line is broken, messages go through the relay as before. Both can be used at once: each message goes wherever it is needed.
const CrawlDirect = (() => {
  const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];      // they only tell a phone its own address on the internet
  const FRESH = 1500, SAME = 700, LOST = 6000, TRY = 12000, AGAIN = [3000, 8000, 20000, 60000];      // ms
  function wrap(relay, o) {
    o = Object.assign({ RTC: typeof RTCPeerConnection === 'undefined' ? null : RTCPeerConnection, now: () => performance.now() }, o); if (!relay || !relay.id || !o.RTC) return relay;
    const peers = new Map(), me = relay.id, now = o.now; let relayed = -1e9, shut = false, count = 0;
    const open = (p) => !!(p.dc && p.dc.readyState === 'open'), good = (p) => open(p) && now() - p.heard < FRESH;      // good: this phone answers directly right now
    const hang = (p) => { const { pc, dc } = p; p.pc = p.dc = null; if (dc) dc.onopen = dc.onmessage = dc.onclose = null; if (pc) { pc.onconnectionstatechange = pc.ondatachannel = null; try { pc.close(); } catch (e) { /* closed already */ } } };
    const L = { id: me, others: relay.others, get lost() { return relay.lost; } };
    function peer(id) { let p = peers.get(id); if (!p) { p = { id, pc: null, dc: null, n: 0, tries: 0, next: now(), heard: -1e9, seen: now(), host: false, gone: false }; peers.set(id, p); } return p; }
    function forget(p, say) { hang(p); peers.delete(p.id); if (say && L.onleft) L.onleft(p.id); }
    function fail(p) { hang(p); p.next = now() + AGAIN[Math.min(p.tries++, AGAIN.length - 1)]; }
    function line(p, n) {
      hang(p); p.n = n; p.began = now(); const pc = p.pc = new o.RTC({ iceServers: ICE });
      pc.onconnectionstatechange = () => { if (p.pc === pc && /failed|closed/.test(pc.connectionState)) fail(p); }; return pc;
    }
    function use(p, dc) {
      p.dc = dc; dc.onopen = () => { p.heard = now(); p.tries = 0; }; dc.onclose = () => { if (p.dc === dc) fail(p); };
      dc.onmessage = (e) => { if (p.dc !== dc || typeof e.data !== 'string' || e.data.length > 8000) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m) return; p.heard = now(); p.host = typeof m.h === 'string'; if (L.onmsg) L.onmsg(p.id, m); };
    }
    // every address goes into one letter: wait until the phone knows them all, but not for long
    const gathered = (pc, ms) => new Promise((done) => { if (pc.iceGatheringState === 'complete') return done(); const t = setTimeout(done, ms); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }; });
    const letter = (p, pc, k) => { if (p.pc === pc && !shut) relay.send({ d: { to: p.id, n: p.n, k, s: pc.localDescription.sdp.split('\r\n').filter((l) => !/^a=candidate:\S+ \d+ tcp /i.test(l)).join('\r\n') } }); };
    const wait = (p) => (p.tries ? 4000 : 1500);
    async function call(p) { const pc = line(p, ++count + Math.floor(Math.random() * 1e6) * 1000); try { use(p, pc.createDataChannel('squad', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc, wait(p)); letter(p, pc, 'offer'); } catch (e) { if (p.pc === pc) fail(p); } }
    async function signal(from, d) {
      if (!d || d.to !== me || typeof d.s !== 'string') return; const p = peer(from); p.seen = now(); let pc = p.pc;
      try {
        if (d.k === 'offer' && from < me) { pc = line(p, d.n); pc.ondatachannel = (e) => { if (p.pc === pc) use(p, e.channel); }; await pc.setRemoteDescription({ type: 'offer', sdp: d.s }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc, wait(p)); letter(p, pc, 'answer'); }
        else if (d.k === 'answer' && pc && d.n === p.n && pc.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: d.s });
      } catch (e) { if (pc && p.pc === pc) fail(p); }
    }
    relay.onmsg = (from, m) => {
      if (shut || !m) return; if (m.d) { signal(from, m.d); return; } const p = peer(from); p.seen = now(); p.gone = false; p.host = typeof m.h === 'string';
      if (open(p) && now() - p.heard < SAME) return;      // the same words already came directly, and these are older
      if (L.onmsg) L.onmsg(from, m);
    };
    relay.onleft = (from) => { const p = peers.get(from); if (p && good(p)) p.gone = true; else if (p) forget(p, true); else if (L.onleft) L.onleft(from); };      // left the relay, but still talking to us: that is fine
    function look() {
      const t = now(); for (const p of [...peers.values()]) {
        if (p.gone && !good(p)) { forget(p, true); continue; } if (t - Math.max(p.heard, p.seen) > LOST) { forget(p); continue; }
        if (p.pc && !open(p) && t - p.began > TRY) fail(p); else if (open(p) && !good(p) && t - Math.max(p.heard, p.began) > 4000) fail(p);
        if (me < p.id && !p.pc && t >= p.next) call(p);      // of two phones, the one with the smaller id calls
      }
    }
    L.send = (m) => {
      if (shut) return; look(); const t = now(), text = JSON.stringify(m), host = typeof m.h === 'string'; let need = !peers.size, some = false;
      for (const p of peers.values()) { if (open(p) && p.dc.bufferedAmount < 20000) try { p.dc.send(text); } catch (e) { /* closing just now */ } if (!good(p)) { some = true; if (host || p.host) need = true; } }
      // the run itself must arrive; between two guests a sign of life is enough; and now and then the relay hears that we are still here
      if (need || t - relayed > (some ? 1000 : 10000)) { relayed = t; relay.send(m); }
    };
    L.close = () => { shut = true; for (const p of [...peers.values()]) hang(p); peers.clear(); relay.close(); };
    L.via = () => { const l = [...peers.values()], h = l.filter((p) => p.host), q = h.length ? h : l; return !q.length ? '' : q.every(good) ? 'direct' : 'relay'; };      // how the run travels: for the corner of the screen
    L.peers = peers; return L;
  }
  return { wrap };
})();
if (typeof module !== 'undefined') module.exports = CrawlDirect;
