// Compatibility shim during PocketBase migration.
// New code should import from './pb'.
import { pb, isPocketBaseConfigured, testBackendConnection, getCurrentCompanyId, getCurrentUserId } from './pb';

export { pb, testBackendConnection, getCurrentCompanyId, getCurrentUserId };
export const isFirebaseConfigured = isPocketBaseConfigured;
export const firebaseApp = null as any;
export const firebaseAuth = null as any;
export const firebaseDb = null as any;
export const firebaseStorage = null as any;
export const firebaseFunctions = null as any;

export interface BackendHealth {
  ok: boolean;
  message: string;
  latencyMs?: number;
  mode: 'cloud' | 'local';
}
