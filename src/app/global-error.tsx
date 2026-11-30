"use client";

/**
 * Last-resort boundary that replaces the root layout, so it has no translations or theme:
 * the message is shown in both languages and follows the OS color scheme.
 */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Inter, system-ui, sans-serif",
          colorScheme: "light dark",
          textAlign: "center",
          padding: 16,
        }}
      >
        <title>Closewise</title>
        <main>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Что-то пошло не так · Something went wrong</h1>
          <p style={{ opacity: 0.7, margin: "0 0 20px" }}>
            Обновите страницу или попробуйте позже. · Reload the page or try again later.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "#7c3aed",
              color: "#fff",
              border: 0,
              borderRadius: 8,
              padding: "10px 18px",
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Повторить · Try again
          </button>
        </main>
      </body>
    </html>
  );
}
