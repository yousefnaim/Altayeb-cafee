import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "الطيب كافيه",
    short_name: "الطيب",
    description: "نظام كاشير الطيب كافيه — يعمل حتى بدون إنترنت",
    start_url: "/sell",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#7a1d3a",
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
