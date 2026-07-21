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
    // TODO: أضف /public/icons/icon-192.png و icon-512.png وارجعهم هون
    // عشان يظهر «تثبيت على الشاشة الرئيسية». الأوفلاين بيشتغل بدونهم.
    icons: [],
  };
}
