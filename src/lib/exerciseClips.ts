"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "@/lib/store";

/*
 * Exercise clips a coach added (their own videos). A coach sees their own; a client sees their coach's. The list is loaded once per
 * signed-in person, and again after the coach adds or removes one. Videos are shrunk on the phone before they are sent.
 */

export interface ClipInfo {
  ownerId: string;
  ownerName: string;
  durationMs: number;
  version: number;
}

export const CLIP_MAX_BYTES = 4_000_000;
export const CLIP_MAX_SECONDS = 25;

interface State {
  forUser: string | null;
  clips: Record<string, ClipInfo> | null;
}
let state: State = { forUser: null, clips: null };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

async function fetchClips(userId: string): Promise<void> {
  try {
    const r = await fetch("/api/exercise-clips", { credentials: "same-origin" });
    if (!r.ok) throw new Error(String(r.status));
    const data = (await r.json()) as { clips: Record<string, ClipInfo> };
    if (state.forUser === userId) set({ forUser: userId, clips: data.clips });
  } catch {
    if (state.forUser === userId) set({ forUser: userId, clips: {} });
  }
}

/** The clip a coach added for this exercise (the coach's own, or the client's coach's), or null. */
export function useExerciseClip(exerciseId: string): ClipInfo | null {
  const { sessionUserId } = useStore();
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    if (!sessionUserId) return;
    if (state.forUser !== sessionUserId) {
      state = { forUser: sessionUserId, clips: null };
      void fetchClips(sessionUserId);
    }
  }, [sessionUserId]);
  return s.forUser === sessionUserId ? (s.clips?.[exerciseId] ?? null) : null;
}

/** The address of a clip's video (the version changes when it is replaced, so the phone never shows an old one). */
export const clipUrl = (exerciseId: string, c: ClipInfo): string => `/api/exercise-clips/${encodeURIComponent(exerciseId)}/video?owner=${encodeURIComponent(c.ownerId)}&v=${c.version}`;

export async function refreshClips(): Promise<void> {
  if (state.forUser) await fetchClips(state.forUser);
}

export async function uploadClip(exerciseId: string, blob: Blob, durationMs: number): Promise<string | null> {
  try {
    const r = await fetch(`/api/exercise-clips/${encodeURIComponent(exerciseId)}`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": blob.type || "video/mp4", "x-duration-ms": String(Math.round(durationMs)), "x-confirm-owner": "yes" },
      body: blob,
    });
    if (!r.ok) {
      let msg = "";
      try {
        msg = ((await r.json()) as { error?: string }).error ?? "";
      } catch {
        /* not JSON */
      }
      return msg || (r.status === 413 ? "That video is too big. Try a shorter one." : "We couldn't save that video. Please try again.");
    }
    await refreshClips();
    return null;
  } catch {
    return "We couldn't reach CoachFlow. Check your connection and try again.";
  }
}

export async function removeClip(exerciseId: string): Promise<string | null> {
  try {
    const r = await fetch(`/api/exercise-clips/${encodeURIComponent(exerciseId)}`, { method: "DELETE", credentials: "same-origin" });
    if (!r.ok) return "We couldn't remove that video. Please try again.";
    await refreshClips();
    return null;
  } catch {
    return "We couldn't reach CoachFlow. Check your connection and try again.";
  }
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Which video format this browser can record (MP4 plays everywhere, so it is preferred). */
function recorderType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}

/** How long a video file runs and how it is shaped, read in the browser. */
function probe(file: File): Promise<{ video: HTMLVideoElement; url: string }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () => resolve({ video, url });
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("We couldn't read that video. Try an MP4 or MOV from your phone's camera."));
    };
  });
}

/**
 * Shrinks a clip on the phone before it is sent: at most 25 seconds, about 640 px on the long side, no sound. A short, small clip is
 * sent as it is. Shrinking plays the video once while recording it, so a 25 second clip takes about 25 seconds.
 */
export async function compressClip(file: File, onProgress: (fraction: number) => void): Promise<{ blob: Blob; durationMs: number }> {
  const { video, url } = await probe(file);
  try {
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    if (total <= 0) throw new Error("We couldn't read that video. Try an MP4 or MOV from your phone's camera.");
    const seconds = Math.min(total, CLIP_MAX_SECONDS);
    const kind = file.type === "video/mp4" || file.type === "video/webm";
    if (kind && file.size <= CLIP_MAX_BYTES * 0.9 && total <= CLIP_MAX_SECONDS) return { blob: file, durationMs: Math.round(total * 1000) };

    const mime = recorderType();
    if (!mime || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
      throw new Error("This browser can't shrink videos. Trim the clip to under 10 seconds, or try another browser.");
    }
    const long = Math.max(video.videoWidth, video.videoHeight) || 640;
    const scale = Math.min(1, 640 / long);
    const w = even(video.videoWidth * scale);
    const h = even(video.videoHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser can't shrink videos.");

    for (const bitrate of [900_000, 550_000, 330_000]) {
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(canvas.captureStream(24), { mimeType: mime, videoBitsPerSecond: bitrate });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      video.currentTime = 0;
      await new Promise<void>((r) => {
        video.onseeked = () => r();
        if (video.currentTime === 0) r();
      });
      rec.start(500);
      await video.play();
      await new Promise<void>((resolve) => {
        const tick = () => {
          ctx.drawImage(video, 0, 0, w, h);
          onProgress(Math.min(1, video.currentTime / seconds));
          if (video.ended || video.currentTime >= seconds) return resolve();
          requestAnimationFrame(tick);
        };
        tick();
      });
      video.pause();
      rec.stop();
      await done;
      const blob = new Blob(chunks, { type: mime.split(";")[0] });
      if (blob.size <= CLIP_MAX_BYTES) return { blob, durationMs: Math.round(seconds * 1000) };
    }
    throw new Error("That video is still too big after shrinking it. Try a shorter clip.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
