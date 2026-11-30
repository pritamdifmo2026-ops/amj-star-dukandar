const env = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  APP_ENV: import.meta.env.VITE_APP_ENV || 'development',
  IS_DEV: import.meta.env.DEV,

  /**
   * Reseller moved to its own site (Dukaandar). The module stays in the codebase because the
   * new site reuses it, but it is off on the main site unless explicitly switched on.
   */
  ENABLE_RESELLER: import.meta.env.VITE_ENABLE_RESELLER === 'true',

  /** Where "Join as a Reseller" sends people. The subdomain is not live yet. */
  DUKAANDAR_URL: import.meta.env.VITE_DUKAANDAR_URL || 'https://dukaandar.amjstar.com',
};

export default env;
