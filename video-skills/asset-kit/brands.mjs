// Logos of the AI and coding products a video talks about. The marks are in brands/*.svg (small, in git), written by
// `kit.mjs import-logos` from the packages named in brands/LICENSES.md. Pure data and functions, no I/O.
//
// A logo is only for a product the speaker names or an attachment shows. Its shape and colours stay as they are.

/** id | title | source file | tile colour | ink | words the speaker says (or the transcript mishears), comma separated | options
 *  source: lobe:<file> (@lobehub/icons-static-svg), simple:<file> (simple-icons), devicon:<file>, thesvg:<id>/<variant>
 *  ink: the colour of a one-colour mark; "-" when the file carries its own colours
 *  options: fit=<share of the tile the mark fills, 0.62 by default> · loose (its name is also an everyday word) */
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
slack | Slack | thesvg:slack/default | #FFFFFF | - | slack, slek
linkedin | LinkedIn | thesvg:linkedin/default | #FFFFFF | - | linkedin, linked in, linkdin
windows | Windows | devicon:windows11-original | #FFFFFF | - | windows, windos
playwright | Playwright | thesvg:playwright/default | #FFFFFF | - | playwright, play wright
ahrefs | Ahrefs | thesvg:ahrefs/default | #FFFFFF | - | ahrefs, ahref
apollo-io | Apollo.io | thesvg:apollodotio/default | #111111 | - | apollo io, apollo
localsend | LocalSend | thesvg:localsend/default | #FFFFFF | - | localsend, local send
nike | Nike | thesvg:nike/default | #FFFFFF | - | nike, naiki | fit=0.8
coca-cola | Coca-Cola | thesvg:coca-cola/default | #FFFFFF | - | coca cola, cocacola, koka kola | fit=0.8
starbucks | Starbucks | thesvg:starbucks/default | #FFFFFF | - | starbucks, starbak | fit=0.72
amazon | Amazon | thesvg:amazon/default | #FFFFFF | - | amazon | fit=0.8
tesla | Tesla | thesvg:tesla/default | #FFFFFF | - | tesla
google-ai-studio | Google AI Studio | lobe:aistudio | #FFFFFF | #000000 | ai studio, google ai studio
google-colab | Google Colab | lobe:colab-color | #FFFFFF | - | colab, google colab, kolab
deepmind | Google DeepMind | lobe:deepmind-color | #FFFFFF | - | deepmind, deep mind
gemma | Gemma | lobe:gemma-color | #FFFFFF | - | gemma
vertex-ai | Vertex AI | lobe:vertexai-color | #FFFFFF | - | vertex ai, vertex
nano-banana | Nano Banana | lobe:nanobanana-color | #FFFFFF | - | nano banana
google-jules | Jules | simple:googlejules | #FFFFFF | #715CD7 | google jules, jules
kaggle | Kaggle | simple:kaggle | #FFFFFF | #20BEFF | kaggle | fit=0.8
google-apps-script | Google Apps Script | simple:googleappsscript | #FFFFFF | #4285F4 | apps script, app script
bigquery | BigQuery | simple:googlebigquery | #FFFFFF | #669DF6 | bigquery, big query
looker | Looker | simple:looker | #FFFFFF | #4285F4 | looker, looker studio
dart | Dart | simple:dart | #FFFFFF | #0175C2 | dart
android-studio | Android Studio | simple:androidstudio | #FFFFFF | #3DDC84 | android studio
chrome-web-store | Chrome Web Store | simple:chromewebstore | #FFFFFF | #4285F4 | chrome web store, web store
google-tag-manager | Google Tag Manager | simple:googletagmanager | #FFFFFF | #246FDB | tag manager
adobe | Adobe | lobe:adobe-color | #FFFFFF | - | adobe
photoshop | Photoshop | thesvg:photoshop/default | #FFFFFF | - | photoshop, potosop | fit=0.72
after-effects | After Effects | thesvg:after-effects/default | #FFFFFF | - | after effects, after effect | fit=0.72
capcut | CapCut | lobe:capcut | #FFFFFF | #000000 | capcut, cap cut, kapkat
canva | Canva | thesvg:canva/default | #FFFFFF | - | canva, kanva | fit=0.72
make-com | Make | lobe:make-color | #FFFFFF | - | make com
devin | Devin | lobe:devin-color | #FFFFFF | - | devin
kiro | Kiro | lobe:kiro-color | #FFFFFF | - | kiro | fit=0.72
roo-code | Roo Code | lobe:roocode | #FFFFFF | #000000 | roo code, roocode | fit=0.72
kilo-code | Kilo Code | lobe:kilocode | #FFFFFF | #000000 | kilo code, kilocode
goose | Goose | lobe:goose | #FFFFFF | #000000 | goose | loose
amp | Amp | lobe:amp-color | #FFFFFF | - | amp code, ampcode | loose
stability-ai | Stability AI | lobe:stability-color | #FFFFFF | - | stability ai, stable diffusion
flux | FLUX | lobe:flux | #FFFFFF | #000000 | flux, black forest labs | loose
ideogram | Ideogram | lobe:ideogram | #FFFFFF | #000000 | ideogram
pika | Pika | lobe:pika | #FFFFFF | #000000 | pika labs, pika
luma | Luma | lobe:luma-color | #FFFFFF | - | luma ai, luma, dream machine
kling | Kling | lobe:kling-color | #FFFFFF | - | kling, kling ai
bytedance | ByteDance | lobe:bytedance-color | #FFFFFF | - | bytedance, byte dance
doubao | Doubao | lobe:doubao-color | #FFFFFF | - | doubao
hunyuan | Hunyuan | lobe:hunyuan-color | #FFFFFF | - | hunyuan
tencent | Tencent | lobe:tencent-color | #FFFFFF | - | tencent
baidu | Baidu | lobe:baidu-color | #FFFFFF | - | baidu
alibaba | Alibaba | lobe:alibaba-color | #FFFFFF | - | alibaba | fit=0.72
together-ai | Together AI | lobe:together-color | #FFFFFF | - | together ai
fireworks-ai | Fireworks AI | lobe:fireworks-color | #FFFFFF | - | fireworks ai | fit=0.72
cerebras | Cerebras | lobe:cerebras-color | #FFFFFF | - | cerebras
replicate | Replicate | lobe:replicate | #FFFFFF | #000000 | replicate | loose
fal | fal | lobe:fal-color | #FFFFFF | - | fal ai | loose
lm-studio | LM Studio | lobe:lmstudio | #FFFFFF | #000000 | lm studio, lmstudio
comfyui | ComfyUI | lobe:comfyui-color | #172DD7 | - | comfyui, comfy ui
dify | Dify | lobe:dify-color | #FFFFFF | - | dify
crewai | CrewAI | lobe:crewai-color | #FFFFFF | - | crew ai, crewai
llamaindex | LlamaIndex | lobe:llamaindex-color | #FFFFFF | - | llama index, llamaindex
firecrawl | Firecrawl | lobe:firecrawl-color | #FFFFFF | - | firecrawl, fire crawl
tavily | Tavily | lobe:tavily-color | #FFFFFF | - | tavily
exa | Exa | lobe:exa-color | #FFFFFF | - | exa ai, exa search | loose
railway | Railway | lobe:railway | #FFFFFF | #000000 | railway | loose
digitalocean | DigitalOcean | lobe:digitalocean | #FFFFFF | #0080FF | digitalocean, digital ocean
ibm | IBM | lobe:ibm | #FFFFFF | #0F62FE | ibm | fit=0.8
discord | Discord | thesvg:discord/default | #FFFFFF | - | discord, diskord
whatsapp | WhatsApp | thesvg:whatsapp/default | #FFFFFF | - | whatsapp, whats app, watsap, wa
telegram | Telegram | thesvg:telegram/default | #FFFFFF | - | telegram | fit=0.72
facebook | Facebook | thesvg:facebook/default | #FFFFFF | - | facebook, fesbuk, fb | fit=0.72
threads | Threads | simple:threads | #000000 | #FFFFFF | threads | loose
twitch | Twitch | thesvg:twitch/default | #FFFFFF | - | twitch
spotify | Spotify | thesvg:spotify/default | #FFFFFF | - | spotify, spotifai | fit=0.72
netflix | Netflix | thesvg:netflix/default | #FFFFFF | - | netflix
steam | Steam | thesvg:steam/default | #FFFFFF | - | steam | fit=0.72 loose
roblox | Roblox | thesvg:roblox/default | #FFFFFF | - | roblox, roblok
unity | Unity | simple:unity | #FFFFFF | #000000 | unity | loose
unreal-engine | Unreal Engine | simple:unrealengine | #FFFFFF | #0E1128 | unreal engine | fit=0.72
paypal | PayPal | thesvg:paypal/default | #FFFFFF | - | paypal, pay pal
stripe | Stripe | thesvg:stripe/default | #FFFFFF | - | stripe | fit=0.8
shopify | Shopify | thesvg:shopify/default | #FFFFFF | - | shopify, sopifai
wordpress | WordPress | thesvg:wordpress/default | #FFFFFF | - | wordpress, word press | fit=0.72
samsung | Samsung | thesvg:samsung/default | #FFFFFF | - | samsung | fit=0.82
intel | Intel | thesvg:intel/default | #FFFFFF | - | intel | fit=0.8
amd | AMD | thesvg:amd/default | #FFFFFF | - | amd | fit=0.8
arm | Arm | thesvg:arm/default | #FFFFFF | - | prosesor arm, chip arm | fit=0.8 loose
qualcomm | Qualcomm | thesvg:qualcomm/default | #FFFFFF | - | qualcomm, snapdragon
oracle | Oracle | thesvg:oracle/default | #FFFFFF | - | oracle | fit=0.82
salesforce | Salesforce | thesvg:salesforce/default | #FFFFFF | - | salesforce, sales force | fit=0.76
airtable | Airtable | thesvg:airtable/default | #FFFFFF | - | airtable, air table
linear | Linear | thesvg:linear/default | #FFFFFF | - | linear app | loose
jira | Jira | thesvg:jira/default | #FFFFFF | - | jira
trello | Trello | thesvg:trello/default | #FFFFFF | - | trello, trelo | fit=0.72
zoom | Zoom | thesvg:zoom/default | #FFFFFF | - | zoom meeting, aplikasi zoom | fit=0.72 loose
microsoft-teams | Microsoft Teams | thesvg:microsoft-teams/default | #FFFFFF | - | microsoft teams, ms teams
microsoft-word | Microsoft Word | thesvg:microsoft-word/default | #FFFFFF | - | microsoft word, ms word
microsoft-excel | Microsoft Excel | thesvg:microsoft-excel/default | #FFFFFF | - | excel, microsoft excel, eksel
microsoft-powerpoint | Microsoft PowerPoint | thesvg:microsoft-powerpoint/default | #FFFFFF | - | powerpoint, power point, ppt
firefox | Firefox | thesvg:firefox/default | #FFFFFF | - | firefox | fit=0.72
safari | Safari | thesvg:safari/default | #FFFFFF | - | safari | fit=0.76
stack-overflow | Stack Overflow | thesvg:stack-overflow/default | #FFFFFF | - | stack overflow, stackoverflow
bolt-new | Bolt | thesvg:bolt/light | #FFFFFF | - | bolt new | fit=0.8
stackblitz | StackBlitz | thesvg:stackblitz/default | #FFFFFF | - | stackblitz, stack blitz
puppeteer | Puppeteer | thesvg:puppeteer/default | #FFFFFF | - | puppeteer
selenium | Selenium | thesvg:selenium/default | #FFFFFF | - | selenium | fit=0.72
java | Java | thesvg:java/default | #FFFFFF | - | java
cplusplus | C++ | thesvg:cplusplus/default | #FFFFFF | - | c plus plus, cpp
csharp | C# | thesvg:csharp/default | #FFFFFF | - | c sharp
dotnet | .NET | thesvg:dotnet/default | #FFFFFF | - | dot net, asp net | fit=0.78
ruby | Ruby | thesvg:ruby/default | #FFFFFF | - | ruby, ruby on rails
django | Django | thesvg:django/default | #FFFFFF | - | django, jango
flask | Flask | thesvg:flask/default | #FFFFFF | - | flask | loose
fastapi | FastAPI | thesvg:fastapi/default | #FFFFFF | - | fastapi, fast api | fit=0.72
spring | Spring | thesvg:spring/default | #FFFFFF | - | spring boot | loose
express | Express | thesvg:express/default | #FFFFFF | - | express js, expressjs | fit=0.72 loose
electron | Electron | thesvg:electron/default | #FFFFFF | - | electron | fit=0.72
expo | Expo | thesvg:expo/default | #FFFFFF | - | expo go, react native expo | loose
shadcn | shadcn/ui | simple:shadcnui | #FFFFFF | #000000 | shadcn, shad cn
turso | Turso | thesvg:turso/default | #FFFFFF | - | turso
neon | Neon | thesvg:neon/default | #FFFFFF | - | neon database, neon postgres | loose
drizzle | Drizzle | thesvg:drizzle/default | #000000 | - | drizzle orm, drizzle
convex | Convex | thesvg:convex/default | #FFFFFF | - | convex | loose
clerk | Clerk | simple:clerk | #FFFFFF | #6C47FF | clerk | loose
render-com | Render | thesvg:render/default | #FFFFFF | - | render com
hostinger | Hostinger | thesvg:hostinger/default | #FFFFFF | - | hostinger
nginx | NGINX | thesvg:nginx/default | #FFFFFF | - | nginx, engine x | fit=0.72
grafana | Grafana | thesvg:grafana/default | #FFFFFF | - | grafana
sentry | Sentry | thesvg:sentry/default | #FFFFFF | - | sentry | loose
posthog | PostHog | thesvg:posthog/default | #FFFFFF | - | posthog, post hog | fit=0.74
terraform | Terraform | thesvg:terraform/default | #FFFFFF | - | terraform
powershell | PowerShell | thesvg:powershell/default | #FFFFFF | - | powershell, power shell | fit=0.72
raspberry-pi | Raspberry Pi | thesvg:raspberry-pi/default | #FFFFFF | - | raspberry pi, raspberry
arduino | Arduino | thesvg:arduino/default | #FFFFFF | - | arduino | fit=0.72
`;

/** Google's current product icons (the Workspace ones were redrawn in May 2026), and products no openly licensed set has. They may be shown to name a product but not
 *  passed on, so the drawings stay on this computer in assets/Logos, outside git: `node official.mjs` fetches them. Where a
 *  product is in both lists, this one is shown when it is there.
 *  id | title | source: help:, brand: or about: a file at Google (official.mjs has the addresses), web: a file of the maker |
 *  words, added to the list above | options: fit=, and tile=<colour> for a mark that is only drawn on its own dark tile */
const OFFICIAL = `
context7 | Context7 | web:https://raw.githubusercontent.com/upstash/context7/HEAD/public/context7-icon-green.svg | context7, context 7, context seven | fit=0.66
inworld | Inworld | web:https://inworld.ai/icon.png | inworld | fit=1 tile=#000000
heygen | HeyGen | web:https://raw.githubusercontent.com/heygen-com/hyperframes/HEAD/docs/public/catalog/items/slack-notification-ad/assets/img/heygen-mark.svg | heygen, hey gen
hyperframes | HyperFrames | web:https://raw.githubusercontent.com/heygen-com/hyperframes/HEAD/docs/favicon.svg | hyperframes, hyper frames | fit=0.72
appflowy | AppFlowy | web:https://raw.githubusercontent.com/AppFlowy-IO/AppFlowy/HEAD/frontend/appflowy_flutter/assets/images/flowy_logo.svg | appflowy, app flowy
upscayl | Upscayl | web:https://raw.githubusercontent.com/upscayl/upscayl/HEAD/renderer/public/logo.svg | upscayl | fit=0.66
screen-studio | Screen Studio | web:https://screen.studio/landing/brand/icon.svg | screen studio | fit=0.7
recordly | Recordly | web:https://www.recordly.dev/assets/recordly-mark.svg | recordly | fit=0.7
zoominfo | ZoomInfo | web:https://cws-zoominfo-assets.zoominfo.com/Contentful/favicon/favicon-512x512-1.png | zoominfo, zoom info | fit=0.66
scrapegraph | ScrapeGraphAI | web:https://raw.githubusercontent.com/ScrapeGraphAI/Scrapegraph-ai/HEAD/docs/assets/scrapegraphai_logo.svg | scrapegraph, scrape graph | fit=0.7
gmail | Gmail | help:gmail | gmail, g mail, jimel
google-calendar | Google Calendar | help:calendar | google calendar, google kalender, gcal
google-chat | Google Chat | help:chat | google chat
google-classroom | Google Classroom | help:classroom | google classroom, classroom
google-docs | Google Docs | help:docs | google docs, google doc, gdocs, google dokumen
google-drive | Google Drive | help:drive | google drive, gdrive, g drive
google-forms | Google Forms | help:forms | google forms, google form, gform
gemini | Gemini | help:gemini | 
google-admin | Google Admin | help:admin-console | google admin, admin console
google-keep | Google Keep | help:keep | google keep
google-meet | Google Meet | help:meet | google meet, gmeet, g meet
google-sheets | Google Sheets | help:sheets | google sheets, google sheet, gsheet, google spreadsheet
google-sites | Google Sites | help:sites | google sites
google-slides | Google Slides | help:slides | google slides, google slide
google-voice | Google Voice | help:voice | google voice
google-tasks | Google Tasks | help:tasks | google tasks
google-contacts | Google Contacts | help:contacts | google contacts, google kontak | fit=0.7
google-groups | Google Groups | help:groups | google groups
google-photos | Google Photos | brand:photos_2025/v1 | google photos, google photo, google foto
google-vids | Google Vids | brand:vids_2026/v1 | google vids
notebooklm | Gemini Notebook | brand:gemini_notebook/v2 | gemini notebook
google | Google | brand:googleg_gradient/v1 | google search, pencarian google | fit=0.6
google-cloud | Google Cloud | brand:google_cloud_2026/v1 | google cloud, gcp
google-home | Google Home | brand:home_app/v4 | google home
google-maps | Google Maps | brand:maps_2025/v1 | google maps, google map, gmaps, g maps
android | Android | about:05/8b/706d01a54572a527c226eba944ed/android.png |  | fit=0.72
android-auto | Android Auto | about:de/85/c499e32f4a2facb022cd6299d600/androidauto.png | android auto
chrome | Google Chrome | about:70/13/80b12e8440858a2adbb93163bbca/chrome.png |  | fit=0.7
digital-wellbeing | Digital Wellbeing | about:34/d9/3bd356434fe1b7d990fdb5912c4c/digitalwellbeing.png | digital wellbeing
google-files | Files by Google | about:19/8f/c5e887404cff894ccbee4ae579d6/files.png | files by google, google files
google-finance | Google Finance | about:a5/d1/188840bd4a5fa710f5d2545ec8e6/finance.png | google finance
google-find-hub | Google Find Hub | about:63/72/1295503f4878b51086a683a6a4f6/findmydevice.png | find hub, find my device
fitbit | Fitbit | about:9d/a3/c1ab33564948a2a44456e9759c15/fitbit.png | fitbit | fit=0.7
google-flights | Google Flights | about:7b/24/64ccdd9d4b12b3b6f81690f66959/flights.png | google flights | fit=0.7
gboard | Gboard | about:70/72/56f85a2b4a9ca44fcea8ba9ad2b3/gboard.png | gboard, g board
google-arts | Google Arts & Culture | about:cd/bf/3b2c73db48c0831c33a4c0f51ef4/arts-culture.png | google arts and culture, google arts
google-assistant | Google Assistant | about:d0/55/496820a84083b5526e3be9f51198/assistant.png | google assistant, google asisten, ok google
google-authenticator | Google Authenticator | about:37/1b/27964e0346dcaaf19d20551cdc45/authenticator.png | google authenticator, authenticator
google-cast | Google Cast | about:4c/dd/cd9e9755410f92c0f77b38070959/googlecast.png | google cast, chromecast
google-earth | Google Earth | about:73/02/5a9bacb742c69d17bb3fb4797890/earth.png | google earth | fit=0.7
google-family-link | Google Family Link | about:b6/2e/c77ecdd849339f41fb2f3069a724/familylink.png | family link
google-fi | Google Fi Wireless | about:16/2f/702d84fb45f7b334cb48dd803c97/fi.png | google fi
google-fit | Google Fit | about:39/44/2b5e908f444baaee43ce291204aa/googlefit.png | google fit
google-fonts | Google Fonts | about:89/27/86b898004d8498d99297ac781423/fonts.png | google fonts, google font
google-messages | Google Messages | about:06/b9/44f3cf3f41a384e255a0037a6a45/messages.webp | google messages
google-news | Google News | about:ec/ca/17131dff4c4fa87ba0491b991ae3/news.png | google news
google-one | Google One | about:c5/85/163c5a584b3fb79490149a2ed3cf/one.png | google one
google-pay | Google Pay | about:e3/2f/fa0da7be4486be44dc068b527e7e/gpay-lockup-3x-1-1.webp | google pay, gpay, g pay | fit=0.82
google-play | Google Play | about:28/fe/f27a2e8f401b92129b9b27764746/play.png | google play, play store, playstore, google play store
google-play-books | Google Play Books | about:f1/2a/9808c40543f58a1d7eb81ccbae6a/playbooks.png | play books
google-play-games | Google Play Games | about:b9/6a/34ef0b274cf08afdbcd8845791b3/playgames.png | play games
google-play-protect | Google Play Protect | about:26/20/019c5b0a460d9bd5783f36ec9341/playprotect.png | play protect
google-translate | Google Translate | about:98/9d/0deda77e493ba72a8a1d0c7b7ead/translate.png | google translate, google terjemahan
google-trends | Google Trends | about:f7/0e/87753e914c56be7a2e5b5c0aea27/trends.png | google trends, google trend
google-tv | Google TV | about:c1/09/85d6ebbe46c7b86133b742b37cce/tv.png | google tv
google-wallet | Google Wallet | about:c3/63/2de981d947f7a7999de09c0bea06/logo-wallet-color-2x-web-64dp.webp | google wallet
google-lens | Google Lens | about:d4/7b/25b18cd842a49cdcfb8c355daa1a/lens.png | google lens
google-scholar | Google Scholar | about:85/8d/cbb8047c41939c3212fbe237af6e/scholar.png | google scholar, google cendekia
google-search-central | Google Search Central | about:78/da/6e77b1914e54a97e69cacd25c71d/searchcentrallogo.png | search central
google-shopping | Google Shopping | about:bd/4e/d08cdce543ebb1a27770f6131948/shopping.png | google shopping
google-street-view | Google Street View | about:ab/2f/47b4bb2a499c986f95c36ad7797a/streetview.png | street view
google-travel | Google Travel | about:02/02/eb55d72c46b5bf2db860614b2887/travel.png | google travel
waze | Waze | about:3f/a0/6c693124446298e082c9f24ceec5/waze.png | waze
wear-os | Wear OS | about:d9/49/0824f1af4edbaa1eaaea60620379/wearos.png | wear os
youtube | YouTube | about:58/3f/ac28ee8b450e9e21be9d1626708a/youtube.png |  | fit=0.7
youtube-kids | YouTube Kids | about:d9/70/dedb49224671be7a5808da380c90/youtubekids.png | youtube kids
youtube-music | YouTube Music | about:0f/da/a0bda4234aa4920d5d436fd55ad6/youtubemusic.png | youtube music, yt music
youtube-tv | YouTube TV | about:09/9f/4e46d6064c60904cd1cba432d8eb/youtubetv.png | youtube tv | fit=0.66
blogger | Blogger | about:66/1b/c5e696a146b78cd88d8a60d55455/blogger.png | blogger, blogspot | fit=0.66
google-business | Google Business Profile | about:49/06/e6b298d84423b883a499fc4aa0ce/business.png | google business profile, google business, google bisnisku
google-ads | Google Ads | about:22/d7/bdb4eb3344bab6ca3c6d9ac26fe8/ads.png | google ads, google ad, adwords
google-admob | Google AdMob | about:5e/4c/79f5fa244abfb4822b6d2ac03c58/admob.png | admob
google-adsense | Google AdSense | about:e9/4e/ac472d4546c5ba541a7fe3a3e4d3/adsense.png | adsense, ad sense
google-ad-manager | Google Ad Manager | about:44/e8/668481f744ceaebd8098e6ad2376/admanager.png | google ad manager
google-analytics | Google Analytics | about:83/aa/7d7f74e24e88b85490913bb76bd4/analytics.png | google analytics, google analitik
google-beam | Google Beam | about:85/7e/47e0deaf4077b23f3a8363856f27/beam.webp | google beam
google-marketing-platform | Google Marketing Platform | about:7e/d1/e6ce43c743859576388f499b8411/marketing-platform.png | google marketing platform
google-search-console | Google Search Console | about:b3/b8/a56e48e144748e0c666ec741fcdf/search-console-logo.png | search console
google-merchant-center | Google Merchant Center | about:89/14/0b1aa0f0409a9c15ed3f9e157042/merchantcenter.png | merchant center
google-developers | Google for Developers | about:ea/6f/1926bc4c42f1bfcdbf21f30527d6/developer.png | google for developers, google developers
firebase | Firebase | about:82/5a/1b5e73594d1d8d0dbb7b46027cde/firebase.png | 
flutter | Flutter | about:6c/3f/936fe80647a3b1ca86f9591d58d5/flutter.png | 
google-identity | Google Identity Platform | about:f7/b8/7203fe67436b9e16484757611dff/identityplatform.png | google identity
tensorflow | TensorFlow | about:23/46/bb40bdc746b18cca036019ee4a40/tensorflow.png | tensorflow, tensor flow
google-labs | Google Labs | about:36/5d/b912e4fc430384acd542dd551ed9/labs.png | google labs
`;

/** Logos whose drawing has its own licence: the credit goes into the video's description. */
const CREDITS = {
  git: 'Git logo by Jason Long, CC BY 3.0',
  angular: 'Angular logo by Google, CC BY 4.0',
  android: 'Android robot by Google, CC BY 3.0',
  php: 'PHP logo by Colin Viebrock, CC BY-SA 4.0',
  rust: 'Rust logo by the Rust Foundation, CC BY-SA 4.0',
  neovim: 'Neovim logo by Jason Long, CC BY-SA 3.0',
  ruby: 'Ruby logo by Yukihiro Matsumoto, CC BY-SA 2.5',
};

const read = (table) => table.trim().split('\n').map((line) => line.split('|').map((s) => s.trim()));
const list = (words) => words.split(',').map((w) => w.trim()).filter(Boolean);
const fitOf = (options, usual) => Number(/fit=([\d.]+)/.exec(options)?.[1] ?? usual);
const official = new Map(read(OFFICIAL).map(([id, title, source, words, options = '']) => [id, { title, source, words: list(words), fit: fitOf(options, 0.64), tile: /tile=(#[0-9a-f]{6})/i.exec(options)?.[1] ?? '#FFFFFF' }]));

/** loose: its name is also an everyday word, so hearing it does not mean the product.
 *  official: {source, fit} of the maker's current drawing; a product that is only there has no `source` of its own. */
export const BRAND_CATALOG = read(BRANDS).map(([id, title, source, tile, ink, words, options = '']) => {
  const current = official.get(id);
  official.delete(id);
  return { id, title, source, tile, ink: ink === '-' ? null : ink, fit: fitOf(options, 0.62), words: [...list(words), ...(current?.words ?? [])], ...(/\bloose\b/.test(options) ? { loose: true } : {}), ...(current ? { official: { source: current.source, fit: current.fit, tile: current.tile } } : {}), ...(CREDITS[id] ? { credit: CREDITS[id] } : {}) };
}).concat([...official].map(([id, { title, source, words, fit, tile }]) => ({ id, title, source: null, tile, ink: null, fit, words, official: { source, fit, tile } })));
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
  const start = /<svg[^>]*>/.exec(raw)[0], paint = (text) => text.replaceAll('currentColor', ink ?? '#000000'), root = paint(start), attr = (name) => new RegExp(`\\s${name}="([^"]+)"`).exec(root)?.[1];
  const viewBox = attr('viewBox') ?? (parseFloat(attr('width')) && parseFloat(attr('height')) ? `0 0 ${parseFloat(attr('width'))} ${parseFloat(attr('height'))}` : null);
  if (!viewBox) throw new Error('no viewBox');
  const kept = ['fill-rule', 'clip-rule', ...(ink ? [] : ['fill', 'stroke', 'stroke-width'])].flatMap((name) => (attr(name) ? [`${name}="${attr(name)}"`] : []));
  const inner = raw.slice(raw.indexOf(start) + start.length, raw.lastIndexOf('</svg>')).replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[\s\S]*?<\/title>/, '').replace(/\s+/g, ' ');
  const body = paint(inner);
  const names = [...root.matchAll(/xmlns:(\w+)="[^"]*"/g)].filter(([, prefix]) => body.includes(`${prefix}:`)).map(([declared]) => declared);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${viewBox}"${[...names, ...(ink ? [`fill="${ink}"`] : []), ...kept].map((x) => ` ${x}`).join('')}>${body.trim()}</svg>\n`;
}
