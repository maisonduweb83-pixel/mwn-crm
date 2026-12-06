import fs from 'node:fs';
import { applicationDefault, cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const UID = process.argv[2] || process.env.BOOTSTRAP_ADMIN_UID || 'IACUleTDSHSNrITmn6PVCHDSJBD2';
const COMPANY_ID = 'mwn-admin';
const MEMBERSHIP_ID = `${COMPANY_ID}_${UID}`;

function initAdmin() {
  if (getApps().length) return getApp();

  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (serviceAccountPath && fs.existsSync(serviceAccountPath)) {
    const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
    return initializeApp({ credential: cert(serviceAccount) });
  }

  return initializeApp({
    credential: applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID || 'saas-mwn',
  });
}

async function main() {
  initAdmin();
  const db = getFirestore();
  const batch = db.batch();

  const companyRef = db.collection('companies').doc(COMPANY_ID);
  batch.set(companyRef, {
    companyId: COMPANY_ID,
    name: 'MWN Admin',
    createdAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  const membershipRef = db.collection('memberships').doc(MEMBERSHIP_ID);
  batch.set(membershipRef, {
    companyId: COMPANY_ID,
    userId: UID,
    uid: UID,
    UID: UID,
    role: 'admin',
    isActive: true,
    createdAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  await batch.commit();
  console.log('Bootstrap réussi.');
  console.log(`Company: companies/${COMPANY_ID}`);
  console.log(`Membership: memberships/${MEMBERSHIP_ID}`);
}

main().catch((err) => {
  console.error('Erreur bootstrap Firebase Admin:', err);
  process.exit(1);
});
