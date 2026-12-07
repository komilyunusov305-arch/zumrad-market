const fs = require("node:fs");
const path = require("node:path");

const supabaseUrl = (process.env.SUPABASE_URL || "").trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
const storeSlug = (process.env.SUPABASE_STORE_SLUG || "pilot-store").trim();

if (!supabaseUrl || !supabaseAnonKey || !storeSlug) {
  throw new Error("Set SUPABASE_URL, SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY), and SUPABASE_STORE_SLUG.");
}
if (supabaseAnonKey.startsWith("sb_secret_")) {
  throw new Error("A secret Supabase key was provided. Configure only the public anon/publishable key.");
}
const keyParts = supabaseAnonKey.split(".");
if (keyParts.length === 3) {
  let payload;
  try {
    payload = JSON.parse(Buffer.from(keyParts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  } catch (error) {
    throw new Error(`SUPABASE_ANON_KEY must be a valid public key: ${error.message}`);
  }
  if (payload.role === "service_role") {
    throw new Error("A service-role JWT was provided. Configure only the public anon/publishable key.");
  }
}

const url = new URL(supabaseUrl);
if (url.protocol !== "https:" && url.hostname !== "localhost") {
  throw new Error("SUPABASE_URL must use HTTPS.");
}
if (url.username || url.password) {
  throw new Error("SUPABASE_URL must not contain embedded credentials.");
}

const target = path.join(__dirname, "..", "website", "config.json");
fs.writeFileSync(target, `${JSON.stringify({ supabaseUrl: url.origin, supabaseAnonKey, storeSlug }, null, 2)}\n`, "utf8");
console.log(`Wrote public Supabase configuration to ${target}`);
