import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("app/account-menu.css", "utf8");

test("the site shares a solid, scrollable account surface in both themes", () => {
  assert.match(readFileSync("app/layout.tsx", "utf8"), /import "\.\/account-menu.css"/);
  assert.match(css, /background: var\(--surface\)/);
  assert.match(css, /overflow: hidden auto/);
  assert.match(css, /overscroll-behavior: contain/);
  assert.match(css, /max-height: calc\(100dvh - var\(--menu-top\) - 14px - env/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /@container studio-account-popover/);
  assert.doesNotMatch(css, /gradient\(|backdrop-filter|font-weight: [89]00/);
});

test("all account menus keep navigation and sign-out outside optional detail", () => {
  for (const path of ["app/page.tsx", "app/app/page.tsx", "app/settings/page.tsx", "app/templates/page.tsx", "app/components/PublicAccountMenu.tsx"]) {
    const page = readFileSync(path, "utf8");
    const menu = page.slice(page.indexOf('className="studio-account-popover'));
    assert.ok(menu.includes("Close account"), path);
    assert.ok(menu.indexOf("studio-account-shortcuts") > 0 && menu.indexOf("studio-account-shortcuts") < menu.indexOf("account-fold"), path);
    assert.match(menu, /<summary>Account tools<\/summary>/);
    assert.ok(/<\/details>\s*<form [^>]*action="\/auth\/signout"/.test(menu), path);
  }
});
