import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_WEDDING_CONFIG, WeddingEventConfig } from '../types/wedding';

const COLLECTION = 'wedding_events';

export interface CloudWeddingEventRecord {
  eventId: string;
  ownerUid: string;
  config: WeddingEventConfig;
}

export function sanitizeEventId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (cleaned.length >= 2) return cleaned;
  return 'walimatul-urus';
}

export function isValidEventIdFormat(id: string): boolean {
  return id.length >= 2 && id.length <= 64 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function sanitizeConfigForCloud(config: WeddingEventConfig): WeddingEventConfig {
  const coupleName =
    config.coupleName.trim().slice(0, 60) || DEFAULT_WEDDING_CONFIG.coupleName;
  const weddingDate =
    config.weddingDate.trim().slice(0, 32) || DEFAULT_WEDDING_CONFIG.weddingDate;
  const disposableLimit = Math.min(
    50,
    Math.max(1, Math.round(Number(config.disposableLimit) || 5))
  );

  const rawFolder = (config.driveFolderUrl || '').trim().slice(0, 500);
  const driveFolderUrl =
    rawFolder === '' ||
    rawFolder.startsWith('https://') ||
    /^[a-zA-Z0-9_-]{15,128}$/.test(rawFolder)
      ? rawFolder
      : '';

  const rawWebhook = (config.driveWebhookUrl || '').trim().slice(0, 500);
  const driveWebhookUrl =
    rawWebhook === '' || rawWebhook.startsWith('https://') ? rawWebhook : '';

  return {
    coupleName,
    weddingDate,
    disposableEnabled: Boolean(config.disposableEnabled),
    disposableLimit,
    driveFolderUrl,
    driveWebhookUrl,
  };
}

export async function loadWeddingEventById(
  eventId: string
): Promise<CloudWeddingEventRecord | null> {
  const safeId = eventId.trim();
  if (!isValidEventIdFormat(safeId)) return null;

  const path = `${COLLECTION}/${safeId}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION, safeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      eventId: String(data.eventId || safeId),
      ownerUid: String(data.ownerUid || ''),
      config: {
        coupleName: String(data.coupleName || DEFAULT_WEDDING_CONFIG.coupleName),
        weddingDate: String(data.weddingDate || DEFAULT_WEDDING_CONFIG.weddingDate),
        disposableEnabled: Boolean(data.disposableEnabled),
        disposableLimit: Number(data.disposableLimit) || 5,
        driveFolderUrl: String(data.driveFolderUrl || ''),
        driveWebhookUrl: String(data.driveWebhookUrl || ''),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadOwnerWeddingEvents(
  uid: string
): Promise<CloudWeddingEventRecord[]> {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, COLLECTION),
      where('ownerUid', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        eventId: String(data.eventId || docSnap.id),
        ownerUid: String(data.ownerUid || uid),
        config: {
          coupleName: String(data.coupleName || DEFAULT_WEDDING_CONFIG.coupleName),
          weddingDate: String(data.weddingDate || DEFAULT_WEDDING_CONFIG.weddingDate),
          disposableEnabled: Boolean(data.disposableEnabled),
          disposableLimit: Number(data.disposableLimit) || 5,
          driveFolderUrl: String(data.driveFolderUrl || ''),
          driveWebhookUrl: String(data.driveWebhookUrl || ''),
        },
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION);
  }
}

export type SaveCloudResult =
  | { ok: true; eventId: string; config: WeddingEventConfig }
  | { ok: false; reason: 'invalid_url' | 'taken_by_other' };

export async function saveWeddingEventToCloud(
  rawEventId: string,
  uid: string,
  rawConfig: WeddingEventConfig
): Promise<SaveCloudResult> {
  const rawFolder = (rawConfig.driveFolderUrl || '').trim();
  if (
    rawFolder !== '' &&
    !rawFolder.startsWith('https://') &&
    !/^[a-zA-Z0-9_-]{15,128}$/.test(rawFolder)
  ) {
    return { ok: false, reason: 'invalid_url' };
  }

  const rawWebhook = (rawConfig.driveWebhookUrl || '').trim();
  if (rawWebhook !== '' && !rawWebhook.startsWith('https://')) {
    return { ok: false, reason: 'invalid_url' };
  }

  const eventId = sanitizeEventId(rawEventId || rawConfig.coupleName);
  const sanitized = sanitizeConfigForCloud(rawConfig);
  const path = `${COLLECTION}/${eventId}`;
  const docRef = doc(db, COLLECTION, eventId);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    if (existingData.ownerUid !== uid) {
      return { ok: false, reason: 'taken_by_other' };
    }
    try {
      await updateDoc(docRef, {
        coupleName: sanitized.coupleName,
        weddingDate: sanitized.weddingDate,
        disposableEnabled: sanitized.disposableEnabled,
        disposableLimit: sanitized.disposableLimit,
        driveFolderUrl: sanitized.driveFolderUrl,
        driveWebhookUrl: sanitized.driveWebhookUrl,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, eventId, config: sanitized };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(docRef, {
        eventId,
        ownerUid: uid,
        coupleName: sanitized.coupleName,
        weddingDate: sanitized.weddingDate,
        disposableEnabled: sanitized.disposableEnabled,
        disposableLimit: sanitized.disposableLimit,
        driveFolderUrl: sanitized.driveFolderUrl,
        driveWebhookUrl: sanitized.driveWebhookUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true, eventId, config: sanitized };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}
