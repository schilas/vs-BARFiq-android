// We connect to Supabase Auth, Database, and Storage when configured, while staying 100% usable offline locally.
// Source: https://supabase.com/docs/reference/javascript/initializing
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUNTIME_CONFIG_STORAGE_KEY = 'barfiq_supabase_runtime_config_v1';

export interface SupabaseRuntimeConfig {
  url: string;
  publishableKey: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

// We only permit real HTTPS Supabase project hostnames so tampered local storage can never redirect sign-ins or health data elsewhere.
export function isAllowedSupabaseUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' && /^[a-z0-9]{20}\.supabase\.co$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

// We read credentials from Vite environment settings first, or from optional runtime settings saved in the app.
export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envKey =
    (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
    (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    '';

  if (envUrl && envKey && !envUrl.includes('your-project-ref') && isAllowedSupabaseUrl(envUrl)) {
    return { url: envUrl, publishableKey: envKey };
  }

  try {
    const raw = globalThis.localStorage?.getItem(RUNTIME_CONFIG_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
    if (
      typeof parsed.url === 'string' &&
      isAllowedSupabaseUrl(parsed.url) &&
      typeof parsed.publishableKey === 'string' &&
      parsed.publishableKey.trim().length >= 16
    ) {
      return { url: parsed.url.trim(), publishableKey: parsed.publishableKey.trim() };
    }
  } catch {
    return null;
  }

  return null;
}

export function saveSupabaseRuntimeConfig(config: SupabaseRuntimeConfig | null): void {
  cachedClient = null;
  cachedConfigKey = '';
  if (config && !isAllowedSupabaseUrl(config.url)) {
    throw new Error('INVALID_SUPABASE_URL: Only https://<project-ref>.supabase.co URLs are permitted.');
  }
  try {
    if (!config) {
      globalThis.localStorage?.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
    } else {
      globalThis.localStorage?.setItem(
        RUNTIME_CONFIG_STORAGE_KEY,
        JSON.stringify({ url: config.url.trim(), publishableKey: config.publishableKey.trim() }),
      );
    }
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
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
