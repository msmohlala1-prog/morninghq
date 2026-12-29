import type { MetadataRoute } from "next";

// iPhones only allow notifications for sites added to the Home Screen, which needs this.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MorningHQ",
    short_name: "MorningHQ",
    description: "Care coordination for your family",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FAFAFE",
    theme_color: "#7C3AED",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
