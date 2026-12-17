# RoleForge launch readiness · December 14–16, 2026

**Ready for candidate review.** All seven production audit checks passed on December 16. Frontend CI in that audit covers 3e36399. The redesign still needs its own CI and release verification.

## Evidence by environment

| Environment | What passed | Scope |
| --- | --- | --- |
| Frontend candidate | Clean install, Next.js 16.5.1 build, 691 tests, typecheck, lint, zero npm audit findings | Includes the patched lockfile, contrast and motion updates, and stricter billing proof checks. |
| Local production browser | 11 public pages in light and dark themes at 320, 390, 768, 1180 and 1440 CSS pixels plus narrow desktop at 390 | Interactive layout checks. Automated accessibility scans reported no violations in 44 public page, theme and width combinations. Manual accessibility review remains separate. |
| Local backend | 62 tests with the local parser versions and 62 with deployed pypdf 6.19.0 and python-multipart 0.0.32 | One upstream google-genai deprecation warning. No live AI generation in these checks. |
| Deployed frontend | [Signed-in production smoke](https://github.com/agrovr/roleforge-ai/actions/runs/49199039211) | Covers account and free-plan access, projects, upload, PDF, downloads and export restrictions for the existing release. |
| Deployed backend | [Production smoke](https://github.com/agrovr/roleforge-ai-backend/actions/runs/49199611635) | Revision 80557d5. Public health, readiness, CORS and authentication checks also passed independently. |

## Premium verification

The December 14 live checkout used a single-use discount. The invoice had $0 due and $0 paid. Stripe reported the checkout event delivered, and the temporary account had active Premium access with the matching subscription. Cancellation and account deletion were independently confirmed. Keep redacted evidence outside Git. Card charging and renewal were outside the test.

The local production build used that account to verify upload, PDF, DOCX and TXT downloads, project creation, rename, removal and restore data. The browser test caught collapsed Settings metrics. After the CSS fix and rebuild, Studio, restored Studio and Settings passed at 375 and 1440 CSS pixels.

## Remaining release checks

1. Review candidate CI and preview results. Verify sign-in and return paths, dashboard, generation with fictional data and sign-out. Check support notification delivery only with an authorized test destination.
2. Obtain release approval before merging. Confirm Vercel serves the intended revision, rerun signed-in frontend and backend smoke, and verify the launch audit on that release.

## Repeatable checks

Run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` in the frontend. Start that build and supply its URL explicitly to `npm run smoke:frontend -- --base-url <url>` and `npm run smoke:layout -- --base-url <url> --require-chrome`. For the signed-in verification, require `--require-signed-in-smoke --require-backend-workflow-smoke` on the frontend command and `--require-signed-in-layout` on the layout command. A skipped check is incomplete.

Run `npm run audit:launch` in the linked project with the authorized operator environment. Do not skip the proof or change its age limit for release sign-off.
