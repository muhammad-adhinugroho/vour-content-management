import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { eventBus } from "../events/bus";

/** One line of a project's chat: what the user asked, what the agent did, and what it answered. */
export type ChatEntry =
  | { kind: "note"; text: string; time: number | null; noteId?: string; ts: number }
  | { kind: "run"; agent: string; ts: number }
  | { kind: "step"; type?: string; label: string; detail?: string; ts: number }
  | { kind: "reply"; text: string; ok: boolean; ts: number }
  | { kind: "stopped"; ts: number };

const MAX_ENTRIES = 2000;
const file = (projectDir: string) => path.join(projectDir, ".final-phase-lite", "chat.json");

/** The project's chat. Projects from before the chat log show their saved frame notes instead. */
export function loadChat(projectDir: string): ChatEntry[] {
  try {
    const data = JSON.parse(readFileSync(file(projectDir), "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    try {
      const notes = JSON.parse(readFileSync(path.join(projectDir, ".final-phase-lite", "notes.json"), "utf8"));
      return Array.isArray(notes)
        ? notes.map((n) => ({ kind: "note" as const, text: String(n.text ?? ""), time: n.time ?? null, noteId: n.id, ts: Number(n.createdAt) || 0 }))
        : [];
    } catch {
      return [];
    }
  }
}

/** Appends to the project's chat log on disk and tells the app over SSE. Never throws: chat is not worth failing a run. */
export function appendChat(projectDir: string, editId: string, entry: ChatEntry): void {
  try {
    if (!existsSync(projectDir)) return;
    const target = file(projectDir);
    mkdirSync(path.dirname(target), { recursive: true });
    const chat = loadChat(projectDir);
    chat.push(entry);
    const tmp = `${target}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(chat.slice(-MAX_ENTRIES)));
    renameSync(tmp, target);
    eventBus.emit("chat", { editId, entry }, { editId });
  } catch {
    // ignore: the run itself must not fail because the chat log could not be written
  }
}
