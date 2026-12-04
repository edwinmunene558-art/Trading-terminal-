import { useState } from 'react';
import { X, MessageCircle, ShoppingBag, Check } from 'lucide-react';
import { OWNER_WHATSAPP_DISPLAY, OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';
import { formatKes } from '../services/storeClient';
import type { Product } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number, size: string) => Promise<void>;
  onWhatsAppClick: (context: string) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
  onWhatsAppClick,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  if (!product) return null;

  const activeSize = selectedSize && product.sizes.includes(selectedSize)
    ? selectedSize
    : product.sizes[0] || 'Standard';
  const maxQty = Math.max(1, product.stockQty);
  const outOfStock = product.stockQty <= 0;

  const handleAdd = async () => {
    if (outOfStock || submitting) return;
    setSubmitting(true);
    try {
      await onAddToCart(product, Math.min(qty, maxQty), activeSize);
      setAddedFeedback(true);
      setTimeout(() => {
        setAddedFeedback(false);
        onClose();
      }, 650);
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDirectLink = `${OWNER_WHATSAPP_WA_ME}?text=${encodeURIComponent(
    `Hello CRAFIS MG SHOP, I would like to inquire about "${product.title}" (${product.sku}, Size: ${activeSize}) listed at ${formatKes(product.priceKes)}.`,
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141413]/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#F8F7F4] border border-[#E4E1DA] max-w-4xl w-full max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Image */}
        <div className="md:col-span-6 bg-[#ECE9E2] border-b md:border-b-0 md:border-r border-[#E4E1DA] aspect-[3/4] md:aspect-auto min-h-[300px]">
          <img
            src={product.imageUrl}
            alt={product.title}
            className="w-full h-full object-cover object-center"
          />
        </div>

        {/* Right Details */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-white">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono text-xs uppercase tracking-wider text-[#57544E]">
                  {product.category} · {product.sku}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413]">
                  {product.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="p-1.5 text-[#57544E] hover:text-[#141413]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-baseline justify-between border-y border-[#E4E1DA] py-3">
              <span className="font-mono text-xl font-medium tabular-nums text-[#141413]">
                {formatKes(product.priceKes)}
              </span>
              <span className="font-mono text-xs tabular-nums text-[#57544E]">
                {outOfStock ? 'Out of stock' : `${product.stockQty} unit(s) ready`}
              </span>
            </div>

            <p className="text-sm text-[#57544E] leading-relaxed">{product.description}</p>

            {/* Size Picker */}
            {product.sizes.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.14em] text-[#57544E]">Select Size</p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-2 text-xs font-mono border transition-colors ${
                        activeSize === size
                          ? 'bg-[#141413] text-[#F8F7F4] border-[#141413]'
                          : 'bg-white text-[#141413] border-[#E4E1DA] hover:border-[#141413]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity */}
            {!outOfStock && (
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.14em] text-[#57544E]">Quantity</p>
                <div className="inline-flex items-center border border-[#E4E1DA]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-2 text-sm hover:bg-[#F8F7F4]"
                  >
                    −
                  </button>
                  <span className="px-4 py-2 font-mono text-sm tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    className="px-3.5 py-2 text-sm hover:bg-[#F8F7F4]"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* WhatsApp Payment Guidance (Zero Deposit Clutter) */}
            <div className="p-3.5 bg-[#F8F7F4] border border-[#E4E1DA] space-y-1.5">
              <p className="text-xs uppercase tracking-[0.14em] text-[#8C5A3C] font-medium">
                Owner Payment Guidance
              </p>
              <p className="text-xs text-[#57544E] leading-relaxed">{product.paymentGuidance}</p>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={outOfStock || submitting}
              onClick={handleAdd}
              className="w-full py-3.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927] disabled:opacity-45 transition-colors"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {outOfStock
                      ? 'Currently Sold Out'
                      : submitting
                        ? 'Adding...'
                        : `Add to Bag · ${formatKes(product.priceKes * qty)}`}
                  </span>
                </>
              )}
            </button>

            <a
              href={whatsappDirectLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                onWhatsAppClick(`Inquired about ${product.title} (${product.sku}) via WhatsApp`)
              }
              className="w-full py-3 border border-[#E4E1DA] bg-white text-[#141413] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 hover:border-[#141413] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#8C5A3C]" />
              <span>Ask Owner on WhatsApp ({OWNER_WHATSAPP_DISPLAY})</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
