import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DisasterReady — Emergency Intelligence & Preparedness",
    short_name: "DisasterReady",
    description:
      "Be Prepared. Stay Informed. Stay Safe. Intelligent emergency preparedness platform.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B1420",
    theme_color: "#101B2D",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
