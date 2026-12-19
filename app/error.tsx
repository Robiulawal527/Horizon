"use client"; // Error recovery buttons require browser interaction.
export default function ErrorScreen({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    // A genuine unexpected error gets a recovery screen rather than a blank page.
    <main className="mission-overlay">
      <section className="briefing" role="alert">
        <span className="eyebrow">CONNECTION TO SECTOR LOST</span>
        <h1>Let's get you back in.</h1>
        <p>
          The game could not finish rendering. Retry the scene, or reload the
          page in a desktop browser with WebGL enabled.
        </p>
        <button className="primary" onClick={retry}>
          Retry game
        </button>
      </section>
    </main>
  );
}
