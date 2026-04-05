import PublicNav from '@/components/PublicNav';

export default function About() {
  return (
    <div className="bg-background text-on-surface">
      <PublicNav />
      <main className="pt-24">
        <HeroSection />
        <StatsSection />
        <ValuesSection />
        <TeamSection />
        <CTASection />
      </main>
      <AboutFooter />
    </div>
  );
}

function HeroSection() {
  return (
    <section className="relative px-8 py-24 md:py-32 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-16">
      <div className="flex-1 text-left">
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-on-surface mb-8 leading-[1.1]">Built for the modern rental economy.</h1>
        <p className="text-xl md:text-2xl text-on-surface-variant leading-relaxed max-w-2xl">RentFlow&apos;s mission is to simplify rent payments for landlords and tenants, creating a frictionless ecosystem for residential property management.</p>
      </div>
      <div className="flex-1 w-full relative">
        <div className="aspect-square rounded-[2.5rem] overflow-hidden bg-surface-container-high shadow-xl shadow-primary/5">
          <img className="w-full h-full object-cover" alt="Modern office interior" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCi_5aEgCIlzmusNGg031U60Cc8LuJSt9ozEzEvV72N7n4KUU_NPEHcqw4IRTfrENm7e9Uh1nsRKwYWNR7767Wp4SoEN87g-e4dCE1C3EUOGSriu7POXUCK446yY0XtdPA-T5IOFNWjtLClknmhi6n6JeETxv1EiPDUZ7L7HeSDC8i7oEEKduGR9NFtkevRpibxQ8-K1kt33jLG1vywSv358kHdo7gPhphWOETACYhmy5SAlza-GRAQuVeEq11jVf2ESgbWuU6dgaxz" />
        </div>
      </div>
    </section>
  );
}

function StatsSection() {
  const stats = [
    { value: '10,000+', label: 'Landlords' },
    { value: '$500M+', label: 'Processed' },
    { value: '50,000+', label: 'Tenants' },
    { value: '99.9%', label: 'Uptime' },
  ];
  return (
    <section className="bg-surface-container-low py-24">
      <div className="max-w-7xl mx-auto px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-12 text-center">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col gap-2">
              <span className="text-4xl md:text-5xl font-extrabold text-primary">{s.value}</span>
              <span className="font-medium text-outline uppercase tracking-wider text-sm">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const values = [
  { icon: 'verified_user', title: 'Trust First', desc: 'Bank-level security and compliance are at our core. We handle every transaction with architectural precision.', iconBg: 'bg-primary/5 text-primary' },
  { icon: 'bolt', title: 'Radical Simplicity', desc: "We remove complexity so you can focus on what matters. Property management shouldn't feel like a chore.", iconBg: 'bg-primary/5 text-primary' },
  { icon: 'account_balance_wallet', title: 'Instant Settlement', desc: 'Eliminating the 3-5 day wait for bank clearances. Real-time cash flow for the modern landlord.', iconBg: 'bg-tertiary-container/10 text-tertiary-container' },
];

function ValuesSection() {
  return (
    <section className="px-8 py-32 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-on-surface">Our Values</h2>
        <div className="h-1 w-32 bg-primary rounded-full hidden md:block" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {values.map((v) => (
          <div key={v.title} className="p-10 rounded-[2rem] bg-surface-container-lowest border border-outline-variant/10 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-6">
            <div className={`w-14 h-14 rounded-2xl ${v.iconBg} flex items-center justify-center`}>
              <span className="material-symbols-outlined text-3xl">{v.icon}</span>
            </div>
            <h3 className="text-2xl font-bold">{v.title}</h3>
            <p className="text-on-surface-variant leading-relaxed">{v.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const team = [
  { name: 'Julian Sterling', role: 'CEO', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCbyQVazQMjbPJJJZg67MMj4SU9Avb8b0hb5lCvZ0svfG7Dvgbrm7TBjSz1cm5QiuhW4cwWr5tg94cvpyCYdBEQbJ3_GgdIS-mq-nQxVe2kBQ52-AZV4dELw_h0yxZAhGZt-xYhVc2LH6v3B2ns8KpvVnSCuCjkm1qzVR0bIwTiAUfJ5pe22Yr7YOOmGYtBpK9dhgQ0xNTHELG5nKDykbyFWuZ8jtlF3dp_4OM9tfXUfsMkY3yHape9SLya9rMurimFxp1m5e60kPWI' },
  { name: 'Maria Chen', role: 'CTO', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAw2PLtDFmaXBQpLD7VIR5zHVkTKdOSB_jM0szK5ydqxSWjFEt76zR-60uhpincQjFFLV0OTPeO58b-qpRla1Yh6hXufDjQ3cRce6rY90TJ5s73zwED_zIHouWcQs4g6oE_R1TPoGCOOZtnT2UONkgbgTCY5eQjVkdUR4_WZNv8kbE2yS9gRyrjcR2Oh7CMCnTnqm29dIEtLMG9NDFvJw_4IYA6VotEEogULxmTRpNP-Z9AtIlH0piewwd8s876V8wzSs66g278Yxph' },
  { name: 'David Chen', role: 'Head of Product', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA818ygQVua2oNskiTmPWNSuBj0kkxy7fItYX9LaeNlqhqOtzYyV3gMGvCVniw1qYLXmJKBPuhTeCSBbXQ3mGkrYyj5bGb1ul_cstoWlNNJteTPLlE8cwNqiI5_aalTTTTOg6E7lzXrSsG92bpT-e3EM9Sb4G4KxFg86-HMEYR1nfCgJzEXziq9XrSuZl0B82qk-PAdABb-H3QaoOFF4w12jX4CthmE_HSQo4fVRpcdcrWDMd9vMd_jzIzqOBe_b-2BubsVUxG9y7wB' },
  { name: 'Sarah Jenkins', role: 'Head of Design', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAPoDHcAlKJJDjX57PRAFzYKxZgBeT0pJ_QAE3FEMCeLwJVBa7ROkNqL7My-bXeteVaLYIgYJjLoTQIMJcbQrcLsAdQGNS7B3R279Sq0OOhZJXNrCPxgk1QL3VcpSi4sM_BfNOZeI6NErpUat2S5TwjgVfJSDwL31ukfzesbKfhjFpFsh-yIAiPUJAR1lvgXiGDN-HkmufoGauEseVUyLTwBjIqsFVi47_r1_molWedYHGXlF3YCovnlZwsmGBsFER0Jjru6sCqUIff' },
];

function TeamSection() {
  return (
    <section className="bg-surface-container-low/50 py-32 px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-20">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">The Team Behind the Flow</h2>
          <p className="text-outline text-lg">Architects of the next generation of rental infrastructure.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
          {team.map((t) => (
            <div key={t.name} className="group">
              <div className="aspect-[4/5] rounded-[2rem] overflow-hidden mb-6 grayscale hover:grayscale-0 transition-all duration-500 shadow-lg">
                <img className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={t.name} src={t.img} />
              </div>
              <h4 className="text-xl font-bold text-on-surface">{t.name}</h4>
              <p className="text-primary font-medium">{t.role}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="max-w-7xl mx-auto px-8 py-32">
      <div className="bg-primary rounded-[3rem] p-12 md:p-20 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary-container opacity-50" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-8">Ready to join the flow?</h2>
          <p className="text-on-primary-container text-lg md:text-xl mb-12">Start your journey with RentFlow today and experience property management without the friction.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-6">
            <a className="bg-white text-primary px-10 py-4 rounded-xl font-bold text-lg hover:scale-95 transition-all" href="/register/landlord">Get Started Now</a>
            <button className="border border-white/30 text-white px-10 py-4 rounded-xl font-bold text-lg hover:bg-white/10 transition-all">Contact Sales</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function AboutFooter() {
  return (
    <footer className="w-full border-t border-outline-variant/15 bg-surface-container-low">
      <div className="flex flex-col md:flex-row justify-between items-center w-full px-8 py-12 max-w-7xl mx-auto">
        <div className="mb-8 md:mb-0">
          <div className="text-lg font-bold text-primary mb-2 font-headline">RentFlow</div>
          <p className="text-on-surface-variant text-sm">&copy; 2025 RentFlow. Architectural Flow in Property Management.</p>
        </div>
        <div className="flex gap-8">
          <a className="text-on-surface-variant hover:underline decoration-primary transition-all text-sm" href="#">Terms of Service</a>
          <a className="text-on-surface-variant hover:underline decoration-primary transition-all text-sm" href="#">Privacy Policy</a>
          <a className="text-on-surface-variant hover:underline decoration-primary transition-all text-sm" href="#">Contact</a>
          <a className="text-on-surface-variant hover:underline decoration-primary transition-all text-sm" href="#">Careers</a>
        </div>
      </div>
    </footer>
  );
}
