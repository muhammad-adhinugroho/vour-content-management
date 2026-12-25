import { readFileSync } from "node:fs";
import path from "node:path";
import { SKILLS_ROOT } from "../paths";

/** The user's own list of names the speech model would mishear, one per line. */
export const SPEECH_TERMS_FILE = path.join(SKILLS_ROOT, "speech-terms.txt");

/** Whisper reads about 220 tokens of context, roughly this many letters of tool names. */
const MAX_LETTERS = 600;

/** Joined with spaces: a comma list makes the model write lists and drop words such as "dan juga". */
function readTerms(file: string): string {
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return "";
  }
  let terms = "";
  for (const line of text.split("\n").map((l) => l.trim())) {
    if (!line || line.startsWith("#")) continue;
    const next = terms ? `${terms} ${line}` : line;
    if (next.length > MAX_LETTERS) break;
    terms = next;
  }
  return terms;
}

/** What the styles' transcribers read: they assume English speech unless told to detect it. */
export function speechEnv(file = SPEECH_TERMS_FILE): Record<string, string> {
  return { GRAPHITE_LANG: "auto", LB_LANG: "auto", EDIT_LANG: "auto", SPEECH_TERMS: readTerms(file) };
}
