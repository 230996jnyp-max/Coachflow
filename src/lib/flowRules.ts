/*
 * Flow: the one assistant that is both the help chat and the voice assistant. Pure rules shared by the screen and the tests.
 *
 *  - "Hey Flow": the wake phrase, and what was said after it in the same breath.
 *  - Command or question? "How do I book a session?" is a how-to question for the help chat, even though it contains the word "book";
 *    "book Sarah for Tuesday 6pm" is a command. Questions that start like a how-to never go to the command parser.
 *  - Where Flow shows: everywhere, a small mic only on the workout and gym-floor screens, nothing on payment and messages screens.
 */

/** "Hey Flow" and the ways speech recognition commonly writes it: "hey flo", "okay flow", "hey, flow". */
const WAKE = /\b(?:hey|hay|hi|okay|ok|o\.k\.)[\s,.!?-]+(?:flow|flo|floe|flowe)\b/gi;

export interface Woke {
  /** The wake phrase was heard. */
  woke: boolean;
  /** What was said after it, e.g. "who's next" from "Hey Flow, who's next?". Empty when only the wake phrase was said. */
  rest: string;
}

/** Looks for the wake phrase (the last one, if it was said more than once) and returns the words after it. */
export function splitWake(text: string): Woke {
  let last: RegExpExecArray | null = null;
  for (const m of text.matchAll(WAKE)) last = m;
  if (!last) return { woke: false, rest: "" };
  const rest = text
    .slice(last.index + last[0].length)
    .replace(/^[\s,.!?:;-]+/, "")
    .trim();
  return { woke: true, rest };
}

/**
 * A how-to or "where is" question rather than a command or a question about your own data. Those go to the help chat: the command parser
 * would read "How do I book a session?" as "book" and answer with something about bookings instead of how to do it.
 * Questions about your own data ("how is Sarah doing?", "how many credits do I have?", "how full is tonight's HIIT?") are not matched.
 */
export function looksLikeHowTo(text: string): boolean {
  const t = text.trim().toLowerCase().replace(/[’']/g, "'");
  return (
    /^(?:so |ok(?:ay)? |and |um+ |please )?(?:how (?:do|can|should|would|could|will) (?:i|we|you|a|an|my|the)\b|how to\b|how does\b|how come\b)/.test(t) ||
    /^(?:where (?:do|can|should|would|could) (?:i|we)\b|where (?:is|are|'s) (?:the|a|an)\b|where to\b)/.test(t) ||
    /^(?:can|could|would|will) (?:i|we|you|a client|a coach|someone)\b/.test(t) ||
    /^(?:is it possible|is there (?:a|an|any)|do you (?:have|offer|support)|does (?:coachflow|it|the app)\b)/.test(t) ||
    /^(?:why (?:can't|cant|won't|is|isn't|does|doesn't|do|did)|what happens (?:if|when)|what's the (?:price|cost|difference)|what is (?:coachflow|the (?:price|cost|difference))|how much (?:does|is|do) (?:it|coachflow|the|a)\b)/.test(t)
  );
}

/** How much of Flow to show on a screen. */
export type FlowPlacement = "full" | "mic" | "none";

/**
 * "mic": the workout logger and gym-floor screens, where a chat bubble would sit on top of the controls, but a hands-free mic is handy.
 * "none": a client's pay link and the chat box in Messages (a floating button would cover the send button).
 */
export function flowPlacement(path: string): FlowPlacement {
  if (path.startsWith("/pay/") || path.startsWith("/messages")) return "none";
  if (path.startsWith("/workout/") || path.startsWith("/floor/")) return "mic";
  return "full";
}
