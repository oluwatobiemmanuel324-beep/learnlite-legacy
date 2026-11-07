export default function Privacy() {
  return (
    <main className="min-h-screen bg-[#0B0F17] px-5 py-12 text-slate-200 sm:px-8">
      <article className="mx-auto max-w-3xl space-y-6">
        <a href="/" className="text-sm font-semibold text-slate-300 hover:text-white">Back to LearnLite</a>
        <header className="space-y-2 border-b border-slate-800 pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-300">LearnLite Privacy</p>
          <h1 className="text-3xl font-black text-white">Privacy policy</h1>
          <p className="text-sm text-slate-400">Last updated: November 6, 2026</p>
        </header>
        <section className="space-y-3 text-sm leading-7 text-slate-300">
          <h2 className="text-xl font-bold text-white">Advertising and cookies</h2>
          <p>
            LearnLite may use Google AdSense to display advertisements to free-tier users. Google and its
            partners may use cookies or similar technologies to personalize, measure, and limit advertising.
            Pro users and Elite Builders do not receive advertisements, and LearnLite does not load AdSense
            scripts for either ad-free account type.
          </p>
          <p>
            Advertising is shown in clearly labeled, separated containers. Users must not be encouraged to
            click advertisements, and LearnLite does not generate invalid clicks or impressions.
          </p>
          <h2 className="pt-3 text-xl font-bold text-white">Your choices</h2>
          <p>
            You can accept or decline optional advertising cookies using the consent banner. Essential
            application storage may still be used for authentication and core preferences.
          </p>
          <p>
            For more information about Google’s advertising data practices, review Google’s published
            advertising and privacy documentation.
          </p>
          <h2 className="pt-3 text-xl font-bold text-white">Data handling and EU consent</h2>
          <p>
            LearnLite collects account, course, and activity data needed to provide authentication,
            learning features, messaging, payments, and support. We do not sell personal data.
            Optional advertising storage is activated only after consent. Users in the European
            Economic Area, the United Kingdom, and Switzerland can refuse or withdraw consent at any time.
          </p>
        </section>
      </article>
    </main>
  );
}
