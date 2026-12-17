# RoleForge AI

RoleForge helps people edit a resume for one particular job. Let the reader see that work. In a sample, show the source sentence and the proposed edit together or give the reader a clear switch between them. Preserve the facts in both versions.

## Identity

Use the [shared wordmark](../app/components/Brand.tsx) for navigation. The R ends with a copper stroke like the mark an editor leaves beside a line of text. At small sizes use the R alone with an accessible link name. Keep the space around it at least as wide as its vertical stem.

| Asset | Use |
| --- | --- |
| [Ink mark](../public/brand/logo-mark.svg) | Light surfaces |
| [Reversed mark](../public/brand/logo-mark-dark.svg) | Dark surfaces |
| [Square tile](../public/brand/logo-tile.svg) | Profiles and app icons |
| [Social card](../app/opengraph-image.jpg) | 1200 × 630 link previews |

The [folded paper bird](../app/components/PaperSwift.tsx) appears at the start of the landing, sign-in, and upload journeys. Its brief entrance and the sample page turn respect reduced motion. Use blue to indicate a primary or selected action and reserve copper for the bird and editorial marks.

## Page composition

Use Fraunces for the wordmark, page title, and short editorial notes. Use Inter for actions, labels, long copy, and controls. Keep exported resumes in the selected template typography.

| Role | Light | Dark |
| --- | --- | --- |
| Paper | #FBFCFE | #101822 |
| Ink | #17243A | #FAF8EF |
| Primary actions | #3856CF | #A9BCFF |
| Editorial emphasis | #AE421E | #FFAC86 |
| Document backdrop | #E2EAFA | #23344A |
| Secondary text | #445167 | #CBD2DC |

The blue document backdrop connects the sample edit, template preview, and Studio upload area. Keep actual document paper plain. Use space or a single neutral divider between groups. Leave the wordmark unframed and preserve a solid focus outline for keyboard users. Reserve copper for emphasis and annotations. Give status messages a text label and retain their semantic colors.

Use one clear next action in each decision area. Keep account state, remaining usage, and export availability near the action they affect. Avoid repeating these details on decorative cards. Keep sample content explicitly labeled and separate from account data.

See [shared styles](../app/editorial.css) and [sample interaction](../app/components/ResumeProof.tsx). Check light and dark themes, reduced motion, keyboard focus, and mobile text wrapping when changing shared components.
