// The colours of this style: six strong ones and a dark blue, the same as those of the objects in assets/objects. The page, the slabs and the words stay light
// grey, white and ink; colour belongs to what a scene is about.
export const TONE = { yellow: '#FFC22E', coral: '#FF5A47', azure: '#2E8BFF', emerald: '#16B877', violet: '#7A5CFF', orange: '#FF8A2B', navy: '#232A3D' };
/** In this order when several things need one each: neighbours are easy to tell apart. */
export const TONES = [TONE.azure, TONE.coral, TONE.emerald, TONE.violet, TONE.orange, TONE.yellow];
/** How full a level is: running out is red, getting low orange, enough green. */
export const levelTone = (k) => (k < 0.2 ? TONE.coral : k < 0.45 ? TONE.orange : TONE.emerald);
/** The colour people know a kind of file by. */
export const FILE_TONE = { pdf: TONE.coral, docx: TONE.azure, doc: TONE.azure, xlsx: TONE.emerald, csv: TONE.emerald, pptx: TONE.orange, epub: TONE.violet, json: TONE.navy, txt: TONE.navy, md: TONE.navy, png: TONE.violet, jpg: TONE.violet, mp4: TONE.coral, mp3: TONE.orange };
