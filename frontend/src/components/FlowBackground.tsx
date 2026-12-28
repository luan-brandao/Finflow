export default function FlowBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(100,116,139,0.14)_1px,transparent_0)] bg-[size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_72%)]" />
      <div className="float-slow absolute -left-32 top-10 h-96 w-96 rounded-full bg-brand-500/15 blur-3xl" />
      <div className="float-slower absolute -right-32 top-64 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
      <svg className="absolute inset-x-0 top-0 h-[560px] w-full" viewBox="0 0 1440 560" fill="none" preserveAspectRatio="none">
        <defs>
          <linearGradient id="flow-bg" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4F46E5" />
            <stop offset="1" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <path className="flow-line" d="M-40 150 C 240 60, 420 240, 720 150 S 1200 60, 1480 160" stroke="url(#flow-bg)" strokeWidth="2" opacity="0.35" />
        <path className="flow-line" d="M-40 250 C 260 160, 460 340, 760 250 S 1220 160, 1480 260" stroke="url(#flow-bg)" strokeWidth="2" opacity="0.22" />
        <path className="flow-line" d="M-40 350 C 280 270, 500 430, 800 350 S 1240 270, 1480 360" stroke="url(#flow-bg)" strokeWidth="2" opacity="0.14" />
      </svg>
    </div>
  )
}
