import { defineRailway, project, service } from "railway/iac";

// A named partial scopes changes to this repository's resources in one environment.
export const partial = "roleforge-site";

export default defineRailway((ctx) => {
  const production = ctx.isEnvironment("production");
  if ((!production && !ctx.isEnvironment("candidate")) || (ctx.projectName && ctx.projectName !== "RoleForge AI")) {
    throw new Error("Select RoleForge AI and its production or candidate environment.");
  }

  const roleforgeSite = service(production ? "roleforge-site" : "roleforge-web", {
    build: { buildCommand: "node scripts/check_free_host.mjs && npm run build", buildEnvironment: "V3", builder: "RAILPACK" },
    start: production
      ? "node scripts/check_free_host.mjs && exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0"
      : "node scripts/check_free_host.mjs && npm run start -- --hostname 0.0.0.0",
    healthcheck: production ? "/login" : "/",
    healthcheckTimeout: 90,
    replicas: { "ams": 1 },
    deploy: { sleepApplication: true, restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 2 },
    ...(production && {
      domains: [{ domain: "roleforge.fyi", port: 3000 }],
      cdn: { enabled: true, htmlCaching: "never", purgeOnDeploy: "all" },
    }),
  });

  return project("RoleForge AI", {
    variables: { managed: false },
    resources: [roleforgeSite],
  });
});
