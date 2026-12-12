import Head from "next/head";
import { Work_Sans, IBM_Plex_Mono, Poppins } from "next/font/google";
import "@/styles/globals.css";
// Leaflet's own stylesheet (tile/marker positioning) - only Next.js's
// custom _app.js can import global CSS from node_modules, so it lives
// here rather than in components/CompetitorMap.js itself.
import "leaflet/dist/leaflet.css";
import AgeGate from "@/components/AgeGate";
import { AuthProvider } from "@/lib/AuthContext";
import { CartProvider } from "@/lib/CartContext";
import { CompareProvider } from "@/lib/CompareContext";
import { WishlistProvider } from "@/lib/WishlistContext";
import { ToastProvider } from "@/lib/ToastContext";
import { TooltipProvider } from "@/components/ui/tooltip";

// Matches the .dc.html prototype's Google Fonts <link>
// (family=Work+Sans:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600)
const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-work-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

// Not a confirmed match to dashboard.jpeg's actual mockup font (no font
// name was available) - Poppins picked as the closest common rounded,
// bold-friendly dashboard font. Scoped to the dashboard shell only (see
// .dashboard-font in globals.css) rather than applied site-wide.
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

// font-family lives on the `.mk-app-font` rule (globals.css), applied to
// the wrapping div below rather than on html/body: next/font's `variable`
// classNames only define --font-work-sans on this div and its descendants,
// and CSS variables don't flow upward — a font-family rule on html/body
// (an ancestor) would resolve before the variable exists and every page
// would silently fall back to the browser's default serif.
export default function App({ Component, pageProps }) {
  return (
    <div className={`${workSans.variable} ${ibmPlexMono.variable} ${poppins.variable} mk-app-font`}>
      {/* Without this, phones render every page at a virtual desktop width
          (~980px) and zoom out to fit, so none of globals.css's
          @media (max-width: 767px) rules - the mobile tab bar, the
          sidebar/content-rail collapse, the footer grid - ever actually
          trigger on a real device. Set once here (not per-page, not in
          _document.js - see that file's comment) so it applies everywhere. */}
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <TooltipProvider delayDuration={200}>
        <ToastProvider>
          <AgeGate>
            <AuthProvider>
              <CartProvider>
                <CompareProvider>
                  <WishlistProvider>
                    <a href="#main-content" className="skip-link">
                      Skip to content
                    </a>
                    <Component {...pageProps} />
                  </WishlistProvider>
                </CompareProvider>
              </CartProvider>
            </AuthProvider>
          </AgeGate>
        </ToastProvider>
      </TooltipProvider>
    </div>
  );
}
