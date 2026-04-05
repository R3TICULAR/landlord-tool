import { useState } from 'react';
import TenantSidebar from '@/components/TenantSidebar';

export default function TenantPayRent() {
  return (
    <div className="bg-background text-on-background min-h-screen flex">
      <TenantSidebar activePath="/tenant/pay" />
      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <header className="mb-12">
          <h2 className="text-4xl md:text-5xl font-headline font-extrabold text-primary tracking-tight">Pay Rent</h2>
          <p className="text-on-surface-variant mt-3 font-body text-lg">Review your balance and securely complete your payment.</p>
        </header>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <PaymentMethodSection />
          <PaymentSummary />
        </div>
      </main>
    </div>
  );
}

function PaymentMethodSection() {
  const [selected, setSelected] = useState<string>('visa');

  return (
    <div className="lg:col-span-7 space-y-10">
      <section>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-headline font-bold text-on-surface">Payment Method</h3>
          <span className="text-sm text-primary font-semibold flex items-center gap-1">
            <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
            Secure Encrypted
          </span>
        </div>
        <div className="space-y-4">
          {/* Visa */}
          <button
            type="button"
            onClick={() => setSelected('visa')}
            className={`w-full p-6 rounded-2xl text-left cursor-pointer relative transition-all ${
              selected === 'visa'
                ? 'bg-surface-container-lowest border-2 border-primary ring-4 ring-primary/5'
                : 'bg-surface-container-low hover:bg-surface-container border-2 border-transparent'
            }`}
          >
            {selected === 'visa' && (
              <div className="absolute top-4 right-4 text-primary">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
            )}
            <div className="flex items-center gap-4">
              <div className="w-12 h-8 bg-surface-container-high rounded flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">credit_card</span>
              </div>
              <div>
                <p className="font-bold text-on-background">Visa ending in 4242</p>
                <p className="text-sm text-outline">Expires 12/26</p>
              </div>
            </div>
          </button>

          {/* Bank of America */}
          <button
            type="button"
            onClick={() => setSelected('boa')}
            className={`w-full p-6 rounded-2xl text-left cursor-pointer relative transition-all group ${
              selected === 'boa'
                ? 'bg-surface-container-lowest border-2 border-primary ring-4 ring-primary/5'
                : 'bg-surface-container-low hover:bg-surface-container border-2 border-transparent'
            }`}
          >
            {selected === 'boa' && (
              <div className="absolute top-4 right-4 text-primary">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
            )}
            <div className="flex items-center gap-4">
              <div className="w-12 h-8 bg-surface-container-highest rounded flex items-center justify-center">
                <span className="material-symbols-outlined text-on-surface-variant">account_balance</span>
              </div>
              <div>
                <p className="font-semibold text-on-background group-hover:text-primary transition-colors">Bank of America checking ending in 6789</p>
                <p className="text-sm text-outline">Verified ACH</p>
              </div>
            </div>
          </button>

          {/* Add New */}
          <button
            type="button"
            className="w-full p-6 rounded-2xl border-2 border-dashed border-outline-variant hover:border-primary hover:bg-surface-container-low transition-all group flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-outline group-hover:text-primary">add_circle</span>
            <span className="font-semibold text-outline group-hover:text-primary">+ Add new payment method</span>
          </button>
        </div>
      </section>

      {/* Liquidity Tracker */}
      <section className="p-6 rounded-2xl bg-tertiary-fixed text-on-tertiary-fixed flex items-center gap-6">
        <div className="w-12 h-12 bg-tertiary-container rounded-full flex items-center justify-center text-on-tertiary shrink-0">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>notification_important</span>
        </div>
        <div>
          <h4 className="font-headline font-bold text-lg">Upcoming Due Date</h4>
          <p className="text-sm opacity-90">Your next rent cycle begins in 14 days. Paying now will keep your history pristine.</p>
        </div>
      </section>
    </div>
  );
}

function PaymentSummary() {
  return (
    <div className="lg:col-span-5">
      <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-[0_48px_48px_-12px_rgba(0,40,142,0.04)] sticky top-12 border border-outline-variant/10">
        <h3 className="text-xl font-headline font-bold text-on-surface mb-8">Payment Summary</h3>
        <div className="space-y-6 mb-8">
          <div className="flex items-start gap-4 p-4 rounded-xl bg-surface-container-low">
            <span className="material-symbols-outlined text-primary mt-1">location_on</span>
            <div>
              <p className="text-xs text-outline font-semibold uppercase tracking-wider">Property Address</p>
              <p className="font-bold text-on-background">123 Oak Street, Apt 4B</p>
            </div>
          </div>
          <div className="space-y-4 px-2">
            <div className="flex justify-between items-center">
              <span className="text-outline">Rent Amount</span>
              <span className="font-semibold text-on-background">$1,500.00</span>
            </div>
            <div className="flex justify-between items-start">
              <div>
                <span className="text-outline">Service Fee</span>
                <p className="text-[10px] text-outline italic">Service fee covers payment processing.</p>
              </div>
              <span className="font-semibold text-on-background">$45.30</span>
            </div>
            <div className="h-[1px] bg-outline-variant/20 pt-2" />
            <div className="flex justify-between items-center pt-2">
              <span className="font-headline font-bold text-lg">Total</span>
              <span className="font-headline font-extrabold text-2xl text-primary">$1,545.30</span>
            </div>
          </div>
        </div>
        <button className="w-full py-4 rounded-lg btn-primary-gradient text-white font-headline font-bold text-lg shadow-lg hover:opacity-90 active:scale-[0.98] transition-all">
          Pay $1,545.30
        </button>
        <p className="text-center text-xs text-outline mt-6 flex items-center justify-center gap-1">
          <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
          Bank-level 256-bit SSL security
        </p>
      </div>
    </div>
  );
}
