/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  async redirects() {
    return [
      // Viewer destinations must leave the Creator Hub host. Its /login and
      // /settings routes intentionally remain creator-specific.
      ...["live", "movies", "series", "originals", "title", "discover", "search", "about", "blog", "contact", "mylist", "mymovies", "profiles", "policy", "register", "verify-email", "forgot-password", "reset-password", "oauth"].map((path) => ({
        source: `/${path}/:path*`,
        has: [{ type: "host", value: "creator.wanzami.tv" }],
        destination: `https://www.wanzami.tv/${path}/:path*`,
        permanent: false,
      })),
      // blog.wanzami.tv is retired as a destination. The blog is canonical at
      // wanzami.tv/blog, so every request on the subdomain moves there with a
      // permanent redirect and keeps its path and query. The /blog/:path* rule
      // is listed first so a visitor who already holds a /blog/... URL on the
      // subdomain does not get double-prefixed.
      {
        source: "/blog/:path*",
        has: [{ type: "host", value: "blog.wanzami.tv" }],
        destination: "https://www.wanzami.tv/blog/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "blog.wanzami.tv" }],
        destination: "https://www.wanzami.tv/blog/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      // beforeFiles so the host rule wins over the filesystem match for "/".
      beforeFiles: [
        // creator.wanzami.tv serves the Creator Hub at its root, and
        // /apply (signup), /login, /onboarding, /dashboard, /settings map
        // onto the matching /creators/* pages so the subdomain reads as its
        // own site.
        //
        // Routes are listed explicitly rather than with a /:path* catch-all:
        // a catch-all also rewrites /_next/static/... asset requests on this
        // host to /creators/_next/..., which 404s and strips all CSS/JS.
        {
          source: "/",
          has: [{ type: "host", value: "creator.wanzami.tv" }],
          destination: "/creators",
        },
        {
          source: "/:page(apply|login|onboarding|dashboard|settings|earnings)",
          has: [{ type: "host", value: "creator.wanzami.tv" }],
          destination: "/creators/:page",
        },
        {
          source: "/submissions/new",
          has: [{ type: "host", value: "creator.wanzami.tv" }],
          destination: "/creators/submissions/new",
        },
        {
          source: "/submissions/:id",
          has: [{ type: "host", value: "creator.wanzami.tv" }],
          destination: "/creators/submissions/:id",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
