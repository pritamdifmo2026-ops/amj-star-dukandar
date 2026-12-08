import React, { useState } from 'react';
import { Package, Edit2, Trash2, EyeOff, Info, AlertTriangle, WifiOff, Wifi, Ban, SlidersHorizontal, X, AlertCircle, Copy, Share2 } from 'lucide-react';
import Button from '@/shared/components/ui/Button';
import LiveUpdateModal from './LiveUpdateModal';
import ShareModal from '@/shared/components/ui/ShareModal';
import { formatProductShareText } from '@/shared/utils/ogImage';
import { useAppSelector } from '@/store/hooks';
import { getSupplierFixedPriceMetrics, formatInr } from '@/features/reseller/utils/resellerPricing';

const isLowStock = (p: any) =>
  typeof p.stock === 'number' && typeof p.moq === 'number' && p.moq > 0 && p.stock <= p.moq * 1.5;

/** Approved but hidden from the marketplace because the wallet couldn't cover its ₹10 listing fee. */
export const isBlocked = (p: any) =>
  p.status === 'APPROVED' && p.listingStatus === 'blocked_insufficient_balance';

const statusCls: Record<string, string> = {
  approved: 'bg-[#ecfdf5] text-[#059669]',
  pending: 'bg-[#f1f5f9] text-[#d97706]',
  rejected: 'bg-[#fef2f2] text-[#dc2626]',
};

interface ProductTableProps {
  products: any[];
  loading: boolean;
  onEdit: (product: any) => void;
  onDelete: (product: any) => void;
  onAdd: () => void;
  onUnpublish: (product: any) => void;
  onViewReason: (reason: string) => void;
  onToggleLive: (product: any) => void;
  onRefresh: () => void;
  onProductLiveUpdated: (updatedProduct: any) => void;
  onClone: (product: any) => void;
}

const ProductTable: React.FC<ProductTableProps> = ({ products, loading, onEdit, onDelete, onAdd, onUnpublish, onViewReason, onToggleLive, onProductLiveUpdated, onClone }) => {
  const [liveUpdateProduct, setLiveUpdateProduct] = useState<any | null>(null);
  const [unpublishTarget, setUnpublishTarget] = useState<any | null>(null);
  const [shareProduct, setShareProduct] = useState<any | null>(null);
  const supplierCommissionRate = useAppSelector((s) => s.supplier?.profile?.commissionRate ?? null);

  if (loading) return <p>Loading products...</p>;

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-[#64748b]">
        <Package size={48} />
        <p>No products added yet.</p>
        <Button variant="outline" onClick={onAdd}>Add your first product</Button>
      </div>
    );
  }

  return (
    <>
    <div className="-mx-7 px-7 overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {['Product', 'Fixed Price', 'Est. Revenue', 'MOQ', 'Status', 'Actions'].map(h => (
              <th key={h} className="text-left px-4 py-4 text-[#94a3b8] text-[0.7rem] font-extrabold uppercase tracking-[0.1em] border-b border-[#f1f5f9]">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((product, idx) => {
            const metrics = getSupplierFixedPriceMetrics({
              basePrice: product.basePrice ?? product.price,
              gstRate: product.gstRate ?? 18,
              gstIncluded: product.gstIncluded ?? false,
              resellerMoq: product.resellerMoq ?? product.moq ?? 1,
              stock: product.stock ?? 0,
              commissionRate: supplierCommissionRate,
            });
            return (
            <tr key={product.id || product._id || `prod-${idx}`} className="hover:bg-[#fafbfc]">
              <td className="px-4 py-5 border-b border-[#f8fafc] text-[0.95rem] text-[#334155]">
                <div className="flex items-center gap-4">
                  {product.images?.length > 0 ? (
                    <img src={product.images[0]} alt={product.name} className="w-11 h-11 object-cover rounded-[10px] border border-[#f1f5f9] bg-[#f8fafc]" />
                  ) : (
                    <div className="w-11 h-11 rounded-[10px] bg-[#f1f5f9]" />
                  )}
                  <div className="flex flex-col gap-1">
                    <span>{product.name}</span>
                    {product.sku && <span className="text-xs text-[#94a3b8]">SKU: {product.sku}</span>}
                    {isLowStock(product) && (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-[#b45309] bg-[#fffbeb] border border-[#fcd34d] px-2 py-0.5 rounded-full w-fit">
                        <AlertTriangle size={10} /> Low Stock ({product.stock} left)
                      </span>
                    )}
                    {product.isDisabledBySeller && (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-[#6b7280] bg-[#f3f4f6] border border-[#d1d5db] px-2 py-0.5 rounded-full w-fit">
                        <WifiOff size={10} /> Offline
                      </span>
                    )}
                    {isBlocked(product) && (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] px-2 py-0.5 rounded-full w-fit">
                        <Ban size={10} /> Blocked — wallet low
                      </span>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-4 py-5 border-b border-[#f8fafc] text-[0.95rem] text-[#334155]">
                <span className="font-bold text-[#0f172a] block">{formatInr(product.basePrice ?? product.price)} <small className="text-xs font-normal text-[#64748b]">/ {product.unit || 'pc'}</small></span>
                <span className="text-[11px] text-[#64748b] block mt-0.5">
                  {product.gstIncluded ? 'Incl.' : `+ ${product.gstRate ?? 18}%`} GST ({formatInr(metrics.inclGstPerUnit)} gross)
                </span>
                {product.allowResale && (
                  <span className="inline-block text-[10px] font-bold text-[#c2410c] bg-[#fff7ed] border border-[#fed7aa] px-1.5 py-0.5 rounded mt-1">
                    Reseller Fixed • MOQ {product.resellerMoq ?? product.moq ?? 1}
                  </span>
                )}
              </td>
              <td className="px-4 py-5 border-b border-[#f8fafc] text-[0.95rem] text-[#334155]">
                <span className="font-bold text-[#059669] block">
                  {formatInr(metrics.netRevenuePerUnit)} <small className="text-xs font-normal text-[#64748b]">/ {product.unit || 'pc'}</small>
                </span>
                <span className="text-[11px] text-[#64748b] block mt-0.5">
                  {metrics.commissionPercent !== null
                    ? `Net after ${metrics.commissionPercent}% fee`
                    : 'Taxable payout/unit'}
                  {Number(product.stock || 0) > 0 ? ` · Stock: ${formatInr(metrics.revenueAtStock)}` : ''}
                </span>
              </td>
              <td className="px-4 py-5 border-b border-[#f8fafc] text-[0.95rem] text-[#334155]">{product.moq} {product.unit}</td>
              <td className="px-4 py-5 border-b border-[#f8fafc]">
                <span className={`px-3 py-1.5 rounded-[8px] text-[0.7rem] font-extrabold uppercase tracking-[0.05em] ${statusCls[product.status?.toLowerCase() || 'pending'] || statusCls.pending}`}>
                  {product.status}
                </span>
              </td>
              <td className="px-4 py-5 border-b border-[#f8fafc]">
                <div className="flex flex-col gap-2 w-fit">
                  {/* Top row: edit/update + publish/unpublish/info */}
                  <div className="flex gap-2">
                    {product.status === 'APPROVED' && (
                      <button onClick={() => setLiveUpdateProduct(product)} title="Quick update price, MRP, stock, MOQ & reseller settings" className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#f1f5f9] text-primary border border-[#e2e8f0] cursor-pointer hover:bg-primary hover:text-white transition-all">
                        <SlidersHorizontal size={16} />
                      </button>
                    )}
                    <button onClick={() => onEdit(product)} title={product.status === 'APPROVED' ? 'Full Edit Product Page' : 'Edit'} className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#f1f5f9] text-primary border border-[#e2e8f0] cursor-pointer hover:bg-primary hover:text-white transition-all">
                      <Edit2 size={16} />
                    </button>
                    <button onClick={() => onClone(product)} title="Clone / Duplicate" className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#f0fdfa] text-[#0d9488] border border-[#ccfbf1] cursor-pointer hover:bg-[#0d9488] hover:text-white transition-all">
                      <Copy size={16} />
                    </button>
                    {product.status === 'APPROVED' && (
                      <button
                        onClick={() => setShareProduct(product)}
                        title="Share on WhatsApp, Social Media, or Copy Link"
                        className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0] cursor-pointer hover:bg-[#16a34a] hover:text-white transition-all"
                      >
                        <Share2 size={16} />
                      </button>
                    )}
                    {product.status === 'APPROVED' && (
                      <button
                        onClick={() => product.isDisabledBySeller ? onToggleLive(product) : setUnpublishTarget(product)}
                        title={product.isDisabledBySeller ? 'Publish (go live)' : 'Unpublish'}
                        className={`w-[34px] h-[34px] flex items-center justify-center rounded-[10px] border cursor-pointer transition-all ${product.isDisabledBySeller ? 'bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0] hover:bg-[#16a34a] hover:text-white' : 'bg-[#fff7ed] text-[#d97706] border-[#ffedd5] hover:bg-[#d97706] hover:text-white'}`}
                      >
                        {product.isDisabledBySeller ? <Wifi size={16} /> : <EyeOff size={16} />}
                      </button>
                    )}
                    {product.status === 'PENDING' && (
                      <button onClick={() => onUnpublish(product)} title="Unpublish" className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#fff7ed] text-[#d97706] border border-[#ffedd5] cursor-pointer hover:bg-[#d97706] hover:text-white transition-all">
                        <EyeOff size={16} />
                      </button>
                    )}
                    {(product.status === 'REJECTED' && product.rejectionReason) && (
                      <button onClick={() => onViewReason(product.rejectionReason)} title="View Reason" className="w-[34px] h-[34px] flex items-center justify-center rounded-[10px] bg-[#fef2f2] text-[#dc2626] border border-[#fee2e2] cursor-pointer hover:bg-[#dc2626] hover:text-white transition-all">
                        <Info size={16} />
                      </button>
                    )}
                  </div>
                  {/* Delete — full width to match row above */}
                  <button onClick={() => onDelete(product)} className="w-full h-[34px] flex items-center justify-center gap-1.5 rounded-[10px] bg-[#fef2f2] text-[#dc2626] border border-[#fee2e2] cursor-pointer hover:bg-[#dc2626] hover:text-white transition-all text-xs font-bold">
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    {liveUpdateProduct && (
      <LiveUpdateModal
        product={liveUpdateProduct}
        onClose={() => setLiveUpdateProduct(null)}
        onSuccess={(updatedProduct) => { setLiveUpdateProduct(null); onProductLiveUpdated(updatedProduct); }}
        onOpenFullEdit={(prod) => { setLiveUpdateProduct(null); onEdit(prod); }}
      />
    )}

    {unpublishTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
        <div className="bg-white rounded-[16px] w-full max-w-[420px] shadow-xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
            <h3 className="text-base font-extrabold text-[#0f172a] m-0">Unpublish Product?</h3>
            <button onClick={() => setUnpublishTarget(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1f5f9] text-[#64748b] border-none cursor-pointer hover:bg-[#e2e8f0]">
              <X size={16} />
            </button>
          </div>
          <div className="px-6 py-5 flex flex-col gap-4">
            <p className="text-sm text-[#334155] m-0">
              <span className="font-semibold">{unpublishTarget.name}</span> will be hidden from buyers immediately.
            </p>
            <div className="flex gap-3 items-start bg-[#fff7ed] rounded-[10px] border border-[#ffedd5] px-4 py-3">
              <AlertCircle size={16} className="text-[#d97706] mt-0.5 shrink-0" />
              <p className="text-xs text-[#92400e] m-0">
                This product will <span className="font-bold">still be counted</span> in your monthly billing cycle even while unpublished. To stop being charged for it, <span className="font-bold">delete it</span> from your inventory instead.
              </p>
            </div>
          </div>
          <div className="flex gap-3 px-6 py-4 border-t border-[#f1f5f9]">
            <button onClick={() => setUnpublishTarget(null)} className="flex-1 py-2.5 text-sm font-bold text-[#64748b] bg-[#f1f5f9] rounded-[8px] border-none cursor-pointer hover:bg-[#e2e8f0]">
              Cancel
            </button>
            <button
              onClick={() => { onToggleLive(unpublishTarget); setUnpublishTarget(null); }}
              className="flex-1 py-2.5 text-sm font-bold text-white bg-[#d97706] rounded-[8px] border-none cursor-pointer hover:bg-[#b45309]"
            >
              Yes, Unpublish
            </button>
          </div>
        </div>
      </div>
    )}

    {shareProduct && (() => {
      const details = formatProductShareText({
        name: shareProduct.name,
        price: shareProduct.basePrice || shareProduct.price,
        unit: shareProduct.unit,
        moq: shareProduct.moq || shareProduct.minOrderQty,
        description: shareProduct.description,
      });
      return (
        <ShareModal
          isOpen={!!shareProduct}
          onClose={() => setShareProduct(null)}
          title={details.title}
          subtitle={details.subtitle}
          text={details.text}
          url={window.location.origin.includes('amjstar.com') && !window.location.origin.includes('www.')
            ? `https://www.amjstar.com/products/${shareProduct.id || shareProduct._id}`
            : `${window.location.origin}/products/${shareProduct.id || shareProduct._id}`}
          imageUrl={shareProduct.images?.[0] || shareProduct.imageUrl}
        />
      );
    })()}
    </>
  );
};

export default ProductTable;
