import { useState } from 'react';
import PublicNav from '@/components/PublicNav';

export default function Pricing() {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');

  return (
    <div className="bg-background font-body text-on-background">
      <PublicNav />
      <main className="pt-32">
        <HeroSection billing={billing} onBillingChange={setBilling} />
        <PricingGrid billing={billing} />
        <FAQSection />
        <CTASection />
      </main>
      <PricingFooter />
    </div>
  );
}

function HeroSection({ billing, onBillingChange }: { billing: string; onBillingChange: (b: 'monthly' | 'annual') => void }) {
  return (
    <section className="px-8 pb-20 text-center max-w-7xl mx-auto">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tighter max-w-4xl leading-[1.1]">Simple, transparent pricing.</h1>
        <p className="text-on-surface-variant text-xl max-w-2xl leading-relaxed">No hidden fees. No surprises. Just straightforward pricing that scales with your portfolio.</p>
        <div className="mt-8 flex items-center bg-surface-container-low p-1.5 rounded-full">
          <button
            onClick={() => onBillingChange('monthly')}
            className={`px-8 py-2 rounded-full font-semibold transition-all ${billing === 'monthly' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-outline'}`}
          >
            Monthly
          </button>
          <button
            onClick={() => onBillingChange('annual')}
            className={`flex items-center gap-3 px-8 py-2 rounded-full font-semibold transition-all ${billing === 'annual' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-outline'}`}
          >
            <span>Annual</span>
            <span className="text-[10px] bg-tertiary-container text-on-tertiary-container px-2 py-0.5 rounded-full tracking-widest uppercase font-bold">Save 20%</span>
          </button>
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: 'Starter', price: 'Free', period: '', desc: 'For individual landlords with 1-2 properties.',
    features: ['Up to 2 properties', '5 tenants', 'ACH payments', 'Basic payment tracking', 'Email support'],
    cta: 'Get Started Free', highlighted: false, filled: false,
  },
  {
    name: 'Professional', price: '$29', annualPrice: '$24', period: '/mo', desc: 'For growing portfolios and professional management.',
    features: ['Up to 15 properties', 'Unlimited tenants', 'All payment methods', 'Real-time tracking', 'Recurring billing', 'Late fee management', 'Priority support'],
    cta: 'Start Free Trial', highlighted: true, filled: true,
  },
  {
    name: 'Enterprise', price: 'Custom', period: '', desc: 'For large property managers and commercial portfolios.',
    features: ['Unlimited properties', 'Unlimited tenants', 'Custom integrations', 'Dedicated account manager', 'SLA guarantee', 'API access', 'Custom reporting'],
    cta: 'Contact Sales', highlighted: false, filled: false,
  },
];

function PricingGrid({ billing }: { billing: string }) {
  return (
    <section className="px-8 pb-32">
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`p-10 rounded-3xl flex flex-col justify-between transition-all ${
              plan.highlighted
                ? 'bg-surface-container-lowest shadow-[0_32px_64px_-16px_rgba(0,40,175,0.08)] scale-105 z-10 relative'
                : 'bg-surface-container-low hover:translate-y-[-4px]'
            }`}
          >
            {plan.highlighted && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-white text-[10px] px-4 py-1.5 rounded-full font-bold uppercase tracking-[0.2em] shadow-lg">
                Recommended
              </div>
            )}
            <div>
              <div className="mb-8">
                <h3 className="font-headline text-xl font-bold text-on-surface mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className={`text-4xl font-headline font-extrabold ${plan.highlighted ? 'text-primary' : ''}`}>
                    {plan.annualPrice && billing === 'annual' ? plan.annualPrice : plan.price}
                  </span>
                  {plan.period && <span className="text-outline font-semibold">{plan.period}</span>}
                </div>
                <p className="text-on-surface-variant mt-4 text-sm leading-relaxed">{plan.desc}</p>
              </div>
              <div className="space-y-4 mb-12">
                {plan.features.map((f) => (
                  <div key={f} className="flex items-center gap-3">
                    <span
                      className="material-symbols-outlined text-primary text-xl"
                      style={plan.highlighted ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                      check_circle
                    </span>
                    <span className={`text-on-surface ${plan.highlighted ? 'font-semibold' : ''}`}>{f}</span>
                  </div>
                ))}
              </div>
            </div>
            <button
              className={`w-full py-4 rounded-xl font-bold active:scale-95 transition-all ${
                plan.filled
                  ? 'btn-primary-gradient text-white shadow-md'
                  : 'bg-surface-container-high text-on-primary-fixed-variant hover:bg-surface-container-highest'
              }`}
            >
              {plan.cta}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

const faqs = [
  { q: 'Can I switch plans later?', a: 'Yes, you can upgrade or downgrade your plan at any time. Changes take effect at the start of your next billing cycle.' },
  { q: 'Is there a free trial?', a: 'Our Professional plan comes with a 14-day free trial. No credit card is required to start testing the features.' },
  { q: 'How do payments work?', a: 'We process payments securely via Stripe. You can pay via ACH, credit card, or digital wallets like Apple Pay.' },
  { q: 'Is my data secure?', a: 'We use bank-level 256-bit encryption for all data storage and SSL for all data transmissions. Your data is always isolated and secure.' },
];

function FAQSection() {
  return (
    <section className="bg-surface-container-low py-32 px-8">
      <div className="max-w-[1000px] mx-auto">
        <div className="mb-16 text-center md:text-left">
          <h2 className="text-4xl font-headline font-extrabold text-on-surface tracking-tight mb-4">Frequently Asked Questions</h2>
          <p className="text-on-surface-variant max-w-xl">Everything you need to know about the product and billing.</p>
        </div>
        <div className="mb-12 bg-tertiary-container p-6 rounded-2xl flex items-center gap-6">
          <div className="bg-white/20 p-3 rounded-full">
            <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
          </div>
          <p className="text-white/90 font-medium leading-relaxed">
            <span className="font-bold">Did you know?</span> Switching to annual billing can save you up to $60 per year on the Professional plan.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-12">
          {faqs.map((faq) => (
            <div key={faq.q} className="flex flex-col gap-3">
              <h4 className="text-xl font-bold font-headline text-on-surface">{faq.q}</h4>
              <p className="text-on-surface-variant leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="px-8 py-32 text-center">
      <div className="max-w-[800px] mx-auto bg-surface-container-highest p-16 rounded-[3rem] relative overflow-hidden">
        <div className="relative z-10 flex flex-col items-center gap-8">
          <h2 className="text-4xl font-headline font-extrabold text-on-surface tracking-tighter">Ready to streamline your workflow?</h2>
          <p className="text-on-surface-variant text-lg">Join 2,000+ property managers who trust RentFlow.</p>
          <div className="flex flex-col sm:flex-row gap-4">
            <a className="px-10 py-4 btn-primary-gradient text-white rounded-xl font-bold shadow-xl" href="/register/landlord">Get Started Now</a>
            <button className="px-10 py-4 bg-surface-container-lowest text-primary rounded-xl font-bold hover:bg-white transition-all shadow-sm">Book a Demo</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function PricingFooter() {
  return (
    <footer className="bg-surface-container-low w-full border-t border-outline-variant/15">
      <div className="flex flex-col md:flex-row justify-between items-center w-full px-12 py-16 gap-8 max-w-7xl mx-auto">
        <div className="text-lg font-black text-on-surface font-headline tracking-tighter">RentFlow</div>
        <div className="flex flex-wrap justify-center gap-8 text-sm uppercase tracking-widest text-outline">
          <a className="hover:text-primary hover:underline decoration-2 underline-offset-4 transition-all" href="#">Privacy Policy</a>
          <a className="hover:text-primary hover:underline decoration-2 underline-offset-4 transition-all" href="#">Terms of Service</a>
          <a className="hover:text-primary hover:underline decoration-2 underline-offset-4 transition-all" href="#">Contact Support</a>
          <a className="hover:text-primary hover:underline decoration-2 underline-offset-4 transition-all" href="#">Security</a>
        </div>
        <div className="text-outline text-xs uppercase tracking-widest">&copy; 2025 RentFlow. All rights reserved.</div>
      </div>
    </footer>
  );
}
