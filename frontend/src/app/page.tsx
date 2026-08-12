import AiBriefPreviewCard from "./components/landing/AiBriefPreviewCard";
import CalendarPreviewCard from "./components/landing/CalendarPreviewCard";
import GexPreviewCard from "./components/landing/GexPreviewCard";

function LogoMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.5" y="0.5" width="29" height="29" rx="6.5" fill="#09090b" stroke="#27272a" />
      <path
        d="M8 8L15 22L22 8"
        stroke="#38bdf8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <header className="border-b border-zinc-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <div className="leading-tight">
              <div className="font-mono text-sm font-bold uppercase tracking-wide text-zinc-50">
                Vega Line
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wide text-zinc-500">
                by Jayci Nasser
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              className="font-mono text-[11px] uppercase tracking-wide text-zinc-500 hover:text-zinc-300"
              title="Account creation is coming later. It's optional, not required to use the dashboard."
            >
              Sign up coming soon
            </button>
            <a
              href="/dashboard"
              className="rounded-full bg-sky-500 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wide text-black transition-colors hover:bg-sky-400"
            >
              Launch Dashboard →
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24">
        <section className="pt-10 pb-16 text-center">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-4xl">
            Know what the next Fed meeting does to your position, no terminal required.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-400">
            Vega Line was built for anyone using options-flow tools who wants event context baked
            in rather than pieced together from a dozen tabs, and it&apos;s beginner-friendly.
          </p>
          <a
            href="/dashboard"
            className="mt-8 inline-block rounded-full bg-sky-500 px-8 py-3 text-sm font-semibold text-black transition-colors hover:bg-sky-400"
          >
            View Live Dashboard
          </a>
          <p className="mt-3 text-xs text-zinc-600">No sign in required. Real data, right now.</p>
        </section>

        <section className="border-t border-zinc-900 py-14">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Why I built this
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400">
            Traders holding vega/gamma exposure into event-driven catalysts have no single place
            that connects what&apos;s about to happen in the world to what it does to their
            specific position. They&apos;re left to manually (and often wrongly) infer how a
            catalyst will hit their exposure, using tools that, even when they do show the data,
            don&apos;t explain it well enough for newer traders to use.
          </p>
        </section>

        <section className="border-t border-zinc-900 py-14">
          <h2 className="mb-8 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            What&apos;s actually built
          </h2>
          <div className="flex flex-col gap-6">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <GexPreviewCard />
              <p className="mt-4 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">Positioning Snapshot.</span> Live spot
                price, gamma exposure by strike, and IV rank for NQ, pulled from real options data.
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <CalendarPreviewCard />
              <p className="mt-4 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">Event Calendar.</span> Upcoming
                high-impact macro events, so you know what&apos;s coming before it hits your
                position.
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <AiBriefPreviewCard />
              <p className="mt-4 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">AI Event Brief.</span> A plain-English
                note on any event, grounded only in the real numbers on screen.
              </p>
            </div>
          </div>

          <a
            href="/dashboard"
            className="mt-10 inline-block rounded-full bg-sky-500 px-8 py-3 text-sm font-semibold text-black transition-colors hover:bg-sky-400"
          >
            View Live Dashboard
          </a>
        </section>
      </main>
    </div>
  );
}
