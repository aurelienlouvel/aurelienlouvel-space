import type { NextConfig } from "next";
import { withMotionStudio } from "motion-studio/next";

// `satisfies` plutôt qu'une annotation : le type attendu par `withMotionStudio` n'accepte pas `NextConfig`
// tel quel (son `turbopack` n'a pas de signature d'index), mais les clés restent vérifiées par Next.
const nextConfig = {
  experimental: {
    viewTransition: true,
  },
  // Les polices et la photo du CV sont lues sur le disque à la génération du PDF (`lib/resume/render.tsx`).
  outputFileTracingIncludes: {
    "/aurelien-louvel-resume-en.pdf": ["./src/lib/resume/fonts/*.ttf", "./src/lib/resume/portrait.png"],
    "/aurelien-louvel-cv-fr.pdf": ["./src/lib/resume/fonts/*.ttf", "./src/lib/resume/portrait.png"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/files/87awwrcu/**",
      },
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/87awwrcu/**",
      },
    ],
  },
  async redirects() {
    // Seuls les articles sont traduits : les autres pages ont existé en français (27-28/12/2026).
    return [
      { source: "/fr", destination: "/work", permanent: false },
      { source: "/fr/:page(work|info|play)", destination: "/:page", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Le staging (staging.aurelienlouvel.space, et le .com qui y redirige) est public (on le partage)
        // mais ne doit pas être indexé. Conditionné au domaine : la règle peut
        // suivre le code jusqu'à `production` sans effet. Pas de robots.txt
        // `Disallow` : il empêcherait les robots de lire ce noindex.
        source: "/:path*",
        has: [{ type: "host", value: "^staging\\.aurelienlouvel\\.(com|space)$" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
} satisfies NextConfig;

// Motion Studio (éditeur d'animations) : le wrapper ne s'active que sous `next dev`, les builds et
// `next start` restent intacts. Il se complète du serveur Studio, à lancer à côté du serveur de dev :
// `pnpm exec motion-studio serve` (http://localhost:5200).
export default withMotionStudio(nextConfig);
