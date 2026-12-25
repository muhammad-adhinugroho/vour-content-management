// Logos of the AI and coding products a video talks about. The marks are in brands/*.svg (small, in git), written by
// `kit.mjs import-logos` from the packages named in brands/LICENSES.md. Pure data and functions, no I/O.
//
// A logo is only for a product the speaker names or an attachment shows. Its shape and colours stay as they are.

/** id | title | source file | tile colour | ink | words the speaker says (or the transcript mishears), comma separated | options
 *  source: lobe:<file> (@lobehub/icons-static-svg), simple:<file> (simple-icons), devicon:<file>
 *  ink: the colour of a one-colour mark; "-" when the file carries its own colours
 *  options: fit=<share of the tile the mark fills, 0.62 by default> */
const BRANDS = `
claude | Claude | lobe:claude | #D97757 | #FFFFFF | claude, klod, klaud, kloud, closd, cloud ai, claude ai
claude-code | Claude Code | lobe:claudecode-color | #FAF9F5 | - | claude code, klod kode, klod kod, cloud code, klaud kode
anthropic | Anthropic | lobe:anthropic | #F0EEE6 | #141413 | anthropic, antropik, entropik
openai | OpenAI | lobe:openai | #FFFFFF | #000000 | chatgpt, chat gpt, cet gpt, ccpd, cat gpt, chat jpt, chat gbt, gpt, openai, open ai
codex | Codex | lobe:codex-color | #FFFFFF | - | codex, kodeks, kodex | fit=1
gemini | Gemini | lobe:gemini-color | #FFFFFF | - | gemini, jemini, geminai, jeminai, google gemini
gemini-cli | Gemini CLI | lobe:geminicli-color | #1E1E2E | - | gemini cli, jemini cli | fit=1
google | Google | lobe:google-color | #FFFFFF | - | google, gugel
notebooklm | NotebookLM | lobe:notebooklm | #FFFFFF | #000000 | notebooklm, notebook lm
copilot | Microsoft Copilot | lobe:copilot-color | #FFFFFF | - | microsoft copilot, copilot
github-copilot | GitHub Copilot | lobe:githubcopilot | #181717 | #FFFFFF | github copilot, git hub copilot, copilot
cursor | Cursor | lobe:cursor | #14120B | #EDECEC | cursor, kursor
windsurf | Windsurf | lobe:windsurf | #FFFFFF | #0B100F | windsurf, wind surf
antigravity | Antigravity | lobe:antigravity-color | #FFFFFF | - | antigravity, anti gravity, antigraviti
opencode | OpenCode | lobe:opencode | #131010 | #FFFFFF | opencode, open code, open kode
cline | Cline | lobe:cline | #FFFFFF | #111111 | cline, klain
trae | Trae | lobe:trae-color | #0B0B0B | - | trae, trei
deepseek | DeepSeek | lobe:deepseek-color | #FFFFFF | - | deepseek, deep seek, dipsik, dip sik
qwen | Qwen | lobe:qwen-color | #FFFFFF | - | qwen, kuen, quen, qwen code
kimi | Kimi | lobe:kimi | #000000 | #FFFFFF | kimi, moonshot
mistral | Mistral | lobe:mistral-color | #FFFFFF | - | mistral
meta | Meta | lobe:meta-color | #FFFFFF | - | meta, llama
ollama | Ollama | lobe:ollama | #FFFFFF | #000000 | ollama, olama
huggingface | Hugging Face | lobe:huggingface-color | #FFFFFF | - | hugging face, huggingface, haging fes
perplexity | Perplexity | lobe:perplexity-color | #091717 | - | perplexity, perpleksiti
grok | Grok | lobe:grok | #000000 | #FFFFFF | grok, grook
xai | xAI | lobe:xai | #000000 | #FFFFFF | xai, x ai
openrouter | OpenRouter | lobe:openrouter-color | #0B0B0B | - | openrouter, open router
lovable | Lovable | lobe:lovable-color | #FFFFFF | - | lovable, lovabel
v0 | v0 | lobe:v0 | #000000 | #FFFFFF | v0, vi zero, v zero
replit | Replit | lobe:replit-color | #FFFFFF | - | replit, repl it
midjourney | Midjourney | lobe:midjourney | #FFFFFF | #000000 | midjourney, mid journey
runway | Runway | lobe:runway | #000000 | #FFFFFF | runway
elevenlabs | ElevenLabs | lobe:elevenlabs | #FFFFFF | #000000 | elevenlabs, eleven labs
suno | Suno | lobe:suno | #000000 | #FFFFFF | suno
langchain | LangChain | lobe:langchain-color | #0B1D33 | - | langchain, lang chain
n8n | n8n | lobe:n8n-color | #FFFFFF | - | n8n, n eight n, en eit en, naten
mcp | MCP | lobe:mcp | #FFFFFF | #000000 | mcp, em si pi, model context protocol
manus | Manus | lobe:manus | #FFFFFF | #34322D | manus
minimax | MiniMax | lobe:minimax-color | #FFFFFF | - | minimax, mini max
zai | Z.ai | lobe:zai | #1F1F1F | #FFFFFF | z.ai, zai, glm
groq | Groq | lobe:groq | #F55036 | #FFFFFF | groq
nvidia | NVIDIA | lobe:nvidia-color | #FFFFFF | - | nvidia, envidia
microsoft | Microsoft | lobe:microsoft-color | #FFFFFF | - | microsoft, maikrosof
azure | Azure | lobe:azure-color | #FFFFFF | - | azure, azur
aws | AWS | lobe:aws-color | #FFFFFF | #232F3E | aws, amazon web services | fit=0.74
notion | Notion | lobe:notion | #FFFFFF | #000000 | notion, nosion
figma | Figma | lobe:figma-color | #FFFFFF | - | figma
vercel | Vercel | lobe:vercel | #000000 | #FFFFFF | vercel, versel
github | GitHub | simple:github | #181717 | #FFFFFF | github, git hub, githab, repo, repository, open source
gitlab | GitLab | simple:gitlab | #FFFFFF | #FC6D26 | gitlab, git lab
git | Git | simple:git | #FFFFFF | #F03C2E | git, commit, branch
vscode | VS Code | devicon:vscode-original | #FFFFFF | - | vscode, vs code, visual studio code, vi es code
docker | Docker | simple:docker | #FFFFFF | #6172FF | docker, doker, container
kubernetes | Kubernetes | simple:kubernetes | #326CE5 | #FFFFFF | kubernetes, k8s
npm | npm | simple:npm | #FFFFFF | #CB3837 | npm, en pi em
pnpm | pnpm | simple:pnpm | #FFFFFF | #F69220 | pnpm
bun | Bun | simple:bun | #FBF0DF | #000000 | bun
deno | Deno | simple:deno | #FFFFFF | #000000 | deno
nodejs | Node.js | simple:nodedotjs | #FFFFFF | #5FA04E | node, nodejs, node js
typescript | TypeScript | simple:typescript | #FFFFFF | #3178C6 | typescript, type script, taipskrip | fit=1
javascript | JavaScript | simple:javascript | #000000 | #F7DF1E | javascript, java script, js | fit=1
python | Python | simple:python | #FFFFFF | #3776AB | python, paiton, piton
rust | Rust | simple:rust | #FFFFFF | #000000 | rust
go | Go | simple:go | #FFFFFF | #00ADD8 | golang, go lang, go | fit=0.78
php | PHP | simple:php | #777BB4 | #FFFFFF | php, pe ha pe | fit=0.78
laravel | Laravel | simple:laravel | #FFFFFF | #FF2D20 | laravel, larafel
react | React | simple:react | #20232A | #61DAFB | react, react js, reactjs, riak
nextjs | Next.js | simple:nextdotjs | #FFFFFF | #000000 | next, nextjs, next js
nuxt | Nuxt | simple:nuxt | #020420 | #00DC82 | nuxt, nuxt js
svelte | Svelte | simple:svelte | #FFFFFF | #FF3E00 | svelte, svelt
angular | Angular | simple:angular | #FFFFFF | #0F0F11 | angular
astro | Astro | simple:astro | #17191E | #FFFFFF | astro
tailwind | Tailwind CSS | simple:tailwindcss | #0B1120 | #06B6D4 | tailwind, tailwind css, telwin
vite | Vite | simple:vite | #FFFFFF | #9135FF | vite, vit
postgresql | PostgreSQL | simple:postgresql | #FFFFFF | #4169E1 | postgres, postgresql, postgre
mysql | MySQL | simple:mysql | #FFFFFF | #4479A1 | mysql, my sql | fit=0.78
sqlite | SQLite | simple:sqlite | #FFFFFF | #003B57 | sqlite, sq lite
mongodb | MongoDB | simple:mongodb | #FFFFFF | #47A248 | mongodb, mongo
redis | Redis | simple:redis | #FFFFFF | #FF4438 | redis
supabase | Supabase | simple:supabase | #1C1C1C | #3FCF8E | supabase, supabes
firebase | Firebase | simple:firebase | #FFFFFF | #DD2C00 | firebase, fairbes
netlify | Netlify | simple:netlify | #FFFFFF | #000000 | netlify
cloudflare | Cloudflare | simple:cloudflare | #FFFFFF | #F38020 | cloudflare, cloud flare, klaudfler | fit=0.76
linux | Linux | simple:linux | #FCC624 | #000000 | linux, linuk
ubuntu | Ubuntu | simple:ubuntu | #E95420 | #FFFFFF | ubuntu
apple | Apple | simple:apple | #FFFFFF | #000000 | apple, macos, mac os, macbook, iphone, ios
android | Android | simple:android | #FFFFFF | #3DDC84 | android
homebrew | Homebrew | simple:homebrew | #FFFFFF | #FBB040 | homebrew, brew
postman | Postman | simple:postman | #FFFFFF | #FF6C37 | postman
prisma | Prisma | simple:prisma | #FFFFFF | #2D3748 | prisma
nestjs | NestJS | simple:nestjs | #FFFFFF | #E0234E | nest, nestjs, nest js
graphql | GraphQL | simple:graphql | #FFFFFF | #E10098 | graphql, graph ql
zed | Zed | simple:zedindustries | #FFFFFF | #084CCF | zed
neovim | Neovim | simple:neovim | #FFFFFF | #57A143 | neovim, neo vim, vim
jetbrains | JetBrains | simple:jetbrains | #000000 | #FFFFFF | jetbrains, jet brains
xcode | Xcode | simple:xcode | #147EFB | #FFFFFF | xcode, x code
swift | Swift | simple:swift | #F05138 | #FFFFFF | swift, swiftui
flutter | Flutter | simple:flutter | #FFFFFF | #02569B | flutter, flater
kotlin | Kotlin | simple:kotlin | #FFFFFF | #7F52FF | kotlin
threejs | three.js | simple:threedotjs | #FFFFFF | #000000 | three js, threejs, three.js
blender | Blender | simple:blender | #FFFFFF | #E87D0D | blender
ffmpeg | FFmpeg | simple:ffmpeg | #FFFFFF | #007808 | ffmpeg, ff mpeg
obsidian | Obsidian | simple:obsidian | #FFFFFF | #7C3AED | obsidian
raycast | Raycast | simple:raycast | #FFFFFF | #FF6363 | raycast, ray cast
warp | Warp | simple:warp | #FFFFFF | #01A4FF | warp
bash | Bash | simple:gnubash | #FFFFFF | #4EAA25 | bash, shell, terminal
chrome | Google Chrome | simple:googlechrome | #FFFFFF | #4285F4 | chrome, google chrome, krom
youtube | YouTube | simple:youtube | #FFFFFF | #FF0000 | youtube, yutub | fit=0.76
instagram | Instagram | simple:instagram | #FF0069 | #FFFFFF | instagram, ig, reels
tiktok | TikTok | simple:tiktok | #000000 | #FFFFFF | tiktok, tik tok
x | X | simple:x | #000000 | #FFFFFF | twitter, x
reddit | Reddit | simple:reddit | #FFFFFF | #FF4500 | reddit
producthunt | Product Hunt | simple:producthunt | #FFFFFF | #DA552F | product hunt, producthunt
`;

/** Logos whose drawing has its own licence: the credit goes into the video's description. */
const CREDITS = {
  git: 'Git logo by Jason Long, CC BY 3.0',
  angular: 'Angular logo by Google, CC BY 4.0',
  android: 'Android robot by Google, CC BY 3.0',
  php: 'PHP logo by Colin Viebrock, CC BY-SA 4.0',
  rust: 'Rust logo by the Rust Foundation, CC BY-SA 4.0',
  neovim: 'Neovim logo by Jason Long, CC BY-SA 3.0',
};

export const BRAND_CATALOG = BRANDS.trim().split('\n').map((line) => {
  const [id, title, source, tile, ink, words, options = ''] = line.split('|').map((s) => s.trim());
  const fit = Number(/fit=([\d.]+)/.exec(options)?.[1] ?? 0.62);
  return { id, title, source, tile, ink: ink === '-' ? null : ink, fit, words: words.split(',').map((w) => w.trim()), ...(CREDITS[id] ? { credit: CREDITS[id] } : {}) };
});
const BY_ID = new Map(BRAND_CATALOG.map((b) => [b.id, b]));
export const brandInfo = (id) => BY_ID.get(id) ?? null;

const plain = (s) => ` ${String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** The logos a line names, most specific phrase first: "claude code" finds Claude Code before Claude. */
export function findBrands(line) {
  const text = plain(line);
  return BRAND_CATALOG
    .map((b) => ({ ...b, hits: [b.id.replaceAll('-', ' '), ...b.words].filter((w) => text.includes(plain(w))) }))
    .filter((b) => b.hits.length)
    .map((b) => ({ ...b, hits: [...new Set(b.hits)], score: Math.max(...b.hits.map((h) => plain(h).length)) }))
    .sort((a, b) => b.score - a.score);
}

/** One logo file made ready for the page: a square drawing at a fixed size, its one-colour mark in the ink. */
export function cleanSvg(raw, { ink }) {
  const viewBox = /viewBox="([^"]+)"/.exec(raw)?.[1];
  if (!viewBox) throw new Error('no viewBox');
  const root = /<svg[^>]*>/.exec(raw)[0];
  const rule = /fill-rule="[^"]+"/.exec(root)?.[0] ?? '';
  const inner = raw.slice(raw.indexOf(root) + root.length, raw.lastIndexOf('</svg>')).replace(/<title>[\s\S]*?<\/title>/, '');
  const body = ink ? inner.replaceAll('currentColor', ink) : inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${viewBox}"${ink ? ` fill="${ink}"` : ''}${rule ? ` ${rule}` : ''}>${body.trim()}</svg>\n`;
}
