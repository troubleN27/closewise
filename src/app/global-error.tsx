"use client";

/**
 * Last-resort boundary that replaces the root layout, so it has no translations or theme:
 * the message is shown in both languages on the black brand canvas.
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
          fontFamily: "Onest, system-ui, sans-serif",
          background: "#000000",
          color: "#ffffff",
          colorScheme: "dark",
          textAlign: "center",
          padding: 16,
        }}
      >
        <title>Closewise</title>
        <main>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Что-то пошло не так · Something went wrong</h1>
          <p style={{ color: "#898989", margin: "0 0 20px" }}>
            Обновите страницу или попробуйте позже. · Reload the page or try again later.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "linear-gradient(100deg, #92fe9d, #00c9ff)",
              color: "#000",
              fontWeight: 600,
              border: 0,
              borderRadius: 10,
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
