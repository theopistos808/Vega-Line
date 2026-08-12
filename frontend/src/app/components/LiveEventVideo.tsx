"use client";

import { useState } from "react";
import type { CalendarEventItem } from "../types";

interface LiveChannel {
  name: string;
  channelId: string;
}

function PlayIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6 4v16l14-8z" />
    </svg>
  );
}

// Official YouTube channels for institutions that livestream their own
// press conferences. Matched against event title + country to stay tied
// to a specific calendar event rather than showing an unrelated generic
// news feed. YouTube's channel-embed URL always shows whatever's
// currently live on that channel, and falls back to its own "video
// unavailable" placeholder the rest of the time, which we caption as
// "hasn't aired yet" below since this is real live video, not a
// scheduled/pre-known link, so it only shows something during the
// actual press conference.
const LIVE_CHANNELS: { test: (ev: CalendarEventItem) => boolean; channel: LiveChannel }[] = [
  {
    test: (ev) => ev.country === "USD" && /\bfomc\b|\bfed\b/i.test(ev.title),
    channel: { name: "Federal Reserve", channelId: "UCAzhpt9DmG6PnHXjmJTvRGQ" },
  },
  {
    test: (ev) => ev.country === "EUR" && /\becb\b/i.test(ev.title),
    channel: { name: "European Central Bank", channelId: "UCXB8fM4VyQubRu3UVGhd3wA" },
  },
  {
    test: (ev) => ev.country === "AUD" && /\brba\b/i.test(ev.title),
    channel: { name: "Reserve Bank of Australia", channelId: "UCaLmgAMEglL-yGvuGzTx6ig" },
  },
];

export function matchLiveChannel(event: CalendarEventItem): LiveChannel | null {
  return LIVE_CHANNELS.find((c) => c.test(event))?.channel ?? null;
}

export default function LiveEventVideo({ channel }: { channel: LiveChannel }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        title={`Watch ${channel.name} live when they're streaming this`}
        aria-label={`Watch ${channel.name} live`}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-600 pl-[1px] text-zinc-400 transition-colors hover:border-red-500 hover:text-red-300"
      >
        <PlayIcon />
      </button>
    );
  }

  return (
    <div className="w-full max-w-xl overflow-hidden rounded border border-zinc-800 bg-black">
      <div className="flex items-center justify-between border-b border-zinc-800 px-2 py-1">
        <span className="text-[10px] uppercase tracking-wide text-zinc-500">{channel.name} live</span>
        <button onClick={() => setOpen(false)} className="text-[10px] text-zinc-500 underline hover:text-zinc-300">
          hide
        </button>
      </div>
      <iframe
        src={`https://www.youtube.com/embed/live_stream?channel=${channel.channelId}`}
        title={`${channel.name} live`}
        className="aspect-video w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
      <div className="px-2 py-1.5 text-[10px] leading-relaxed text-zinc-600">
        Only shows video while {channel.name} is actually streaming, e.g. during the press conference itself. Otherwise it&apos;ll say the video has yet to air, that&apos;s expected, not broken.{" "}
        <a
          href={`https://www.youtube.com/channel/${channel.channelId}/live`}
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-zinc-400"
        >
          Open on YouTube
        </a>
      </div>
    </div>
  );
}
