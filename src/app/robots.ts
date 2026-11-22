import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // private, per-user areas are never indexed
        disallow: ["/api/", "/dashboard", "/play/", "/couple", "/achievements", "/leaderboard", "/memories", "/challenges", "/notifications", "/settings", "/admin", "/reset-password", "/verify-email"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
