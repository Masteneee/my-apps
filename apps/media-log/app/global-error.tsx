"use client";
// The last safety net: shown if even the main layout (nav bar, fonts) crashes.
// It replaces the whole page, so it brings its own <html> and <body> and
// can't use the app's stylesheet: the few styles here are written inline.

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <title>Something went wrong · MediaLog</title>
        <h1>MediaLog hit a problem</h1>
        <p>Your logs are safe. Try again in a moment.</p>
        <button type="button" onClick={() => retry()} style={{ marginTop: "1rem", padding: "0.5rem 1rem" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
