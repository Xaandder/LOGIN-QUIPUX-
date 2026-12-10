/** Configuración del build de producción (`ng build`), usada en el despliegue de Netlify. */
export const environment = {
  /**
   * URL absoluta del backend. Si está vacía, se usa el mismo host desde el que se abrió la
   * aplicación con el puerto `apiPort`. Así el Wi-Fi funciona sin cambiar código.
   */
  apiUrl: '',
  /** 0 = mismo origen: el backend responde en /api y /socket.io del dominio del frontend. */
  apiPort: 0,

  /**
   * URL del proyecto de Supabase, por ejemplo `https://abcdefgh.supabase.co`.
   * Déjala vacía para desactivar el inicio de sesión con Supabase en el cliente.
   */
  supabaseUrl: 'https://apaxsfuvkvfjdenuasrb.supabase.co',

  /**
   * Publishable key (o anon key) del proyecto de Supabase. Es una clave PÚBLICA: puede viajar
   * al navegador. NUNCA pongas aquí el Client Secret de Google, la service role key ni
   * ningún otro secreto: esos viven solo en el backend.
   */
  supabasePublishableKey: 'sb_publishable_dnX7jgvMPpji-2ejHIJ9uw_4dqwcAHe',
};
