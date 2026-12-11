"use client";
// The last safety net: shown if even the main layout (top bar, fonts) crashes.
// It replaces the whole page, so it brings its own <html> and <body> and
// can't use the app's stylesheet: the few styles here are written inline,
// in the app's linen and moss colours.

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "4rem 1.5rem",
          background: "#f6f4ef",
          color: "#23302a",
        }}
      >
        <title>Something went wrong · Wellbeing</title>
        <h1>Wellbeing hit a problem</h1>
        <p>What you already saved is safe. Try again in a moment.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            marginTop: "1rem",
            padding: "0.75rem 1.25rem",
            borderRadius: "0.75rem",
            border: 0,
            background: "#3f6b55",
            color: "#ffffff",
            fontSize: "1rem",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
