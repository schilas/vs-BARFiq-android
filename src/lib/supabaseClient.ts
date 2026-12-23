// We connect to Supabase Auth, Database, and Storage when configured, while staying 100% usable offline locally.
// Source: https://supabase.com/docs/reference/javascript/initializing
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const LEGACY_RUNTIME_CONFIG_STORAGE_KEY = 'barfiq_supabase_runtime_config_v1';

export interface SupabaseRuntimeConfig {
  url: string;
  publishableKey: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

// We only permit real HTTPS Supabase project hostnames so malformed build addresses can never redirect sign-ins or health data elsewhere.
export function isAllowedSupabaseUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' && /^[a-z0-9]{20}\.supabase\.co$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

// We read cloud connection details strictly from build-time environment settings and clear any leftover browser override key.
export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  try {
    if (globalThis.localStorage?.getItem(LEGACY_RUNTIME_CONFIG_STORAGE_KEY) !== null) {
      globalThis.localStorage.removeItem(LEGACY_RUNTIME_CONFIG_STORAGE_KEY);
    }
  } catch {
    // Storage may be unavailable in restricted contexts.
  }

  const envUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envKey =
    (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
    (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    '';

  if (envUrl && envKey && !envUrl.includes('your-project-ref') && isAllowedSupabaseUrl(envUrl)) {
    return { url: envUrl, publishableKey: envKey };
  }

  return null;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

// We return a shared Supabase client when cloud credentials exist, or null when running in local offline-first mode.
export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) {
    return null;
  }

  const nextKey = `${config.url}|${config.publishableKey}`;
  if (cachedClient && cachedConfigKey === nextKey) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedConfigKey = nextKey;
  return cachedClient;
}

// We upload already-compressed WebP/JPEG photos to the private user folder inside Supabase Storage.
export async function uploadCompressedMediaToStorage(
  userId: string,
  folder: 'dogs' | 'labels' | 'health',
  entityId: string,
  blob: Blob,
  mimeType: 'image/webp' | 'image/jpeg',
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${userId}/${folder}/${entityId}.${ext}`;
  const { error } = await client.storage.from('barfiq-media').upload(storagePath, blob, {
    contentType: mimeType,
    upsert: true,
  });
  if (error) {
    return null;
  }
  return storagePath;
}
