import crypto from "node:crypto";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { defineSecret } from "firebase-functions/params";
import * as functionsV1 from "firebase-functions/v1";
import * as admin from "firebase-admin";

admin.initializeApp();

const RESEND_API_KEY = defineSecret("RESEND_API_KEY");
const EMAIL_FROM = defineSecret("EMAIL_FROM");
const PADDLE_WEBHOOK_SECRET = defineSecret("PADDLE_WEBHOOK_SECRET");

export const sendDocumentEmail = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_FROM], region: "europe-west1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentification requise.");
    }

    const { to, subject, html, text, attachmentUrl } = request.data ?? {};
    if (!to || !subject || (!html && !text)) {
      throw new HttpsError("invalid-argument", "missing_fields");
    }

    const apiKey = RESEND_API_KEY.value();
    const from = EMAIL_FROM.value() || "Maison du Web Numérique <no-reply@example.com>";
    if (!apiKey) {
      throw new HttpsError("failed-precondition", "missing_RESEND_API_KEY");
    }

    const payload: Record<string, unknown> = {
      from,
      to: [to],
      subject,
      html: attachmentUrl ? `${html ?? ""}<p><a href="${attachmentUrl}">Télécharger le document</a></p>` : html,
      text,
    };

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new HttpsError("internal", "email_provider_error", data);
    }

    return { ok: true, id: (data as any)?.id ?? null };
  }
);

function verifyPaddleSignature(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const parts = Object.fromEntries(signatureHeader.split(";").map((p) => p.split("=")));
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;
  const signedPayload = `${ts}:${rawBody}`;
  const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(h1), Buffer.from(expected));
  } catch {
    return false;
  }
}

export const paddleWebhook = onRequest(
  { secrets: [PADDLE_WEBHOOK_SECRET], region: "europe-west1", cors: false },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const secret = PADDLE_WEBHOOK_SECRET.value();
    const rawBody = req.rawBody?.toString("utf8") ?? JSON.stringify(req.body ?? {});
    const ok = verifyPaddleSignature(rawBody, req.header("paddle-signature") || req.header("Paddle-Signature"), secret);
    if (!ok) {
      res.status(401).json({ error: "invalid_signature" });
      return;
    }

    const event = req.body ?? {};
    const eventType = String(event.event_type ?? "");
    const data = event.data ?? {};
    const customData = data.custom_data ?? {};
    const companyId = String(customData.companyId ?? customData.company_id ?? "");
    const seats = Number(customData.seats ?? data.items?.[0]?.quantity ?? 1);
    const customerId = String(data.customer_id ?? "");
    const subscriptionId = String(data.subscription_id ?? data.id ?? "");
    const status = String(data.status ?? "");

    const db = admin.firestore();
    const now = admin.firestore.FieldValue.serverTimestamp();

    const activeStatuses = new Set(["active", "trialing", "past_due"]);
    const canceledStatuses = new Set(["canceled", "paused", "inactive"]);

    if (companyId) {
      const subRef = db.collection("subscriptions").doc(companyId);
      await subRef.set({
        companyId,
        provider: "paddle",
        eventType,
        status,
        seats: Number.isFinite(seats) ? seats : 1,
        paddleCustomerId: customerId || null,
        paddleSubscriptionId: subscriptionId || null,
        updatedAt: now,
        lastEventAt: now,
        active: activeStatuses.has(status),
      }, { merge: true });

      await db.collection("companies").doc(companyId).set({
        subscriptionStatus: status,
        seats: Number.isFinite(seats) ? seats : 1,
        paddleCustomerId: customerId || null,
        paddleSubscriptionId: subscriptionId || null,
        billingUpdatedAt: now,
      }, { merge: true });

      // Activer/désactiver les droits d'accès: marquer memberships selon abonnement
      if (canceledStatuses.has(status)) {
        const memSnap = await db.collection("memberships").where("companyId", "==", companyId).get();
        const batch = db.batch();
        memSnap.docs.forEach((d) => batch.set(d.ref, { billingActive: false, updatedAt: now }, { merge: true }));
        await batch.commit();
      } else if (activeStatuses.has(status)) {
        const memSnap = await db.collection("memberships").where("companyId", "==", companyId).get();
        const batch = db.batch();
        memSnap.docs.forEach((d) => batch.set(d.ref, { billingActive: true, updatedAt: now }, { merge: true }));
        await batch.commit();
      }
    }

    // Toujours journaliser l'événement pour audit/debug
    await db.collection("billing_events").add({
      provider: "paddle",
      eventType,
      companyId: companyId || null,
      status,
      seats: Number.isFinite(seats) ? seats : null,
      payload: event,
      receivedAt: now,
    });

    res.status(200).json({ ok: true });
  }
);

export type ManagedRole = "admin" | "commercial";

function normalizeRole(role: unknown): ManagedRole {
  const normalized = String(role ?? "").trim().toLowerCase();
  if (normalized === "admin" || normalized === "owner") {
    return "admin";
  }
  if (normalized === "commercial") {
    return "commercial";
  }
  throw new HttpsError("invalid-argument", "invalid_role");
}

function normalizeMembershipRole(role: unknown): string {
  return String(role ?? "").trim().toLowerCase();
}

export const setUserClaims = onCall(
  { region: "europe-west1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentification requise.");
    }

    const callerUid = request.auth.uid;
    const callerToken = (request.auth.token ?? {}) as Record<string, unknown>;
    const input = (request.data ?? {}) as Record<string, unknown>;

    const targetUid = String(input.uid ?? "").trim();
    const targetCompanyId = String(input.companyId ?? "").trim();
    const targetRole = normalizeRole(input.role);
    const targetSuperAdmin = input.superAdmin === true;

    if (!targetUid) {
      throw new HttpsError("invalid-argument", "uid_required");
    }
    if (!targetCompanyId) {
      throw new HttpsError("invalid-argument", "companyId_required");
    }

    const db = admin.firestore();

    const callerAuth = await admin.auth().getUser(callerUid);
    const callerClaims = (callerAuth.customClaims ?? {}) as Record<string, unknown>;

    const callerMembershipSnap = await db
      .collection("memberships")
      .doc(`${targetCompanyId}_${callerUid}`)
      .get();

    const callerMembership = callerMembershipSnap.exists
      ? (callerMembershipSnap.data() as Record<string, unknown>)
      : null;

    const callerMembershipRole = normalizeMembershipRole(callerMembership?.role);
    const callerIsCompanyAdmin =
      callerMembership?.isActive === true &&
      (callerMembershipRole === "admin" || callerMembershipRole === "owner");

    const callerIsSuperAdmin =
      callerClaims.superAdmin === true || callerToken.superAdmin === true;

    if (!callerIsSuperAdmin && !callerIsCompanyAdmin) {
      throw new HttpsError("permission-denied", "admin_required");
    }

    if (targetSuperAdmin && !callerIsSuperAdmin) {
      throw new HttpsError("permission-denied", "super_admin_required");
    }

    if (!callerIsSuperAdmin) {
      if (
        callerClaims.companyId &&
        String(callerClaims.companyId).trim() !== targetCompanyId
      ) {
        throw new HttpsError("permission-denied", "company_scope_violation");
      }
      if (!["admin", "commercial"].includes(targetRole)) {
        throw new HttpsError("permission-denied", "role_not_allowed");
      }
    }

    const targetMembershipRef = db
      .collection("memberships")
      .doc(`${targetCompanyId}_${targetUid}`);
    const targetMembershipSnap = await targetMembershipRef.get();

    if (!targetMembershipSnap.exists) {
      throw new HttpsError("failed-precondition", "target_membership_not_found");
    }

    const targetMembership = (targetMembershipSnap.data() ?? {}) as Record<
      string,
      unknown
    >;

    const existingTargetCompanyId = String(targetMembership.companyId ?? "").trim();
    if (existingTargetCompanyId && existingTargetCompanyId !== targetCompanyId) {
      throw new HttpsError("permission-denied", "target_company_mismatch");
    }

    const claims = {
      companyId: targetCompanyId,
      role: targetRole,
      superAdmin: targetSuperAdmin,
    };

    await admin.auth().setCustomUserClaims(targetUid, claims);

    await targetMembershipRef.set(
      {
        role: targetRole,
        companyId: targetCompanyId,
        userId: targetUid,
        isActive: targetMembership.isActive !== false,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        claimsSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await db.collection("audit_logs").add({
      type: "claims_updated",
      targetUid,
      companyId: targetCompanyId,
      role: targetRole,
      superAdmin: targetSuperAdmin,
      by: callerUid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      ok: true,
      uid: targetUid,
      claims,
    };
  }
);

interface SignupIntent {
  companyName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  seatsRequested?: number;
  seatsPurchased?: number;
  orderId?: string;
  paymentId?: string;
  subscriptionId?: string;
  source?: string;
}

function normalizeEmail(email: unknown): string {
  return String(email ?? "").trim().toLowerCase();
}

function safeSeats(value: unknown, fallback = 1): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(500, Math.floor(n)));
}

async function readSignupIntent(db: admin.firestore.Firestore, uid: string, email: string): Promise<SignupIntent | null> {
  const emailKey = normalizeEmail(email);
  const refs = [
    db.collection("signup_intents").doc(uid),
    ...(emailKey ? [db.collection("signup_intents").doc(emailKey)] : []),
  ];
  for (const ref of refs) {
    try {
      const snap = await ref.get();
      if (snap.exists) return (snap.data() ?? {}) as SignupIntent;
    } catch (e) {
      console.warn("[onUserCreate] signup_intent_read_failed", { uid, ref: ref.path, err: String(e) });
    }
  }
  return null;
}

async function readVerifiedSeats(db: admin.firestore.Firestore, email: string, intent: SignupIntent | null): Promise<{ seats: number; source: string; paymentRef?: string } | null> {
  // Source serveur fiable uniquement: abonnement/paiement vérifié. Jamais faire confiance au navigateur.
  const emailKey = normalizeEmail(email);
  const candidates: Array<{ seats: number; source: string; paymentRef?: string }> = [];

  // 1) Subscription déjà liée par email (écrit par webhook Paddle vérifié)
  if (emailKey) {
    try {
      const subsByEmail = await db.collection("subscriptions").where("billingEmail", "==", emailKey).limit(5).get();
      subsByEmail.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const status = String(data.status ?? "").toLowerCase();
        const active = data.active === true || ["active", "trialing", "past_due"].includes(status);
        if (active) candidates.push({ seats: safeSeats(data.seats, 1), source: "subscriptions.email", paymentRef: String(data.paddleSubscriptionId ?? d.id) });
      });
    } catch (e) {
      console.warn("[onUserCreate] subscriptions_lookup_failed", { emailKey, err: String(e) });
    }
  }

  // 2) Paiement/commande vérifié explicitement enregistré côté serveur
  const orderId = String(intent?.orderId ?? "").trim();
  const paymentId = String(intent?.paymentId ?? "").trim();
  const lookupIds = [orderId, paymentId].filter(Boolean);
  for (const id of lookupIds) {
    for (const col of ["verified_payments", "billing_events"]) {
      try {
        const snap = await db.collection(col).doc(id).get();
        if (!snap.exists) continue;
        const data = snap.data() as Record<string, unknown>;
        const verified = data.verified === true || String(data.status ?? "").toLowerCase() === "verified" || String(data.eventType ?? data.event_type ?? "").includes("completed");
        if (verified) candidates.push({ seats: safeSeats(data.seats ?? intent?.seatsPurchased, 1), source: `${col}.doc`, paymentRef: id });
      } catch (e) {
        console.warn("[onUserCreate] payment_lookup_failed", { col, id, err: String(e) });
      }
    }
  }

  if (candidates.length === 0) return null;
  // Prendre le maximum vérifié (conservateur côté accès payant déjà confirmé) en plafonnant
  return candidates.reduce((a, b) => (b.seats > a.seats ? b : a));
}

export const onUserCreate = functionsV1.region("europe-west1").auth.user().onCreate(async (user) => {
  const uid = String(user.uid ?? "").trim();
  const email = normalizeEmail(user.email);
  if (!uid) return;

  const db = admin.firestore();
  const now = admin.firestore.FieldValue.serverTimestamp();
  const companyId = `company_${uid}`; // déterministe => idempotent
  const membershipId = `${companyId}_${uid}`;

  try {
    // Idempotence: si membership existe déjà, ne pas recréer une 2e org / ne pas écraser.
    const existingMembership = await db.collection("memberships").doc(membershipId).get();
    if (existingMembership.exists) {
      console.log("[onUserCreate] membership_already_exists", { uid, companyId });
      return;
    }

    // Ne pas toucher aux comptes MWN existants/protégés. onCreate ne devrait pas viser un compte existant,
    // mais garde-fou absolu.
    const isMwnProtected = uid === "IACUleTDSHSNrITmn6PVCHDSJBD2" || email === "maisonduweb83@gmail.com";
    if (isMwnProtected) {
      console.warn("[onUserCreate] protected_mwn_account_skip", { uid, email });
      return;
    }

    const intent = await readSignupIntent(db, uid, email);
    const verified = await readVerifiedSeats(db, email, intent);

    // Sièges: source serveur fiable uniquement. Sinon défaut sûr (1).
    const seatsAuthorized = verified?.seats ?? 1;
    const requestedSeats = safeSeats(intent?.seatsPurchased ?? intent?.seatsRequested, 1);
    const seatsSource = verified ? verified.source : "default_safe";

    const displayName = String(user.displayName ?? "").trim();
    const firstName = String(intent?.firstName ?? displayName.split(" ")[0] ?? "").trim();
    const lastName = String(intent?.lastName ?? displayName.split(" ").slice(1).join(" ") ?? "").trim();
    const companyName = String(intent?.companyName ?? (email ? `Organisation ${email.split("@")[0]}` : "Nouvelle organisation")).trim().slice(0, 120);

    await db.runTransaction(async (tx) => {
      const companyRef = db.collection("companies").doc(companyId);
      const membershipRef = db.collection("memberships").doc(membershipId);
      const profileRef = db.collection("profiles").doc(uid);
      const intentUidRef = db.collection("signup_intents").doc(uid);
      const intentEmailRef = email ? db.collection("signup_intents").doc(email) : null;

      const [companySnap, membershipSnap] = await Promise.all([tx.get(companyRef), tx.get(membershipRef)]);
      if (membershipSnap.exists) return; // retry/idempotence

      if (!companySnap.exists) {
        tx.set(companyRef, {
          companyId,
          name: companyName,
          ownerUid: uid,
          ownerEmail: email || null,
          email: email || null,
          seats: seatsAuthorized,
          seatsAuthorized,
          seatsUsed: 1,
          accountStatus: verified ? "active" : "trial",
          subscriptionStatus: verified ? "active" : "trial",
          plan: verified ? "paid" : "trial",
          createdAt: now,
          updatedAt: now,
          createdBy: uid,
          signupSource: intent?.source ?? "firebase_auth_onCreate",
          seatsSource,
          verifiedPaymentRef: verified?.paymentRef ?? null,
          requestedSeats: verified ? requestedSeats : Math.min(requestedSeats, 1),
        }, { merge: true });
      }

      tx.set(membershipRef, {
        companyId,
        userId: uid,
        uid,
        UID: uid,
        email: email || null,
        role: "admin",
        isActive: true,
        createdAt: now,
        updatedAt: now,
        joinedAt: now,
        source: "auth_onCreate",
      }, { merge: true });

      tx.set(profileRef, {
        email: email || null,
        prenom: firstName || null,
        nom: lastName || null,
        companyId,
        role: "admin",
        isActive: true,
        updatedAt: now,
        createdAt: now,
      }, { merge: true });

      // Marquer l'intent comme consommé (si présent) sans le supprimer
      const intentPatch = { consumedAt: now, consumedBy: uid, companyId, status: "consumed" };
      tx.set(intentUidRef, intentPatch, { merge: true });
      if (intentEmailRef) tx.set(intentEmailRef, intentPatch, { merge: true });
    });

    // Attribution Custom Claims - jamais superAdmin pour utilisateur ordinaire
    const existingClaims = (await admin.auth().getUser(uid)).customClaims ?? {};
    const nextClaims = {
      ...existingClaims,
      companyId,
      role: "admin",
      superAdmin: false,
    };
    await admin.auth().setCustomUserClaims(uid, nextClaims);

    await db.collection("audit_logs").add({
      type: "org_provisioned_on_create",
      uid,
      email: email || null,
      companyId,
      role: "admin",
      superAdmin: false,
      seatsAuthorized,
      seatsSource,
      verifiedPaymentRef: verified?.paymentRef ?? null,
      createdAt: now,
    });

    console.log("[onUserCreate] provisioned", { uid, companyId, seatsAuthorized, seatsSource });
  } catch (err) {
    console.error("[onUserCreate] failed", { uid, email, err: String(err) });
    throw err; // retry Firebase Functions
  }
});

export const onSignupIntentWritten = onDocumentWritten(
  { document: "signup_intents/{intentId}", region: "europe-west1" },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists) return;
    const intent = (after.data() ?? {}) as Record<string, unknown>;
    const intentId = String(event.params.intentId ?? "").trim();
    const uid = String(intent.uid ?? intentId).trim();
    if (!uid) return;

    // Éviter boucle: si déjà traité par ce trigger
    if (intent.processedByIntentTrigger === true) return;

    const db = admin.firestore();
    const companyId = `company_${uid}`;
    const companyRef = db.collection("companies").doc(companyId);
    const profileRef = db.collection("profiles").doc(uid);
    const membershipRef = db.collection("memberships").doc(`${companyId}_${uid}`);

    try {
      const [companySnap, membershipSnap] = await Promise.all([companyRef.get(), membershipRef.get()]);
      // Ne rien faire si pas de provisioning de base (ou si pas le propriétaire)
      if (!membershipSnap.exists) return;
      const membership = membershipSnap.data() as Record<string, unknown>;
      if (String(membership.userId ?? "") !== uid) return;

      const companyName = String(intent.companyName ?? "").trim().slice(0, 120);
      const firstName = String(intent.firstName ?? "").trim().slice(0, 80);
      const lastName = String(intent.lastName ?? "").trim().slice(0, 80);
      const requestedSeats = safeSeats(intent.seatsRequested ?? intent.seatsPurchased, 1);

      const companyPatch: Record<string, unknown> = {
        signupIntentSeenAt: admin.firestore.FieldValue.serverTimestamp(),
        requestedSeats,
      };
      // Ne jamais accorder de sièges non vérifiés. On enregistre seulement la demande.
      if (companyName) companyPatch.name = companyName;
      if (!companySnap.exists) return;

      const profilePatch: Record<string, unknown> = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
      if (firstName) profilePatch.prenom = firstName;
      if (lastName) profilePatch.nom = lastName;

      await Promise.all([
        companyRef.set(companyPatch, { merge: true }),
        profileRef.set(profilePatch, { merge: true }),
        after.ref.set({ processedByIntentTrigger: true, processedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true }),
      ]);

      console.log("[onSignupIntentWritten] applied_non_sensitive_intent", { uid, companyId });
    } catch (err) {
      console.error("[onSignupIntentWritten] failed", { uid, intentId, err: String(err) });
      throw err;
    }
  }
);
