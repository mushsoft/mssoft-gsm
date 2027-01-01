import { MessageCircle } from 'lucide-react';
import { ASK_FOR_PRICE, hasPrice, orderMessage } from '@/lib/price';

const WHATSAPP_PHONE = '256773944288';

type BuyNowButtonProps = {
  productId: string;
  productSlug: string;
  productTitle: string;
  price: number;
  inStock: boolean;
};

// Renders a prominent "Buy on WhatsApp" CTA that hands the customer straight to WhatsApp
// with the item and price pre-filled, rather than collecting payment details
// in-page — this project's hosted-payment checkout (pawapay/Flutterwave/
// Airtel Money) stays wired up for the cart's full checkout only.
export default function BuyNowButton({ productSlug, productTitle, price, inStock }: BuyNowButtonProps) {
  if (!inStock) {
    return (
      <button
        disabled
        className="w-full cursor-not-allowed rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-bold text-neutral-500"
      >
        Out of Stock
      </button>
    );
  }

  const waMessage = orderMessage(productTitle, price, productSlug);
  const whatsappUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(waMessage)}`;

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${hasPrice(price) ? 'Buy on WhatsApp' : ASK_FOR_PRICE}: ${productTitle}`}
      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-black transition-all hover:scale-[1.02] hover:bg-amber-400 active:scale-95"
    >
      {/* The WhatsApp-style icon shows it opens a chat, not a checkout. */}
      <MessageCircle className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      {hasPrice(price) ? 'Buy on WhatsApp' : ASK_FOR_PRICE}
    </a>
  );
}
