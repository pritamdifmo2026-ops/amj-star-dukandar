import React, { useRef, useState } from 'react';
import { Upload, ExternalLink, CheckCircle2, AlertTriangle, XCircle, Clock, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadService } from '@/features/product/services/upload.service';
import {
  isValidPAN,
  isValidGSTIN,
  resolveKycDocUrl,
  KYC_ALLOWED_MIME,
  KYC_ALLOWED_EXT_RE,
  type KycDocStatus,
  type KycDocValue,
} from '@/shared/utils/validators';

export type { KycDocStatus, KycDocValue };

export interface KycFieldProps {
  type: 'pan' | 'gst';
  value?: KycDocValue;
  onChange: (next: KycDocValue) => void;
  required?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  helperText?: string;
  error?: string;
  badge?: React.ReactNode;
  inputClassName?: string;
  labelClassName?: string;
  uploadFn?: (file: File) => Promise<{ url: string; mimeType?: string }>;
}

const DEFAULT_INPUT_CLS =
  'w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2 text-sm text-[#0f172a] bg-white outline-none focus:border-primary transition-colors';
const DEFAULT_LABEL_CLS =
  'block text-[11px] font-bold uppercase tracking-wider text-[#64748b] mb-1';

export const KycField: React.FC<KycFieldProps> = ({
  type,
  value,
  onChange,
  required = false,
  disabled = false,
  label,
  placeholder,
  helperText,
  error,
  badge,
  inputClassName,
  labelClassName,
  uploadFn,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const number = value?.number || '';
  const documentUrl = value?.documentUrl || '';
  const status = value?.status;
  const rejectionReason = value?.rejectionReason;
  const maxLength = type === 'pan' ? 10 : 15;
  const defaultLabel = type === 'pan' ? 'PAN Number' : 'GSTIN';
  const defaultPlaceholder = type === 'pan' ? 'e.g. ABCDE1234F' : 'e.g. 22AAAAA0000A1Z5';

  const handleNumberChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, maxLength);
    onChange({
      ...value,
      number: clean,
      ...(clean !== (value?.number || '').trim().toUpperCase()
        ? { status: 'PENDING', rejectionReason: undefined }
        : {}),
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const cleanNum = number.trim().toUpperCase();
    if (!cleanNum) {
      toast.error(`Enter your ${type === 'pan' ? 'PAN' : 'GSTIN'} number before uploading the document`);
      return;
    }
    if (type === 'pan' && !isValidPAN(cleanNum)) {
      toast.error('Enter a valid 10-character PAN (e.g. ABCDE1234F) before uploading');
      return;
    }
    if (type === 'gst' && !isValidGSTIN(cleanNum)) {
      toast.error('Enter a valid 15-character GSTIN (e.g. 22AAAAA0000A1Z5) before uploading');
      return;
    }

    const mimeOk = KYC_ALLOWED_MIME.includes(file.type.toLowerCase());
    const extOk = KYC_ALLOWED_EXT_RE.test(file.name);
    if (!mimeOk && !extOk) {
      toast.error('Only JPG, PNG, or PDF files are allowed');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be 10 MB or smaller');
      return;
    }

    setUploading(true);
    try {
      const uploader = uploadFn || uploadService.uploadDoc;
      const res = await uploader(file);
      const url = res?.url;
      if (!url) throw new Error('Upload did not return a URL');
      onChange({
        ...value,
        number,
        documentUrl: url,
        mimeType: res?.mimeType || file.type,
        status: 'PENDING',
        rejectionReason: undefined,
      });
      toast.success(`${type === 'pan' ? 'PAN' : 'GSTIN'} document uploaded`);
    } catch (err: unknown) {
      const apiMsg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response: { data: { message: string } } }).response.data.message
          : undefined;
      const errMsg = err instanceof Error ? err.message : undefined;
      toast.error(apiMsg || errMsg || 'Document upload failed');
    } finally {
      setUploading(false);
    }
  };

  const renderStatusPill = () => {
    if (!number && !documentUrl) return null;
    if (number && !documentUrl) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle size={11} /> Document missing
        </span>
      );
    }
    if (status === 'VERIFIED') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 size={11} /> Verified
        </span>
      );
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle size={11} /> Rejected
        </span>
      );
    }
    if (documentUrl) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
          <Clock size={11} /> Pending Review
        </span>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className={labelClassName || DEFAULT_LABEL_CLS}>
          {label || defaultLabel}{' '}
          {required ? (
            <span className="text-[#dc2626]">*</span>
          ) : (
            <span className="text-[#94a3b8] font-medium normal-case">(Optional)</span>
          )}
        </label>
        <div className="flex items-center gap-1.5 flex-wrap">
          {badge}
          {renderStatusPill()}
        </div>
      </div>

      <input
        type="text"
        value={number}
        disabled={disabled}
        maxLength={maxLength}
        placeholder={placeholder || defaultPlaceholder}
        onChange={(e) => handleNumberChange(e.target.value)}
        className={`${inputClassName || DEFAULT_INPUT_CLS} font-mono uppercase ${
          error ? '!border-rose-500 !bg-rose-50/20' : ''
        }`}
      />

      <div className="flex items-center gap-2.5 flex-wrap mt-0.5">
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || uploading}
        />
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border border-[#e2e8f0] bg-white text-xs font-semibold text-[#334155] cursor-pointer hover:border-primary hover:text-primary transition-colors disabled:opacity-60"
        >
          {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
          {uploading
            ? 'Uploading...'
            : documentUrl
              ? `Replace ${type === 'pan' ? 'PAN' : 'GST'} Doc`
              : `Upload ${type === 'pan' ? 'PAN' : 'GST'} Doc (JPG/PNG/PDF)`}
        </button>

        {documentUrl && (
          <a
            href={resolveKycDocUrl(documentUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline no-underline"
          >
            <ExternalLink size={12} /> View uploaded doc
          </a>
        )}
      </div>

      {status === 'REJECTED' && rejectionReason && (
        <p className="text-[11px] text-rose-600 font-medium m-0">
          Rejection reason: {rejectionReason}
        </p>
      )}
      {error && <p className="text-[11px] text-rose-600 font-semibold m-0">{error}</p>}
      {!error && helperText && <p className="text-[11px] text-[#64748b] m-0">{helperText}</p>}
    </div>
  );
};

export default KycField;
