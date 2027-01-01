import fs from "fs";
import dotenv from "dotenv";
import { initializeApp as initAdminApp, getApps as getAdminApps, getApp as getAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { hashStaffPassword } from "../server/staffAuth";

dotenv.config();

interface BackfillSummary {
  mode: "dry-run" | "apply";
  restaurantsUpdated: number;
  menuItemsUpdated: number;
  categoriesUpdated: number;
  menusUpdated: number;
  addonsUpdated: number;
  staffHashesUpgraded: number;
  unresolved: Array<{ collection: string; id: string; reason: string }>;
}

async function run(): Promise<void> {
  const applyMode = process.argv.includes("--apply");
  const mode: "dry-run" | "apply" = applyMode ? "apply" : "dry-run";

  let projectId = (process.env.FIREBASE_PROJECT_ID || "alaa-reklam").trim();
  let databaseId = (process.env.FIREBASE_DATABASE_ID || "ai-studio-30776438-8471-42a7-9bad-50d61465027f").trim();

  if (fs.existsSync("./firebase-applet-config.json")) {
    const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
    projectId = (process.env.FIREBASE_PROJECT_ID || config.projectId || projectId).trim();
    databaseId = (process.env.FIREBASE_DATABASE_ID || config.firestoreDatabaseId || databaseId).trim();
  }

  const adminApp = getAdminApps().length ? getAdminApp() : initAdminApp({ projectId });
  const adminAuth = getAdminAuth(adminApp);
  const adminDb = databaseId && databaseId !== "(default)"
    ? getAdminFirestore(adminApp, databaseId)
    : getAdminFirestore(adminApp);

  const summary: BackfillSummary = {
    mode,
    restaurantsUpdated: 0,
    menuItemsUpdated: 0,
    categoriesUpdated: 0,
    menusUpdated: 0,
    addonsUpdated: 0,
    staffHashesUpgraded: 0,
    unresolved: [],
  };

  console.log(`\n🔎 Running Menu & Ownership Backfill in [${mode.toUpperCase()}] mode (project=${projectId}, db=${databaseId})`);

  // 1. Load tenants & build authoritative ownerUid <-> restaurantId / slug maps
  const tenantsSnap = await adminDb.collection("tenants").get();
  const restaurantsSnap = await adminDb.collection("restaurants").get();

  const ownerByRestaurantKey = new Map<string, string>();
  const defaultRestaurantByOwner = new Map<string, string>();
  const existingRestaurants = new Map<string, Record<string, any>>();

  restaurantsSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    existingRestaurants.set(docSnap.id, data);
    const ownerUid = typeof data.ownerUid === "string" ? data.ownerUid.trim() : "";
    if (ownerUid) {
      ownerByRestaurantKey.set(docSnap.id, ownerUid);
      if (data.restaurantId) ownerByRestaurantKey.set(String(data.restaurantId), ownerUid);
      if (data.slug) ownerByRestaurantKey.set(String(data.slug), ownerUid);
      if (!defaultRestaurantByOwner.has(ownerUid)) {
        defaultRestaurantByOwner.set(ownerUid, String(data.restaurantId || docSnap.id));
      }
    }
  });

  // Resolve missing ownerUid on tenants via Firebase Auth by email if available
  const tenantRecords: Array<{ docId: string; restaurantId: string; slug?: string; ownerUid?: string; name?: string }> = [];
  for (const docSnap of tenantsSnap.docs) {
    const data = docSnap.data() || {};
    const restaurantId = String(data.id ?? docSnap.id);
    const slug = typeof data.slug === "string" && data.slug.trim() ? data.slug.trim() : undefined;
    let ownerUid = typeof data.ownerUid === "string" && data.ownerUid.trim() ? data.ownerUid.trim() : "";

    if (!ownerUid && typeof data.email === "string" && data.email.includes("@")) {
      try {
        const userRecord = await adminAuth.getUserByEmail(data.email.trim());
        if (userRecord?.uid) {
          ownerUid = userRecord.uid;
        }
      } catch {
        // User may not exist in Auth yet
      }
    }

    if (ownerUid) {
      ownerByRestaurantKey.set(restaurantId, ownerUid);
      if (slug) ownerByRestaurantKey.set(slug, ownerUid);
      if (!defaultRestaurantByOwner.has(ownerUid)) {
        defaultRestaurantByOwner.set(ownerUid, restaurantId);
      }
    }
    tenantRecords.push({
      docId: docSnap.id,
      restaurantId,
      slug,
      ownerUid: ownerUid || undefined,
      name: typeof data.name === "string" ? data.name : undefined,
    });
  }

  // 2. Ensure restaurants/{restaurantId} and restaurants/{slug} both carry ownerUid + restaurantId
  for (const tenant of tenantRecords) {
    if (!tenant.ownerUid) {
      summary.unresolved.push({
        collection: "tenants",
        id: tenant.docId,
        reason: "Missing ownerUid and no matching Firebase Auth account by email",
      });
      continue;
    }

    const targets = [tenant.restaurantId, ...(tenant.slug && tenant.slug !== tenant.restaurantId ? [tenant.slug] : [])];
    for (const key of targets) {
      const existing = existingRestaurants.get(key);
      const needsUpdate = !existing || existing.ownerUid !== tenant.ownerUid || !existing.restaurantId;
      if (needsUpdate) {
        summary.restaurantsUpdated += 1;
        if (applyMode) {
          await adminDb.collection("restaurants").doc(key).set(
            {
              restaurantId: tenant.restaurantId,
              ...(tenant.slug ? { slug: tenant.slug } : {}),
              ...(tenant.name && !existing?.name ? { name: tenant.name } : {}),
              ownerUid: tenant.ownerUid,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }
      }
    }
  }

  // 3. Helper to backfill menu_items, categories, menus, addons
  const inferRestaurantIdFromDocId = (collectionName: string, docId: string): string | null => {
    if (collectionName === "menus") {
      if (docId.startsWith("restaurant_")) {
        return docId.slice("restaurant_".length) || null;
      }
      const underscoreIdx = docId.indexOf("_");
      if (underscoreIdx > 0) {
        return docId.slice(0, underscoreIdx);
      }
    }
    return null;
  };

  const singleGlobalRestaurantId =
    tenantRecords.length === 1 ? tenantRecords[0].restaurantId : existingRestaurants.has("1") ? "1" : null;

  const processMenuCollection = async (
    collectionName: "menu_items" | "categories" | "menus" | "addons",
    counterKey: "menuItemsUpdated" | "categoriesUpdated" | "menusUpdated" | "addonsUpdated"
  ) => {
    const snap = await adminDb.collection(collectionName).get();
    for (const docSnap of snap.docs) {
      const data = docSnap.data() || {};
      const currentRid = typeof data.restaurantId === "string" && data.restaurantId.trim()
        ? data.restaurantId.trim()
        : "";
      const currentOwner = typeof data.ownerUid === "string" && data.ownerUid.trim()
        ? data.ownerUid.trim()
        : "";

      let resolvedRid = currentRid || inferRestaurantIdFromDocId(collectionName, docSnap.id) || "";
      if (!resolvedRid && currentOwner && defaultRestaurantByOwner.has(currentOwner)) {
        resolvedRid = defaultRestaurantByOwner.get(currentOwner)!;
      }
      if (!resolvedRid && singleGlobalRestaurantId && tenantRecords.length <= 1) {
        resolvedRid = singleGlobalRestaurantId;
      }

      const resolvedOwner = currentOwner || (resolvedRid ? ownerByRestaurantKey.get(resolvedRid) || "" : "");

      if (!resolvedRid || !resolvedOwner) {
        summary.unresolved.push({
          collection: collectionName,
          id: docSnap.id,
          reason: `Missing ${!resolvedRid ? "restaurantId" : ""}${!resolvedRid && !resolvedOwner ? " & " : ""}${!resolvedOwner ? "ownerUid" : ""}`,
        });
        continue;
      }

      const patch: Record<string, any> = {};
      if (data.restaurantId !== resolvedRid) patch.restaurantId = resolvedRid;
      if (data.ownerUid !== resolvedOwner) patch.ownerUid = resolvedOwner;

      if (Object.keys(patch).length > 0) {
        summary[counterKey] += 1;
        if (applyMode) {
          await docSnap.ref.set(patch, { merge: true });
        }
      }
    }
  };

  await processMenuCollection("menu_items", "menuItemsUpdated");
  await processMenuCollection("categories", "categoriesUpdated");
  await processMenuCollection("menus", "menusUpdated");
  await processMenuCollection("addons", "addonsUpdated");

  // 4. Upgrade any legacy plaintext staff_users credentials to scrypt passwordHash & remove plaintext secrets
  const staffSnap = await adminDb.collection("staff_users").get();
  for (const docSnap of staffSnap.docs) {
    const data = docSnap.data() || {};
    const hasHash = typeof data.passwordHash === "string" && data.passwordHash.startsWith("scrypt$");
    const legacySecret =
      (typeof data.password === "string" && data.password.trim()) ||
      (typeof data.pin === "string" && data.pin.trim()) ||
      "";
    const needsRestaurant = !data.restaurantId;

    if ((!hasHash && legacySecret) || "password" in data || "pin" in data || needsRestaurant) {
      const updatePayload: Record<string, any> = {};
      if (!hasHash && legacySecret) {
        updatePayload.passwordHash = hashStaffPassword(legacySecret);
      }
      if ("password" in data) updatePayload.password = FieldValue.delete();
      if ("pin" in data) updatePayload.pin = FieldValue.delete();
      if (needsRestaurant && typeof data.ownerUid === "string" && defaultRestaurantByOwner.has(data.ownerUid)) {
        updatePayload.restaurantId = defaultRestaurantByOwner.get(data.ownerUid);
      }
      summary.staffHashesUpgraded += 1;
      if (applyMode) {
        await docSnap.ref.set(updatePayload, { merge: true });
      }
    }
  }

  console.log("📊 Backfill Summary:", JSON.stringify(summary, null, 2));
  if (!applyMode) {
    console.log("ℹ️ Dry-run complete. No documents were modified. Pass '--apply' to persist changes.");
  } else {
    console.log("✅ Backfill applied cleanly.");
  }
}

run().catch((err) => {
  console.error("❌ Backfill script failed:", err);
  process.exit(1);
});
