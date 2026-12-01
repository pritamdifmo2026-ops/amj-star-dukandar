const IS_DUKAANDAR =
  typeof window !== 'undefined' && /^dukaandar([-.\d]|$)/i.test(window.location.hostname);

const env = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  APP_ENV: import.meta.env.VITE_APP_ENV || 'development',
  IS_DEV: import.meta.env.DEV,

  /** True when running on the Dukaandar subdomain (e.g. dukaandar.localhost, dukaandar.amjstar.com). */
  IS_DUKAANDAR,

  /**
   * Reseller moved to its own site (Dukaandar). Enabled automatically on the Dukaandar
   * subdomain at runtime, or when VITE_ENABLE_RESELLER=true is set explicitly.
   */
  ENABLE_RESELLER: import.meta.env.VITE_ENABLE_RESELLER === 'true' || IS_DUKAANDAR,

  /** Where "Join as a Reseller" sends people. */
  DUKAANDAR_URL: import.meta.env.VITE_DUKAANDAR_URL || 'https://dukaandar.amjstar.com',
};

export default env;
