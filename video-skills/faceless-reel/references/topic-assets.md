# Topic assets (AI, crypto, tech, self-growth)

Acting 3D models from `assets/topic-kit.js` (shared with vour-adaptive: `topic3d.js`), dressed in the reel's preset palette. Each one acts out what it is. Pick by what the voiceover means; never a plain-text slide when a model below shows the idea.

```js
import { topic, place } from "./topic-kit.js";
const kb = place(topic("keyboard", { palette: "cyber-purple", word: "opencode" }), "lower");
scene.add(kb);
// renderAt(t): kb.visible = t >= on && t < off; if (kb.visible) kb.userData.anim(t - on, off - on);
```

| Topic | ids |
|---|---|
| self | `checklist`, `aware`, `brain`, `eye` |
| AI | `neural`, `robot`, `chat`, `sparkle`, `brain`, `eye`, `codewin` |
| Crypto | `coin`, `diamond`, `wallet`, `blocks`, `candles`, `key`, `exchange` |
| Tech | `keyboard`, `laptop`, `cloud`, `codewin`, `gear`, `shield`, `rocket`, `plug`, `mobile`, `rack` |

| id | looks like | means (English and Indonesian) |
|---|---|---|
| `checklist` | a weekly tracker card titled MY HABITS with day boxes M T W T F S S that get ticked one by one and a progress bar | habit, habits, routine, routines, daily, discipline, consistency, consistent, streak, tracker, track, checklist |
| `aware` | a head-and-shoulders bust with a chrome halo ring, a light orbiting the head and rings expanding outward | aware, awareness, conscious, consciousness, mindful, mindfulness, self, reflect, reflection, realization, realise, realize |
| `brain` | a pale lobed brain with two hemispheres and small pulses running across it | brain, mind, mental, mentally, think, thinking, thought, thoughts, psychology, memory, smart, intelligence |
| `eye` | a single eye with an iris that looks around, then blinks | eye, see, seeing, vision, visual, watch, watching, look, looking, observe, view, perspective |
| `neural` | three layers of nodes joined by lines that light up layer by layer | ai, neural, network, model, models, llm, deep, learning, machine, ml, gpt, training |
| `robot` | a friendly robot head with a screen face, two blinking eyes and an antenna | agen, robot, bot, agent, agents, assistant, automation, automate, automated, autonomous, android, asisten |
| `chat` | a question bubble, then a reply bubble whose three dots type | chat, chatbot, ask, asking, question, answer, reply, message, conversation, talk, prompt, prompts |
| `sparkle` | a large chrome four-point sparkle star with two small ones twinkling | magic, generate, generative, new, spark, sparkle, create, creative, idea, amazing, wow, ajaib |
| `coin` | a thick chrome coin with a ₿ glyph on its face, spinning to face the camera | bitcoin, btc, crypto, cryptocurrency, coin, coins, token, tokens, satoshi, money, currency, koin |
| `diamond` | a chrome octahedron crystal with a dark core, floating and turning | ethereum, eth, nft, nfts, gem, diamond, asset, assets, digital, value, web3, permata |
| `wallet` | a dark wallet whose flap opens while a ₿ coin slides in | wallet, wallets, savings, save, saving, hold, hodl, store, portfolio, funds, dompet, tabung |
| `blocks` | four cubes appearing left to right, joined by short chain links | blockchain, block, blocks, ledger, decentralized, decentralised, chain, onchain, transaction, transactions, mining, miner |
| `candles` | a candlestick chart whose candles grow one by one, trending up to an arrow | chart, charts, trading, trade, trader, price, prices, market, markets, candle, candles, pump |
| `key` | a chrome key with a round bow and teeth that turns | key, keys, private, seed, password, passwords, access, unlock, login, credential, kunci, sandi |
| `exchange` | two curved arrows chasing each other in a circle | exchange, swap, trade, convert, conversion, transfer, sync, cycle, loop, tukar, konversi, transfer |
| `keyboard` | a keyboard with letter legends whose keys press one by one, typing the beat keyword | keyboard, type, typing, typed, write, writing, keys, input, ketik, mengetik, menulis, keyboard |
| `laptop` | a laptop that opens to a dark screen where lines of code are written | laptop, computer, pc, work, working, develop, development, build, building, macbook, notebook, komputer |
| `cloud` | a puffy white cloud with an arrow rising into it | cloud, upload, uploading, sync, online, storage, backup, saas, internet, awan, unggah, daring |
| `codewin` | a dark code editor window with a </> mark and code lines appearing | code, coding, coder, script, scripts, programming, program, developer, developers, api, apis, software |
| `gear` | two meshing gears turning against each other | gear, gears, settings, setting, system, process, mechanism, engineering, engine, workflow, configure, config |
| `shield` | a dark shield on which a white check mark lands | security, secure, safe, safety, protect, protection, protected, privacy, defend, defense, trust, verified |
| `rocket` | a white rocket with fins lifting off over a flickering flame | rocket, launch, launching, growth, grow, fast, faster, speed, scale, scaling, boost, start |
| `plug` | a plug sliding into a wall socket | plug, plugin, plugins, integrate, integration, connect, connector, power, socket, hook, mcp, colokan |
| `mobile` | a smartphone with an app icon grid and a tap ripple on one icon | mobile, phone, smartphone, app, apps, android, iphone, tap, ponsel, hp, aplikasi |
| `rack` | a dark server rack whose status lights blink row by row | datacenter, rack, racks, infrastructure, compute, gpu, gpus, cluster, node, nodes, pusat, infrastruktur |

Enumerations ("3 foundations of AI", "4 models"): one card per item in a 2x2 or 1x3 grid, each card a small topic model or an icon above the item word (the speaker's word, never invented). Product names (Claude, GPT, Gemini) are text label cards with a coloured dot: no trademarked logos.
