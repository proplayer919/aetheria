export function AboutPage() {
  return (
    <article className="about-page">
      <p className="eyebrow">About</p>
      <h1>Aetheria</h1>
      <p className="page-intro">
        A procedural universe encyclopedia. Each seed defines a reproducible collection of galaxies,
        star systems, planets, species, cultures, and languages.
      </p>
      <section className="about-section">
        <h2>How it works</h2>
        <p>Choose a universe seed, then follow canonical links to explore the worlds it generates.</p>
      </section>
      <section className="about-section">
        <h2>Pronunciation audio</h2>
        <p>
          Pronunciation audio is synthesized locally with eSpeak NG and the eSpeak NG WASM
          driver. These components are licensed under GPL-3.0; read the{" "}
          <a href="/vendor/espeak-ng/LICENSE">license</a> or view the{" "}
          <a href="https://github.com/classical-cat-dh-lab/espeak-ng-wasm/tree/v0.1.1">
            driver source
          </a>.
        </p>
      </section>
    </article>
  );
}
