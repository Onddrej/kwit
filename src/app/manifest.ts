import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kwit",
    short_name: "Kwit",
    description: "Zdieľanie skupinových výdavkov",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "sk",
    background_color: "#f4f6f1",
    theme_color: "#f4f6f1",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
