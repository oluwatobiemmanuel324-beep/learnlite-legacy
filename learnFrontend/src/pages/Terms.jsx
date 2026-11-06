export default function Terms() {
  return (
    <main className="min-h-screen bg-[#0B0F17] px-5 py-12 text-slate-200 sm:px-8">
      <article className="mx-auto max-w-3xl space-y-6">
        <a href="/" className="text-sm font-semibold text-slate-300 hover:text-white">Back to LearnLite</a>
        <header className="space-y-2 border-b border-slate-800 pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-300">LearnLite Legal</p>
          <h1 className="text-3xl font-black text-white">Terms and conditions</h1>
          <p className="text-sm text-slate-400">Last updated: November 6, 2026</p>
        </header>
        <section className="space-y-4 text-sm leading-7 text-slate-300">
          <h2 className="text-xl font-bold text-white">Using LearnLite</h2>
          <p>You must provide accurate account information, keep your credentials secure, and use the platform lawfully. You are responsible for content you submit and for respecting other learners and instructors.</p>
          <h2 className="text-xl font-bold text-white">Payments and subscriptions</h2>
          <p>Paid subscriptions and wallet transactions are processed through the configured payment provider. Access is granted only after successful payment confirmation. Refunds, where applicable, are handled according to the transaction terms shown at checkout.</p>
          <h2 className="text-xl font-bold text-white">Content and conduct</h2>
          <p>Do not upload content that infringes rights, contains malicious code, impersonates others, or disrupts the service. LearnLite may remove violating content and restrict accounts when necessary to protect the community.</p>
          <h2 className="text-xl font-bold text-white">Service limitations</h2>
          <p>LearnLite provides educational tools and does not guarantee employment, investment returns, or uninterrupted availability. Nothing on the platform replaces professional advice.</p>
          <h2 className="text-xl font-bold text-white">Contact</h2>
          <p>Questions about these terms can be sent through the in-app support channel.</p>
        </section>
      </article>
    </main>
  );
}
