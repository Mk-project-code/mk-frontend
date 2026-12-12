import { Html, Head, Main, NextScript } from "next/document";

// The viewport meta tag lives in _app.js, not here - Next.js's Pages
// Router manages viewport per-page/per-app via next/head and warns
// ("viewport meta tags should not be used in _document.js's <Head>")
// if it's set in this file instead, since _document only renders once
// for the initial HTML shell.
export default function Document() {
  return (
    <Html lang="en">
      <Head />
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
