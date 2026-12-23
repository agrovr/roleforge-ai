import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { privateMetadata, publicMetadata } from "./publicMetadata";

test("page-specific share cards keep both branded images and their own canonical URL", () => {
  const page = publicMetadata({
    title: "Resume Templates",
    description: "Browse templates.",
    alternates: { canonical: "/templates" },
  });
  assert.equal(page.openGraph?.url, "/templates");
  assert.equal(page.openGraph?.title, page.twitter?.title);
  for (const card of [page.openGraph, page.twitter]) {
    const images = card?.images;
    assert.ok(Array.isArray(images) && images.length > 0);
    const image = images[0];
    assert.ok(typeof image === "object" && "url" in image);
    assert.ok(existsSync(`app${image.url}`));
  }
});

test("account layouts opt out of indexing and clear the home canonical", () => {
  assert.deepEqual(privateMetadata.robots, { index: false, follow: false });
  assert.equal(privateMetadata.alternates, null);
});
