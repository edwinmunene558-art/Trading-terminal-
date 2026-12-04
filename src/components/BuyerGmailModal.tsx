import { useEffect, useState } from 'react';
import { X, Mail } from 'lucide-react';

interface BuyerGmailModalProps {
  open: boolean;
  onClose: () => void;
  currentEmail: string | null;
  currentName: string;
  signingIn: boolean;
  error: string;
  onSubmitOwnEmail: (email: string, displayName: string) => Promise<void>;
  onGoogleAccountPicker: () => Promise<boolean>;
}

export function BuyerGmailModal({
  open,
  onClose,
  currentEmail,
  currentName,
  signingIn,
  error,
  onSubmitOwnEmail,
  onGoogleAccountPicker,
}: BuyerGmailModalProps) {
  const [emailInput, setEmailInput] = useState(currentEmail || '');
  const [nameInput, setNameInput] = useState(currentName || '');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (open) {
      setEmailInput(currentEmail || '');
      setNameInput(currentName || '');
      setLocalError('');
    }
  }, [open, currentEmail, currentName]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!emailInput.trim()) {
      setLocalError('Please enter your Gmail address.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitOwnEmail(emailInput.trim(), nameInput.trim());
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to save Gmail address.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141413]/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E4E1DA] max-w-md w-full p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E1DA] pb-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#8C5A3C]">
              <Mail className="w-3.5 h-3.5" />
              <span>CRAFIS MG SHOP</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#141413] mt-1">
              Add Your Own Gmail
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#57544E] hover:text-[#141413]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(localError || error) && (
          <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {localError || error}
          </p>
        )}

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
              Your Gmail Address *
            </label>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="yourname@gmail.com"
              className="w-full px-3 py-2.5 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
              Your Full Name
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Grace Muthoni"
              className="w-full px-3 py-2.5 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2A2927] disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save & Use My Gmail'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E4E1DA]" />
          <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#8E8A82]">
            or
          </span>
          <div className="flex-grow border-t border-[#E4E1DA]" />
        </div>

        <button
          type="button"
          disabled={signingIn}
          onClick={async () => {
            const ok = await onGoogleAccountPicker();
            if (ok) onClose();
          }}
          className="gsi-material-button w-full"
        >
          <span className="gsi-material-button-icon">
            <svg viewBox="0 0 48 48" className="w-[18px] h-[18px] block">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
          </span>
          <span>{signingIn ? 'Opening Google...' : 'Choose Gmail via Google'}</span>
        </button>
      </div>
    </div>
  );
}
