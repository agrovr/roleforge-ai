# RoleForge website deployment configuration

This repository manages the `roleforge-site` partial in one RoleForge AI environment at a time. Use roleforge-site in production with Website mode, roleforge.fyi, HTML caching disabled and host checks. Only candidate uses roleforge-web. Variables remain in Railway. Keep credentials and plan files out of Git.

Use a Railway session scoped to the intended environment. Run these commands from the repository root with Node 22.18+ and the Railway CLI on PATH. Install the configuration SDK separately from the application.

```sh
npm ci --prefix .railway --ignore-scripts --no-audit --no-fund
railway config plan --environment production --verbose --out .railway/review.plan
```

Review the target, partial, changed fields and the last verified backup. Stop if a plan creates or deletes a service, changes storage or variables, or modifies a different service. For an approved change, apply that same plan with `railway config apply --environment production --plan .railway/review.plan`. Use candidate in both commands for the test environment. If Railway reports drift, review a fresh plan. Verify a second plan has no changes.

Deploy the tested application from a clean source archive, excluding this directory. Check the /login release marker and sign-in, then restore an existing project and compare its original protected PDF. A source rollback alone does not revert Railway settings. Review a plan from the previous known-good configuration before reverting settings.
