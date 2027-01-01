/**
 * Checks presence of required & optional production environment secrets
 * WITHOUT ever printing secret values or partial prefixes.
 */
const REQUIRED_FOR_PRODUCTION = [
  "PRINTSHOP_WEBHOOK_SECRET",
  "ALAA_SAAS_API_SECRET",
  "ALAA_SYNC_API_KEY",
];

const OPTIONAL = [
  "GEMINI_API_KEY",
  "ALAA_SYNC_API_KEY",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CURRENCY_API_KEY",
  "MAIN_SITE_SSO_VERIFY_URL",
  "MAIN_SITE_RENEW_URL",
  "GOOGLE_CLOUD_MONITORING_ENABLED",
];

function hasConfiguredSecret(key) {
  const raw = (process.env[key] || "").trim();
  if (!raw) return false;
  if (
    /^<[^>]+>$/.test(raw) ||
    /^(?:MY|YOUR|REPLACE|CHANGE)_[A-Z0-9_]+$/i.test(raw) ||
    /^CHANGE_?ME$/i.test(raw)
  ) {
    return false;
  }
  return true;
}

let missingRequired = 0;
console.log("=== Production Secret Presence Check (values NEVER printed) ===");
for (const key of REQUIRED_FOR_PRODUCTION) {
  const isSet = hasConfiguredSecret(key);
  console.log(`[REQUIRED] ${key}: ${isSet ? "SET" : "MISSING"}`);
  if (!isSet) missingRequired += 1;
}
for (const key of OPTIONAL) {
  const isSet = hasConfiguredSecret(key);
  console.log(`[OPTIONAL] ${key}: ${isSet ? "SET" : "NOT_SET"}`);
}

if (missingRequired > 0) {
  console.error(`\nResult: ${missingRequired} required webhook/API secret(s) are missing. Affected routes fail closed with HTTP 503.`);
  process.exitCode = 1;
} else {
  console.log("\nResult: All required production secrets are present.");
}
