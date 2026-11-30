import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../services/admin.service';
import Modal from '@/shared/components/ui/Modal';
import type { KycDocValue } from '@/shared/components/ui/KycField';
import { resolveKycDocUrl } from '@/shared/utils/validators';

interface KycDocReviewProps {
  entityType: 'supplier' | 'partner' | 'reseller' | 'buyer' | 'user';
  entityId: string;
  docType: 'pan' | 'gst';
  number?: string;
  documentUrl?: string;
  kycDoc?: KycDocValue;
  onReviewed?: (updated: KycDocValue) => void;
  compact?: boolean;
}

export const KycDocReview: React.FC<KycDocReviewProps> = ({
  entityType,
  entityId,
  docType,
  number,
  documentUrl,
  kycDoc,
  onReviewed,
  compact = false,
}) => {
  const queryClient = useQueryClient();
  const [localDoc, setLocalDoc] = useState<KycDocValue | undefined>(kycDoc);
  const [submitting, setSubmitting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [confirmingVerify, setConfirmingVerify] = useState(false);
  const [reason, setReason] = useState('');

  const effectiveDoc = localDoc || kycDoc;
  const resolvedNumber = (effectiveDoc?.number || number || '').trim();
  const resolvedUrl = (effectiveDoc?.documentUrl || documentUrl || '').trim();
  const status = effectiveDoc?.status;
  const rejectionReason = effectiveDoc?.rejectionReason;
  const label = docType === 'pan' ? 'PAN' : 'GSTIN';

  const handleReview = async (nextStatus: 'VERIFIED' | 'REJECTED') => {
    if (nextStatus === 'REJECTED' && !reason.trim()) {
      toast.error('Please enter a rejection reason');
      return;
    }
    setSubmitting(true);
    try {
      const res = await adminService.verifyKycDoc({
        entityType,
        id: entityId,
        docType,
        status: nextStatus,
        ...(nextStatus === 'REJECTED' ? { rejectionReason: reason.trim() } : {}),
      });
      const updated = res?.kycDoc as KycDocValue;
      setLocalDoc(updated);
      setRejecting(false);
      setConfirmingVerify(false);
      setReason('');
      onReviewed?.(updated);
      toast.success(`${label} ${nextStatus === 'VERIFIED' ? 'verified' : 'rejected'}`);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['assigned-sellers'] });
    } catch (err: unknown) {
      const apiMsg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response: { data: { message: string } } }).response.data.message
          : undefined;
      toast.error(apiMsg || `Failed to update ${label} status`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!resolvedNumber && !resolvedUrl) {
    return <span className="text-slate-400 text-xs italic">Not provided</span>;
  }

  return (
    <div className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono font-bold text-slate-900 text-xs">
          {resolvedNumber || '—'}
        </span>

        {resolvedUrl ? (
          <a
            href={resolveKycDocUrl(resolvedUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#fff7ed] border border-[#fed7aa] text-xs font-bold text-[#c2410c] hover:bg-[#ffedd5] no-underline transition-colors"
          >
            <ExternalLink size={13} /> View {label} Doc
          </a>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle size={10} /> Document missing
          </span>
        )}

        {resolvedUrl && status === 'VERIFIED' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 size={10} /> Verified
          </span>
        )}
        {resolvedUrl && status === 'REJECTED' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle size={10} /> Rejected
          </span>
        )}
        {resolvedUrl && (!status || status === 'PENDING') && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
            <Clock size={10} /> Pending
          </span>
        )}
      </div>

      {status === 'REJECTED' && rejectionReason && (
        <p className="text-[11px] text-rose-600 m-0">Reason: {rejectionReason}</p>
      )}

      {resolvedUrl && entityId && (
        <div className="flex items-center gap-2 flex-wrap mt-0.5">
          {status !== 'VERIFIED' && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmingVerify(true)}
              className="px-3 py-1 rounded-[6px] text-xs font-bold bg-emerald-600 text-white border-none cursor-pointer hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              Verify {label}
            </button>
          )}
          {!rejecting ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setRejecting(true)}
              className="px-3 py-1 rounded-[6px] text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer hover:bg-rose-100 disabled:opacity-50 transition-colors"
            >
              Reject
            </button>
          ) : (
            <div className="flex items-center gap-1 w-full mt-1">
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`Reason to reject ${label}...`}
                className="flex-1 min-w-[140px] px-2 py-1 text-[11px] border border-slate-300 rounded outline-none focus:border-rose-500"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleReview('REJECTED')}
                className="px-2 py-1 rounded text-[10px] font-bold bg-rose-600 text-white border-none cursor-pointer hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => { setRejecting(false); setReason(''); }}
                className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border-none cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
      <Modal
        isOpen={confirmingVerify}
        onClose={() => !submitting && setConfirmingVerify(false)}
        title={`Confirm ${label} Verification`}
        widthClass="w-[92%] max-w-[420px]"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmingVerify(false)}
              className="px-4 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('VERIFIED')}
              className="px-4 py-2 rounded-[8px] border-none bg-emerald-600 text-white text-xs font-bold cursor-pointer hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Verifying…' : `Confirm & Verify ${label}`}
            </button>
          </div>
        }
      >
        <div className="text-sm text-slate-600 leading-relaxed">
          <p className="m-0">
            Are you sure you want to mark{' '}
            <strong className="text-slate-900 font-mono">
              {label} ({resolvedNumber || 'uploaded document'})
            </strong>{' '}
            as <strong className="text-emerald-700">VERIFIED</strong>?
          </p>
          <p className="m-0 mt-2 text-xs text-slate-500">
            Make sure you have opened and checked the uploaded document before confirming.
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default KycDocReview;
