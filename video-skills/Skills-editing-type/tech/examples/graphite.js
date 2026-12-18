export const PLAN = {
  dur: 6,
  clockRing: 1.2,
  drops: [],
  caps: [],
  cards: [
    {
      on: 0,
      off: 3,
      title: [
        ["Alur", 0],
        ["data", 0.31],
      ],
      tech: { kind: "api", lines: ["Browser", "API", "Server"] },
      sub: [
        ["Kirim", 0.6],
        ["permintaan", 1],
      ],
    },
    {
      on: 3,
      off: 6,
      title: [["Respons", 3]],
      tech: {
        kind: "editor",
        title: "response.js",
        lines: ["const data = await res.json()", "console.log(data.title)"],
      },
      sub: [
        ["Baca", 4],
        ["hasil", 4.45],
      ],
    },
  ],
};
