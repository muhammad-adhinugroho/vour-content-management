/* A 17 s tutorial about an open-source repo: a web page read on the word, a repo card, a terminal, code and a screen recording, one per card.
   The screenshot and the recording it names are the user's attachments (assets/media) and are not in the skill. */
export const PLAN = {
  dur: 17.1, drops: [],
  cards: [
    { on: 1.26, off: 4.1, obj: 'browser', win: { picture: 'threejs-repo.png', title: 'github.com/mrdoob/three.js', focus: [['JavaScript 3D Library.', 2.0]] }, title: [['library', 1.26], ['3D', 1.70], ['untuk', 2.48]], sub: [['JavaScript', 2.76]] },
    { on: 4.2, off: 6.72, obj: 'repo', win: { h: 0.62, owner: 'mrdoob', name: 'three.js', about: 'JavaScript 3D Library.', facts: [['stars', '123k', 4.9], ['forks', '37.5k', 5.1]] }, title: [['repo-nya', 4.2], ['open', 4.84], ['source', 5.18]], sub: [['di', 5.56], ['GitHub', 5.9]], subStyle: 'hand' },
    { on: 8.02, off: 10.9, obj: 'terminal', win: { h: 0.42, title: 'Terminal', size: 62, cps: 16, lines: [['$ npm install three', 9.24]] }, title: [['satu', 8.02], ['baris', 8.48]] },
    { on: 10.98, off: 13.9, obj: 'code', win: { h: 0.62, title: 'cube.js', cps: 60, lines: [['const box = new THREE.BoxGeometry()', 11.1], ['const cube = new THREE.Mesh(box)', 11.7], ['', 12.3], ['scene.add(cube)', 12.4]], focus: [['scene.add(cube)', 13.0]] }, title: [['lalu', 10.98], ['bikin', 11.3], ['kubusnya', 11.68]] },
    { on: 14.0, off: 17.1, obj: 'recording', rec: { src: 'assets/media/three-cube.mp4', from: 0.4, title: 'threejs.org' }, title: [['dan', 14.0], ['ini', 14.2], ['hasilnya', 14.54]], sub: [['langsung', 15.88], ['di', 16.34], ['browser', 16.54]], subStyle: 'hand' },
  ],
  caps: [
    { on: 0.0, off: 1.26, lines: [[['Ini', 0.0]], [['three.js', 0.2, 'r']]], dx: [-0.6, 0.2] },
    { on: 6.72, off: 8.02, lines: [[['cara', 6.72], ['pasangnya', 7.0]], [['cuma', 7.72]]], dx: [-0.2, 0.6] },
  ],
};
