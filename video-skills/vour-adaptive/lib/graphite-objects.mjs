// Object ids the graphite register can render, for Node-side plan validation.
// Order: the shared V2 models (template/comp/assets/objects3d.js `library`), then Graphite's card objects
// (template/comp/assets/graphite3d.js `CARD_OBJECTS`). test/objects.test.mjs keeps this list equal to both.
export const GRAPHITE_OBJECTS = [
  'terminal', 'browser', 'chip', 'server', 'database', 'lock', 'chain', 'mic', 'habits', 'circle', 'globe', 'lens',
  'tag', 'calendar', 'phone', 'folders', 'tiles', 'clock', 'card', 'eyes', 'free',

  // topic models (template/comp/assets/topic3d.js TOPIC_MODELS)
  'checklist', 'aware', 'brain', 'eye', 'neural', 'robot', 'chat', 'sparkle', 'coin', 'diamond', 'wallet', 'blocks', 'candles', 'key', 'exchange', 'keyboard', 'laptop', 'cloud', 'codewin', 'gear', 'shield', 'rocket', 'plug', 'mobile', 'rack',
];
