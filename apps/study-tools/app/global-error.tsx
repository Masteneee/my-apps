"use client";
// The last safety net: if even the layout (top bar, login) crashes, Next.js
// shows this. It replaces the whole page, so it brings its own <html> and
// <body>, and its colours are written inline (globals.css may not have loaded).

export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f8f7f2", color: "#1f2430" }}>
        <main style={{ maxWidth: 420, margin: "15vh auto", padding: "0 20px", textAlign: "center" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26 }}>Révise a planté</h1>
          <p style={{ color: "#5a6070" }}>Rien n&apos;a été effacé. Recharge la page pour continuer.</p>
          <button
            type="button"
            onClick={retry}
            style={{ marginTop: 12, minHeight: 48, padding: "0 20px", borderRadius: 12, border: 0, background: "#2347a3", color: "#fff", fontSize: 16 }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
