const hostname =
  typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';

const isIpAddress =
  /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':');

// Subdomain classification:
// - `dukaandar.localhost` / `dukaandar.<domain>`: Dukaandar site
// - `localhost` / `www.localhost` / `<apex>` / `www.<apex>` / IP: Main site
// - Any other subdomain (e.g. `dukandaar.localhost`, `foo.amjstar.com`): Invalid / Site not available
const parts = hostname.split('.').filter(Boolean);
const isLocalhostSubdomain = hostname.endsWith('.localhost') && parts.length >= 2;
const firstLabel = parts[0] || '';

const IS_DUKAANDAR =
  typeof window !== 'undefined' &&
  (firstLabel === 'dukaandar' && (isLocalhostSubdomain || parts.length >= 3 || hostname === 'dukaandar'));

const isValidMainHost =
  !hostname ||
  isIpAddress ||
  hostname === 'localhost' ||
  hostname === 'www.localhost' ||
  (parts.length === 2 && !hostname.endsWith('.localhost')) ||
  (parts.length === 3 && firstLabel === 'www');

const IS_INVALID_SUBDOMAIN =
  typeof window !== 'undefined' && !IS_DUKAANDAR && !isValidMainHost;

const mainSiteOrigin =
  typeof window !== 'undefined'
    ? isLocalhostSubdomain || hostname === 'localhost' || hostname === 'www.localhost'
      ? `${window.location.protocol}//localhost${window.location.port ? `:${window.location.port}` : ''}`
      : `${window.location.protocol}//${parts.length >= 2 ? parts.slice(-2).join('.') : 'amjstar.com'}${window.location.port ? `:${window.location.port}` : ''}`
    : 'https://amjstar.com';

const dukaandarOrigin =
  typeof window !== 'undefined'
    ? isLocalhostSubdomain || hostname === 'localhost' || hostname === 'www.localhost'
      ? `${window.location.protocol}//dukaandar.localhost${window.location.port ? `:${window.location.port}` : ''}`
      : import.meta.env.VITE_DUKAANDAR_URL || `https://dukaandar.${parts.length >= 2 ? parts.slice(-2).join('.') : 'amjstar.com'}`
    : 'https://dukaandar.amjstar.com';

const env = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  APP_ENV: import.meta.env.VITE_APP_ENV || 'development',
  IS_DEV: import.meta.env.DEV,

  /** True when running on the Dukaandar subdomain (e.g. dukaandar.localhost, dukaandar.amjstar.com). */
  IS_DUKAANDAR,

  /** True when running on an unrecognized/misspelled subdomain (e.g. dukandaar.localhost). */
  IS_INVALID_SUBDOMAIN,

  /** Base URLs for Main Site and Dukaandar links on error/fallback screens. */
  MAIN_SITE_URL: mainSiteOrigin,

  /**
   * Reseller moved to its own site (Dukaandar). Enabled automatically on the Dukaandar
   * subdomain at runtime, or when VITE_ENABLE_RESELLER=true is set explicitly.
   */
  ENABLE_RESELLER: import.meta.env.VITE_ENABLE_RESELLER === 'true' || IS_DUKAANDAR,

  /** Where "Join as a Reseller" sends people. */
  DUKAANDAR_URL: dukaandarOrigin,
};

export default env;
