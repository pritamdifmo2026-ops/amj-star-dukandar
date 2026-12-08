import env from '@/config/env';

export function isValidEmail(email: string): boolean {
  const clean = String(email || '').trim();
  return !clean.includes('..') && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean);
}

export function isValidPhone(phone: string): boolean {
  const clean = String(phone || '').trim();
  return /^[6-9]\d{9}$/.test(clean) && !/^(\d)\1{9}$/.test(clean) && !/^[6-9]0{9}$/.test(clean);
}

export function validateMobilePhone(raw: string): { valid: boolean; normalized: string; error?: string } {
  const stripped = String(raw || '').trim().replace(/[\s()-]/g, '');
  if (!stripped) {
    return { valid: false, normalized: '', error: 'Please enter your 10-digit mobile number' };
  }
  const withCountry = stripped.match(/^(?:\+?91)(\d{10})$/);
  const normalized = withCountry?.[1] ?? stripped;

  if (!/^\d{10}$/.test(normalized)) {
    return { valid: false, normalized: '', error: 'Mobile number must be exactly 10 digits' };
  }
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9',
    };
  }
  if (/^(\d)\1{9}$/.test(normalized) || /^[6-9]0{9}$/.test(normalized)) {
    return { valid: false, normalized: '', error: 'Please enter a valid active mobile number' };
  }
  return { valid: true, normalized };
}

export function validateEmailAddress(raw: string): { valid: boolean; normalized: string; error?: string } {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) {
    return { valid: false, normalized: '', error: 'Please enter your email address' };
  }
  if (!isValidEmail(clean)) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address (e.g. you@example.com)' };
  }
  return { valid: true, normalized: clean };
}

export function validatePhoneOrEmail(
  raw: string
): { valid: boolean; kind: 'phone' | 'email' | null; normalized: string; error?: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      kind: null,
      normalized: '',
      error: 'Please enter your 10-digit mobile number or email address',
    };
  }
  if (trimmed.includes('@') || /[a-zA-Z]/.test(trimmed)) {
    const res = validateEmailAddress(trimmed);
    return { valid: res.valid, kind: 'email', normalized: res.normalized, ...(res.error ? { error: res.error } : {}) };
  }
  const res = validateMobilePhone(trimmed);
  return { valid: res.valid, kind: 'phone', normalized: res.normalized, ...(res.error ? { error: res.error } : {}) };
}

export function isValidGSTIN(gstin: string): boolean {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin);
}

export function isValidPAN(pan: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan);
}

export function isValidPincode(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin);
}

export function isRequired(value: string): boolean {
  return value.trim().length > 0;
}

export function minLength(value: string, min: number): boolean {
  return value.trim().length >= min;
}

export type KycDocStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface KycDocValue {
  number?: string;
  documentUrl?: string;
  mimeType?: string;
  uploadedAt?: string;
  status?: KycDocStatus;
  verifiedAt?: string;
  rejectionReason?: string;
}

export const KYC_ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
export const KYC_ALLOWED_EXT_RE = /\.(jpg|jpeg|png|pdf)$/i;

export function validateKycFieldValue(
  type: 'pan' | 'gst',
  value: KycDocValue | undefined,
  required = false
): string | undefined {
  const label = type === 'pan' ? 'PAN' : 'GSTIN';
  const num = (value?.number || '').trim().toUpperCase();
  const docUrl = (value?.documentUrl || '').trim();

  if (!num && !docUrl) {
    return required ? `${label} number and document upload are required` : undefined;
  }
  if (!num && docUrl) {
    return `${label} number is required when uploading a ${label} document`;
  }
  if (type === 'pan' && !isValidPAN(num)) {
    return 'Valid 10-character PAN is required (e.g. ABCDE1234F)';
  }
  if (type === 'gst' && !isValidGSTIN(num)) {
    return 'Invalid GSTIN format (15 characters, e.g. 22AAAAA0000A1Z5)';
  }
  if (!docUrl) {
    return `${label} document upload (JPG, PNG, or PDF) is required`;
  }
  return undefined;
}

/**
 * Routes Cloudinary PDF URLs through our backend `/upload/view` proxy so PDFs
 * always open inline even when Cloudinary blocks direct PDF delivery (401).
 */
export function resolveKycDocUrl(url?: string, apiBaseUrl?: string): string {
  const clean = (url || '').trim();
  if (!clean) return '';
  if (
    clean.includes('res.cloudinary.com') &&
    clean.split('?')[0].toLowerCase().endsWith('.pdf')
  ) {
    const base = (apiBaseUrl || env.API_BASE_URL).replace(/\/+$/, '');
    return `${base}/upload/view?url=${encodeURIComponent(clean)}`;
  }
  return clean;
}

/**
 * Returns a user-facing error message if a buyer's GST is missing or not yet
 * verified by an admin, or `null` when their GST is verified.
 */
export function getBuyerGstBlockReason(
  user?: { gstin?: string; kyc?: { gst?: { status?: string } } } | null
): string | null {
  if (!user?.gstin?.trim()) {
    return 'Verified GST number required. Please add your GST details and wait for admin verification to use bulk features.';
  }
  const status = user.kyc?.gst?.status;
  if (status === 'REJECTED') {
    return 'Your GST document was rejected. Please re-upload a valid GST document in your profile.';
  }
  if (status !== 'VERIFIED') {
    return 'Your GST document is pending admin verification. Bulk enquiry and price negotiation unlock once an admin verifies your GST.';
  }
  return null;
}
