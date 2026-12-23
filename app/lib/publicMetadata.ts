import type { Metadata } from "next";

type PublicPage = {
  title: string;
  description: string;
  alternates: { canonical: string };
};

export function publicMetadata(page: PublicPage): Metadata {
  const title = `${page.title} | RoleForge AI`;
  const description = page.description;
  const image = { width: 1200, height: 630, alt: "RoleForge AI resume studio and sample resume" };
  return {
    ...page,
    openGraph: {
      title,
      description,
      url: page.alternates.canonical,
      siteName: "RoleForge AI",
      images: [{ ...image, url: "/opengraph-image.jpg" }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ ...image, url: "/twitter-image.jpg" }],
    },
  };
}

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false },
  alternates: null,
};
