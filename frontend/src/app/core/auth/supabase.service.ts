import { Injectable } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

/**
 * Cliente de Supabase Auth. Solo se carga cuando `environment.ts` tiene `supabaseUrl` y
 * `supabasePublishableKey`. Esas claves son públicas; los secretos (Client Secret de Google,
 * service role key) se quedan en el backend y nunca llegan a Angular.
 *
 * La librería se importa de forma dinámica para no engordar el bundle inicial.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  /** true si `environment.ts` declara URL y publishable key. */
  readonly isConfigured: boolean = isSupabaseConfigured();

  /** Campos de `environment.ts` que faltan. Sirve para avisar en /login. */
  readonly missingConfig: readonly string[] = missingSupabaseConfig();

  private clientPromise: Promise<SupabaseClient | null> | null = null;

  /** Inicia el flujo OAuth de Google. Devuelve true si Supabase aceptó la redirección. */
  async signInWithGoogle(redirectTo: string): Promise<boolean> {
    const client = await this.client();
    if (!client) {
      return false;
    }
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      return error === null;
    } catch {
      // Error de red o de configuración del proveedor: el llamador decide cómo avisar.
      return false;
    }
  }

  /** Access token de la sesión de Supabase, o null si no hay sesión o no está configurado. */
  async getAccessToken(): Promise<string | null> {
    const client = await this.client();
    if (!client) {
      return null;
    }
    try {
      const { data, error } = await client.auth.getSession();
      if (error) {
        return null;
      }
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  }

  /** Cierra la sesión de Supabase. Devuelve false si Supabase no pudo revocarla. */
  async signOut(): Promise<boolean> {
    const client = await this.client();
    if (!client) {
      return true;
    }
    try {
      const { error } = await client.auth.signOut();
      return error === null;
    } catch {
      return false;
    }
  }

  /** Crea el cliente una sola vez, solo si hay configuración y la librería se pudo cargar. */
  private client(): Promise<SupabaseClient | null> {
    if (!this.clientPromise) {
      this.clientPromise = createSupabaseClient();
    }
    return this.clientPromise;
  }
}

function isSupabaseConfigured(): boolean {
  return environment.supabaseUrl.trim() !== '' && environment.supabasePublishableKey.trim() !== '';
}

async function createSupabaseClient(): Promise<SupabaseClient | null> {
  const url = environment.supabaseUrl.trim();
  const key = environment.supabasePublishableKey.trim();
  if (!url || !key) {
    return null;
  }
  try {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    // Librería no disponible o URL mal formada: se comporta como no configurado.
    return null;
  }
}

function missingSupabaseConfig(): readonly string[] {
  const missing: string[] = [];
  if (!environment.supabaseUrl.trim()) {
    missing.push('supabaseUrl');
  }
  if (!environment.supabasePublishableKey.trim()) {
    missing.push('supabasePublishableKey');
  }
  return missing;
}
