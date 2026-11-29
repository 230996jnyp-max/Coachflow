"use client";

import { Pause, Play, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { EXERCISE_VIDEOS } from "@/data/exerciseVideos";
import { clipUrl, compressClip, removeClip, uploadClip, useExerciseClip } from "@/lib/exerciseClips";
import type { Exercise } from "@/lib/types";
import { MuscleMap } from "./MuscleMap";

const LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

/** A short looping clip: plays by itself (muted) unless the person asked for less motion, and can be paused with one tap. */
function LoopVideo({ src, poster, label }: { src: string; poster?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [calm] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const v = ref.current;
    if (v && !calm) void v.play().catch(() => undefined);
  }, [src, calm]);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };
  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      <video ref={ref} src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={label} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onClick={toggle} className="mx-auto block max-h-[60vh] w-full cursor-pointer object-contain" />
      <button type="button" onClick={toggle} aria-label={playing ? "Pause the video" : "Play the video"} className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
    </div>
  );
}

/** What the exercise screen shows at the top: the coach's own clip, else a credited open-licence clip, else the muscle diagram. Coaches can add their own. */
export function ExerciseMedia({ exercise, isTrainer }: { exercise: Exercise; isTrainer: boolean }) {
  const mine = useExerciseClip(exercise.id);
  const open = EXERCISE_VIDEOS[exercise.id];

  return (
    <div className="space-y-2">
      {mine ? (
        <>
          <LoopVideo src={clipUrl(exercise.id, mine)} label={`${exercise.name} video`} />
          <p className="text-[11px] text-muted">Video by {isTrainer ? "you" : mine.ownerName}</p>
        </>
      ) : open ? (
        <>
          <LoopVideo src={`/exercise-videos/${exercise.id}.mp4`} poster={`/exercise-videos/${exercise.id}.jpg`} label={`${exercise.name} video`} />
          <p className="text-[11px] leading-relaxed text-muted">
            Video: <span className="font-semibold">&ldquo;{open.title}&rdquo;</span> by{" "}
            <a className="underline" href={`https://wger.de/en/exercise/${open.wger}/view/`} target="_blank" rel="noopener noreferrer">
              {open.author}
            </a>{" "}
            from{" "}
            <a className="underline" href="https://wger.de" target="_blank" rel="noopener noreferrer">
              wger.de
            </a>
            , licensed{" "}
            <a className="underline" href={LICENSE_URL} target="_blank" rel="noopener noreferrer">
              CC BY-SA 4.0
            </a>
            . Shortened and compressed by CoachFlow.
          </p>
        </>
      ) : (
        <div className="rounded-2xl border border-line bg-field/50 p-4">
          <MuscleMap primary={exercise.primary} secondary={exercise.secondary} joints={exercise.joints} tissues={exercise.tissues} />
          <p className="mt-2 text-center text-[11px] text-muted">No video for this exercise yet — showing the {exercise.joints?.length || exercise.tissues?.length ? "muscles and joints" : "muscles"} it trains.</p>
        </div>
      )}
      {isTrainer && <ClipControls exercise={exercise} hasOwn={!!mine} />}
    </div>
  );
}

/** For coaches: add, replace or remove their own video for this exercise. */
function ClipControls({ exercise, hasOwn }: { exercise: Exercise; hasOwn: boolean }) {
  const [open, setOpen] = useState(false);
  const [owns, setOwns] = useState(false);
  const [phase, setPhase] = useState<"idle" | "shrinking" | "sending">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const busy = phase !== "idle";

  const pick = async (file: File | undefined) => {
    if (!file || !owns) return;
    setError(null);
    setDone(false);
    setPhase("shrinking");
    setProgress(0);
    try {
      const { blob, durationMs } = await compressClip(file, setProgress);
      setPhase("sending");
      const err = await uploadClip(exercise.id, blob, durationMs);
      if (err) setError(err);
      else {
        setDone(true);
        setOpen(false);
        setOwns(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't use that video.");
    } finally {
      setPhase("idle");
    }
  };

  const remove = async () => {
    setError(null);
    setPhase("sending");
    const err = await removeClip(exercise.id);
    setPhase("idle");
    if (err) setError(err);
  };

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      {!open ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)} disabled={busy}>
            <Upload size={14} /> {hasOwn ? "Replace my video" : "Add my own video"}
          </Button>
          {hasOwn && (
            <Button size="sm" variant="secondary" onClick={() => void remove()} disabled={busy}>
              <Trash2 size={14} /> Remove
            </Button>
          )}
          <span className="text-xs text-muted">{hasOwn ? "Your clients see your video first." : "Your clients will see it instead of the standard one."}</span>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={owns} onChange={(e) => setOwns(e.target.checked)} disabled={busy} className="mt-1 h-4 w-4" />
            <span>I filmed this video (or have the right to use it), and anyone in it agreed to be shown to my clients.</span>
          </label>
          <p className="text-xs text-muted">Up to 25 seconds. It is shrunk on your phone first, so any phone video works.</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent ${!owns || busy ? "pointer-events-none opacity-50" : ""}`}>
              <Upload size={14} /> Choose a video
              <input type="file" accept="video/*" className="hidden" disabled={!owns || busy} onChange={(e) => void pick(e.target.files?.[0])} />
            </label>
            <Button size="sm" variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
          {phase === "shrinking" && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-field">
                <div className="h-full bg-accent transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">Getting your video ready… keep this screen open.</p>
            </div>
          )}
          {phase === "sending" && <p className="text-xs text-muted">Saving…</p>}
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {done && <Notice tone="success">Saved. Your clients now see your video for {exercise.name}.</Notice>}
    </div>
  );
}
