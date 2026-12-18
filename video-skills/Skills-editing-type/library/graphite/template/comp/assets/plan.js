/* The plan for this video: every card and every caption, on the spoken word.
   This is the FIRST Graphite video's plan, kept as the worked example: rewrite it for your own take.
   Times are seconds on the final video (= seconds of work/voice.wav).
   Caption styles: s = white sans, r = red glow script, w = white glow script, R = big red glow sans.
   labels (optional): the words on the two price tags, { tag: ['$$$', 'PRICE'], free: ['FREE', 'NEW SKILL'] }. */
export const PLAN = {
  dur: 29.2,                      // the film's length: the voice (27.35 s) + the closing line held 2 s
  drops: [[4.70, 5.12], [12.35, 12.91], [19.30, 20.23], [22.16, 22.58], [26.61, 27.12]],   // bed out on cheap. / a face. / $0 / insane. / free
  clockRing: 1.2,                 // card E opens 16.30, "wake" is at 17.50
  cards: [
    { on: 2.32, off: 5.00, obj: 'tag',
      title: [['Hiring', 2.32], ['a', 2.71], ['3D', 2.77], ['artist', 3.30]],
      sub: [["didn't", 4.08], ['come', 4.27], ['cheap.', 4.70]], subStyle: 'hand' },
    { on: 5.00, off: 6.99, obj: 'calendar',
      title: [['Spending', 5.12], ['months', 5.62]],
      sub: [['learning', 6.02], ['Blender', 6.36]] },
    { on: 8.82, off: 10.69, obj: 'phone',
      title: [['Millions', 8.82], ['of', 9.29], ['views', 9.56]],
      sub: [['in', 10.27], ['3D', 10.34]], subStyle: 'hand' },
    { on: 14.48, off: 16.30, obj: 'tiles',
      title: [['Tell', 14.48], ['Claude', 14.6]],
      sub: [['to', 15.13], ['build', 15.32], ['a', 15.54], ['story', 15.72]], subStyle: 'hand' },
    { on: 16.30, off: 18.59, obj: 'clock',
      title: [['Go', 16.56], ['to', 16.72], ['sleep,', 17.0]],
      title2: [['wake', 17.50], ['up', 17.66]],
      sub: [['the', 17.71], ['next', 17.88], ['day', 18.06]], subStyle: 'hand' },
    { on: 20.65, off: 21.72, obj: 'card',
      title: [['Your', 20.65], ['subscription', 20.71]] },
    { on: 23.62, off: 25.10, obj: 'eyes',
      title: [['A', 23.62], ['skill', 23.69], ['called', 23.85]],
      sub: [['Eyeshine', 24.29]], subBig: true },
    { on: 26.24, off: 29.20, obj: 'free',
      title: [['Completely', 26.24], ['free', 26.61]],
      sub: [['in', 26.86], ['my', 26.98], ['Skool.', 27.12]], subStyle: 'hand' },
  ],
  caps: [
    { on: 0.00, off: 0.99, lines: [[['A', 0.0], ['year', 0.2]], [['ago,', 0.5, 'w']]], dx: [-0.3, 0.6] },
    { on: 0.99, off: 1.92, lines: [[['something', 0.99]], [['like', 1.32], ['this', 1.68]]], dx: [-0.25, 0.35] },
    { on: 1.92, off: 2.32, lines: [[['meant', 1.92]]] },
    { on: 6.99, off: 8.04, lines: [[['And', 6.99], ['channels', 7.20]], [['like', 7.55], ['Fern', 7.70, 'r']]], dx: [-0.2, 0.4] },
    { on: 8.04, off: 8.82, lines: [[['are', 8.04], ['getting', 8.30]]] },
    { on: 10.69, off: 11.14, lines: [[['stories', 10.69]]] },
    { on: 11.14, off: 12.91, lines: [[['without', 11.14], ['ever', 11.38]], [['showing', 11.92]], [['a face.', 12.35, 'r']]], dx: [-0.35, 0.25, 0.5] },
    { on: 12.91, off: 13.65, lines: [[['Now', 12.91], ['the', 13.22], ['fact', 13.59]]] },
    { on: 13.65, off: 14.48, lines: [[['that', 13.65], ['you', 13.78], ['can', 13.82]], [['just', 13.95]]], dx: [-0.2, 0.4] },
    { on: 18.59, off: 19.32, lines: [[['and', 18.59], ['it', 18.74], ['costed', 18.89]], [['you', 19.08]]], dx: [-0.2, 0.5] },
    { on: 19.32, off: 20.65, lines: [[['$0', 19.32, 'R']], [['except', 20.23, 'w'], ['your', 20.29, 'w']]], dx: [0, 0.4] },
    { on: 21.72, off: 22.58, lines: [[['absolutely', 21.72]], [['insane.', 22.16, 'r']]], dx: [-0.2, 0.45] },
    { on: 22.58, off: 23.62, lines: [[['I', 22.58], ['turned', 22.74], ['this', 23.02]], [['into', 23.28], ['a', 23.5]]], dx: [-0.25, 0.35] },
    { on: 25.10, off: 26.24, lines: [[['and', 25.10], ['you', 25.41], ['can', 25.47]], [['get', 25.64], ['it', 25.99]]], dx: [-0.25, 0.35] },
  ],
};
