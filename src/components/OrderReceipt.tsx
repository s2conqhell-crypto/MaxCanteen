import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Coffee, CheckCircle2, Clock, XCircle, Printer, Share2, X } from 'lucide-react';
import { Order, Role } from '../types';
import { cn } from '../lib/utils';

// ─── Exported Utility Functions ──────────────────────────────────────────────

export function formatReceiptDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    const datePart = date.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    const timePart = date.toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true,
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return isoString;
  }
}

export function buildShareText(order: Order): string {
  const date = formatReceiptDate(order.created_at);
  const itemLines = (order.items ?? [])
    .map(item => `  ${item.quantity}x ${item.name}  ₹${(item.quantity * item.price).toFixed(2)}`)
    .join('\n');
  return [
    `Max Canteen — Order #ORD-${order.id}`,
    date,
    '',
    'Items:',
    itemLines || '  (no items)',
    '',
    `Total: ₹${order.total_amount.toFixed(2)}`,
  ].join('\n');
}

export function getAccentClasses(role: Role): string {
  switch (role) {
    case 'vendor':  return 'bg-orange-500';
    case 'admin':   return 'bg-blue-500';
    case 'employee':
    default:        return 'bg-primary';
  }
}

export function getAccentHex(role: Role): string {
  switch (role) {
    case 'vendor':  return '#f97316';
    case 'admin':   return '#3b82f6';
    case 'employee':
    default:        return '#2563eb';
  }
}

export function getFooterMessage(role: Role, status: Order['status']): string {
  if (role === 'employee') {
    if (status === 'paid')      return 'Show this at the counter to collect your order';
    if (status === 'completed') return 'Your order has been fulfilled. Enjoy your meal!';
  }
  if (role === 'vendor') return 'Thank you! Come again 🙏';
  if (role === 'admin')  return 'Max Canteen · Internal Record';
  return 'Thank you! Come again 🙏';
}

// ─── Print helper — opens a dedicated print window ───────────────────────────

function buildPrintHTML(order: Order, role: Role): string {
  const accent = getAccentHex(role);
  const items  = order.items ?? [];
  const subtotal = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const statusLabel: Record<Order['status'], string> = {
    pending: 'Pending', paid: 'Paid', completed: 'Completed', cancelled: 'Cancelled',
  };
  const customerRow =
    role !== 'employee'
      ? `<div class="section">
           <div class="label">Customer</div>
           <div class="value">${order.user_name ?? 'Unknown'}</div>
         </div>
         <div class="divider"></div>`
      : '';

  const itemRows = items.length === 0
    ? '<div class="no-items">No items found</div>'
    : items.map(item => `
        <div class="item-row">
          <span class="qty">${item.quantity}×</span>
          <span class="name">${item.name}</span>
          <span class="price">₹${(item.quantity * item.price).toFixed(2)}</span>
        </div>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Receipt #ORD-${order.id}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #fff;
      color: #1e293b;
      width: 80mm;
      margin: 0 auto;
      padding: 0;
    }
    .header {
      background: ${accent};
      padding: 20px;
      color: #fff;
    }
    .header .brand { font-size: 11px; font-weight: 700; opacity: 0.75; margin-bottom: 2px; }
    .header .order-id { font-size: 20px; font-weight: 900; }
    .header .date { font-size: 11px; opacity: 0.8; margin-top: 4px; }
    .header .badge {
      display: inline-block;
      margin-top: 8px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      background: rgba(255,255,255,0.25);
      color: #fff;
    }
    .body { padding: 16px 20px; }
    .section { margin-bottom: 12px; }
    .label {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #94a3b8;
      margin-bottom: 4px;
    }
    .value { font-size: 14px; font-weight: 900; color: #1e293b; }
    .divider {
      border-top: 2px dashed #e2e8f0;
      margin: 12px 0;
    }
    .item-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 10px;
    }
    .qty {
      width: 24px;
      height: 24px;
      background: #f1f5f9;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 900;
      color: #475569;
      flex-shrink: 0;
      text-align: center;
      line-height: 24px;
    }
    .name { flex: 1; font-size: 13px; font-weight: 600; color: #1e293b; }
    .price { font-size: 13px; font-weight: 900; color: #1e293b; flex-shrink: 0; }
    .no-items { font-size: 13px; color: #94a3b8; padding: 8px 0; }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #94a3b8;
      font-weight: 500;
      margin-bottom: 6px;
    }
    .grand-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 4px;
    }
    .grand-total .gt-label {
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #64748b;
    }
    .grand-total .gt-value {
      font-size: 24px;
      font-weight: 900;
      color: ${accent};
    }
    .footer {
      background: #f8fafc;
      border-top: 1px solid #f1f5f9;
      padding: 14px 20px;
      text-align: center;
      font-size: 10px;
      color: #64748b;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">Max Canteen</div>
    <div class="order-id">#ORD-${order.id}</div>
    <div class="date">${formatReceiptDate(order.created_at)}</div>
    <div class="badge">${statusLabel[order.status] ?? order.status}</div>
  </div>
  <div class="body">
    ${customerRow}
    <div class="section">
      <div class="label">Items</div>
      ${itemRows}
    </div>
    <div class="divider"></div>
    <div class="totals-row"><span>Subtotal</span><span>₹${subtotal.toFixed(2)}</span></div>
    <div class="totals-row"><span>Tax / Charges</span><span>₹0.00</span></div>
    <div class="divider"></div>
    <div class="grand-total">
      <span class="gt-label">Total</span>
      <span class="gt-value">₹${order.total_amount.toFixed(2)}</span>
    </div>
  </div>
  <div class="footer">${getFooterMessage(role, order.status)}</div>
</body>
</html>`;
}

function printReceipt(order: Order, role: Role) {
  const html = buildPrintHTML(order, role);
  const win = window.open('', '_blank', 'width=400,height=700');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  // Wait for content to render then print
  win.onload = () => {
    win.print();
    win.close();
  };
  // Fallback if onload doesn't fire
  setTimeout(() => {
    try { win.print(); win.close(); } catch { /* already closed */ }
  }, 800);
}

// ─── Share helper — renders receipt HTML into hidden iframe, captures as image ─

async function captureAndShare(order: Order, role: Role): Promise<string> {
  return new Promise((resolve, reject) => {
    // Build a 320px-wide hidden iframe with the receipt HTML
    const iframe = document.createElement('iframe');
    iframe.style.cssText = [
      'position:fixed',
      'left:-9999px',
      'top:0',
      'width:320px',
      'height:1px',       // will grow to fit content
      'border:none',
      'visibility:hidden',
      'pointer-events:none',
    ].join(';');
    document.body.appendChild(iframe);

    const html = buildPrintHTML(order, role);

    iframe.onload = async () => {
      try {
        const doc = iframe.contentDocument!;
        // Let the iframe grow to its natural height
        const body = doc.body;
        const height = Math.max(body.scrollHeight, body.offsetHeight, 100);
        iframe.style.height = `${height}px`;

        // Small delay to ensure layout is complete
        await new Promise(r => setTimeout(r, 100));

        const html2canvas = (await import('html2canvas')).default;
        const canvas = await html2canvas(body, {
          backgroundColor: '#ffffff',
          scale: 2,
          useCORS: true,
          logging: false,
          width: 320,
          height,
          windowWidth: 320,
          windowHeight: height,
        });

        document.body.removeChild(iframe);

        const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
        if (!blob) throw new Error('Canvas to blob failed');

        const file = new File([blob], `receipt-ORD-${order.id}.png`, { type: 'image/png' });

        // Try native share with image (mobile)
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Order Receipt #ORD-${order.id}`,
            text: `Max Canteen — Order #ORD-${order.id}`,
            files: [file],
          });
          resolve('shared');
          return;
        }

        // Fallback: download the image
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt-ORD-${order.id}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        resolve('downloaded');
      } catch (err) {
        document.body.removeChild(iframe);
        // Final fallback: copy text
        try {
          await navigator.clipboard.writeText(buildShareText(order));
          resolve('copied');
        } catch {
          reject(err);
        }
      }
    };

    iframe.srcdoc = html;
  });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Order['status'] }) {
  const config: Record<Order['status'], { label: string; classes: string; icon: React.ReactNode }> = {
    pending:   { label: 'Pending',   classes: 'bg-amber-50 text-amber-600 border-amber-100',   icon: <Clock className="h-3 w-3" /> },
    paid:      { label: 'Paid',      classes: 'bg-green-50 text-green-600 border-green-100',   icon: <CheckCircle2 className="h-3 w-3" /> },
    completed: { label: 'Completed', classes: 'bg-blue-50 text-blue-600 border-blue-100',     icon: <CheckCircle2 className="h-3 w-3" /> },
    cancelled: { label: 'Cancelled', classes: 'bg-red-50 text-red-600 border-red-100',         icon: <XCircle className="h-3 w-3" /> },
  };
  const { label, classes, icon } = config[status] ?? config.pending;
  return (
    <span className={cn('inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border', classes)}>
      {icon}{label}
    </span>
  );
}

function ReceiptHeader({ order, role }: { order: Order; role: Role }) {
  return (
    <div className={cn('px-5 pt-5 pb-4', getAccentClasses(role))}>
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
          <Coffee className="h-5 w-5 text-white" />
        </div>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-white/70 text-xs font-bold">Max Canteen</p>
      <p className="text-white text-xl font-black">#ORD-{order.id}</p>
      <p className="text-white/80 text-xs font-medium mt-1">{formatReceiptDate(order.created_at)}</p>
    </div>
  );
}

function ReceiptBody({ order, role }: { order: Order; role: Role }) {
  const items = order.items ?? [];
  const subtotal = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const accentText = role === 'vendor' ? 'text-orange-500' : role === 'admin' ? 'text-blue-500' : 'text-primary';

  return (
    <div className="px-5 py-4">
      {(role === 'vendor' || role === 'admin') && (
        <div className="pb-3 mb-3 border-b-2 border-dashed border-slate-100">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Customer</p>
          <p className="text-sm font-black text-slate-900">{order.user_name ?? 'Unknown'}</p>
        </div>
      )}

      <div className="mb-3">
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-3">Items</p>
        {items.length === 0 ? (
          <p className="text-sm text-slate-400 font-medium py-2">No items found</p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item, i) => (
              <div key={item.id ?? i} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <span className="w-6 h-6 bg-slate-100 text-slate-600 rounded-lg flex items-center justify-center text-[10px] font-black flex-shrink-0">
                    {item.quantity}×
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-slate-800 truncate block">{item.name}</span>
                    <span className="text-[10px] text-slate-400 font-medium">₹{item.price.toFixed(2)} each</span>
                  </div>
                </div>
                <span className="text-sm font-black text-slate-900 flex-shrink-0">
                  ₹{(item.quantity * item.price).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t-2 border-dashed border-slate-100 my-3" />
      <div className="space-y-1.5 mb-3">
        <div className="flex justify-between text-xs text-slate-400 font-medium">
          <span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-xs text-slate-400 font-medium">
          <span>Tax / Charges</span><span>₹0.00</span>
        </div>
      </div>
      <div className="border-t-2 border-dashed border-slate-100 my-3" />

      <div className="flex items-center justify-between py-1">
        <span className="text-sm font-black text-slate-500 uppercase tracking-widest">Total</span>
        <span className={cn('text-2xl font-black', accentText)}>₹{order.total_amount.toFixed(2)}</span>
      </div>
    </div>
  );
}

function ReceiptFooter({
  order, role,
}: {
  order: Order;
  role: Role;
}) {
  const [toast, setToast]       = useState<string | null>(null);
  const [isSharing, setSharing] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handlePrint = () => printReceipt(order, role);

  const handleShare = async () => {
    setSharing(true);
    try {
      const result = await captureAndShare(order, role);
      if (result === 'downloaded') showToast('Receipt saved as image');
      if (result === 'copied')     showToast('Copied to clipboard');
    } catch {
      showToast('Could not share receipt');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="bg-slate-50 border-t border-slate-100 px-5 py-4">
      <p className="text-[10px] text-slate-500 font-semibold text-center mb-3">
        {getFooterMessage(role, order.status)}
      </p>
      <div className="flex gap-2">
        <button
          onClick={handlePrint}
          aria-label="Print receipt"
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-all shadow-sm"
        >
          <Printer className="h-4 w-4" />
          Print
        </button>
        <button
          onClick={handleShare}
          disabled={isSharing}
          aria-label="Share receipt"
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSharing ? (
            <><div className="h-3.5 w-3.5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />Sharing...</>
          ) : (
            <><Share2 className="h-4 w-4" />Share</>
          )}
        </button>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="mt-2 text-center text-[11px] font-bold text-slate-600 bg-white border border-slate-200 rounded-xl py-2 px-3 shadow-sm"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export interface OrderReceiptProps {
  order: Order;
  role: Role;
  onClose: () => void;
}

export default function OrderReceipt({ order, role, onClose }: OrderReceiptProps) {
  const closeButtonRef   = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const containerRef     = useRef<HTMLDivElement>(null);

  // Focus management
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;
    const t = setTimeout(() => closeButtonRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => () => { previousFocusRef.current?.focus(); }, []);

  // Focus trap + Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const el = containerRef.current;
      if (!el) return;
      const focusable = el.querySelectorAll<HTMLElement>(
        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  const sheetVariants = isMobile
    ? { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } }
    : { initial: { opacity: 0, scale: 0.95 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.95 } };

  const sheetTransition = isMobile
    ? { type: 'spring' as const, damping: 25, stiffness: 200 }
    : { duration: 0.2, ease: 'easeOut' };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/80 backdrop-blur-md"
      />

      {/* Sheet / Modal */}
      <motion.div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Order Receipt #ORD-${order.id}`}
        {...sheetVariants}
        transition={sheetTransition}
        className="relative bg-slate-100 rounded-t-[2rem] sm:rounded-[2rem] w-full max-w-sm shadow-2xl flex flex-col"
        style={{
          maxHeight: 'calc(100dvh - 80px - env(safe-area-inset-top, 0px))',
          marginBottom: isMobile ? 'calc(64px + env(safe-area-inset-bottom, 0px))' : undefined,
        }}
      >
        {/* Drag handle — mobile only */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1 flex-shrink-0" />

        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-2 pb-3 flex-shrink-0">
          <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Order Receipt</p>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close receipt"
            className="w-7 h-7 flex items-center justify-center rounded-full bg-slate-200 hover:bg-slate-300 transition-all"
          >
            <X className="h-3.5 w-3.5 text-slate-500" />
          </button>
        </div>

        {/* Scrollable receipt card */}
        <div className="overflow-y-auto overscroll-contain flex-1 px-4 pb-4">
          <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
            <ReceiptHeader order={order} role={role} />
            <ReceiptBody   order={order} role={role} />
            <ReceiptFooter order={order} role={role} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
