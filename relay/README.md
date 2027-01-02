# The squad relay

A small Cloudflare Worker that passes messages between the phones of one online squad in Late for Class. One Durable Object per four-letter code. It knows nothing about the game, stores nothing, and only answers pages from `oldfieldadamg.github.io` and `localhost`.

## Put it online

[Deploy to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/oldfieldadamg/HvZ_Rogue_Lite/tree/main/relay), or in this folder `npm install`, `npx wrangler login`, `npm run deploy`. Then put the address it shows (`https://hvz-relay.<your name>.workers.dev`) into `CONFIG.online.relay` in `config.js`. Opening that address in a browser says "The HvZ squad relay is running."

## What the free plan carries

Cloudflare's free plan allows 100,000 Durable Object requests a day, and 20 incoming messages count as one request; outgoing messages are free. In a run every phone sends 20 messages a second, so a full squad of four uses about 14,400 requests an hour: about 7 hours of four-player runs a day, or 14 hours for two players, all squads together. In the lobby and after a run phones send 4 a second.

That is the count for squads that stay on the relay. From the version with `crawl/direct.js` on, phones use the relay to find each other and then talk directly, one message in 10 seconds each, so the allowance lasts far longer; only players whose network blocks direct lines still use the relay for the whole run.

Past the limit online play stops until midnight UTC; the rest of the game is not affected, and nothing is charged on the free plan.

## Try it here

`npm install`, `npm run dev`, then `npm test` in a second window.
