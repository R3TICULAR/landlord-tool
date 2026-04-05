import { useState } from 'react';
import LandlordSidebar from '@/components/LandlordSidebar';

export default function LandlordProperties() {
  return (
    <div className="bg-background text-on-background min-h-screen">
      <LandlordSidebar activePath="/landlord/properties" />
      <TopBar />
      <main className="ml-64 pt-24 px-12 pb-12 min-h-screen">
        <PageHeader />
        <PropertyGrid />
        <TenantManagement />
      </main>
      <PropertiesFooter />
    </div>
  );
}

function TopBar() {
  return (
    <header className="fixed top-0 right-0 left-64 z-40 bg-background px-8 py-4 flex justify-between items-center">
      <div className="relative w-96">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline">search</span>
        <input className="w-full bg-surface-container-low border-none rounded-xl py-2.5 pl-10 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all" placeholder="Search properties or tenants..." type="text" />
      </div>
      <div className="flex items-center space-x-6">
        <button className="relative p-2 text-outline hover:bg-surface-container transition-colors rounded-full">
          <span className="material-symbols-outlined">notifications</span>
          <span className="absolute top-2 right-2 w-2 h-2 bg-error rounded-full border-2 border-background" />
        </button>
        <button className="p-2 text-outline hover:bg-surface-container transition-colors rounded-full">
          <span className="material-symbols-outlined">settings</span>
        </button>
        <div className="h-10 w-10 rounded-full bg-surface-container-high overflow-hidden border-2 border-primary-fixed">
          <img alt="Landlord Profile" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuA4Pon2UpY0tYC_F6XsqnodVWJoLsMDtLhvjfmcPS0OPpjmoaulX-bLJtB_A16WrPc_1-DWEpMfmQwO4nqGraaFABMsYGzAT_FwjeVwmJWP8oogKP5QeXrtN8YE3WrQe8-XxMM1Rxy7LsrXu6Ql9KZmkWiPKKur84DPS_W6AlAMXKfztX4cI1EBF903-Bd3MF5Au-SgaiaUqDf98xHRbF51dbuNmPXKkgYvcC2KBK7rFuTbeU8C8TOTlBnC_gdsltv4vSlK9PkrZDlD" />
        </div>
      </div>
    </header>
  );
}

function PageHeader() {
  return (
    <div className="flex justify-between items-end mb-10">
      <div>
        <h2 className="font-headline text-4xl font-extrabold text-on-surface tracking-tight mb-2">Properties</h2>
        <p className="text-on-surface-variant font-medium">Manage your architectural portfolio and tenant relations.</p>
      </div>
      <button className="btn-primary-gradient text-white px-6 py-3 rounded-lg font-bold flex items-center space-x-2 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
        <span className="material-symbols-outlined">add_circle</span>
        <span>Add Property</span>
      </button>
    </div>
  );
}

const properties = [
  {
    icon: 'home_work', address: '123 Oak Street, Apt 4B', inviteCode: 'RF-A4B2X',
    rent: '$1,500', tenantCount: 1, tenantLabel: '1 Tenant Assigned',
    avatars: [{ type: 'img' as const, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA_OmDdZr2264dzDsAur4FoXcFridUtJ-rLAQ4y1yYZIs8SMH0SVhL3lAhoz6F9DR2mkLTSHKyg-n-5-M70oZOScwcECBLax_sCS1v69Wfeiq1Tm6r09xozJd9cPnTeRwzz6ISb2N09BQBSyvFP2VzYjtflp7tcJn3zmUuSCIIhWXsE3QXRaGBHG43RwDIyyadbedYKad6AW18JZvFousp_6EEQAfpl4FFJVM1N4LA1y82vR0Mt7H8e6BTj6lHuQf5mSREtAvXauXq0' }],
  },
  {
    icon: 'location_city', address: '456 Elm Drive', inviteCode: 'RF-E6D9K',
    rent: '$3,200', tenantCount: 2, tenantLabel: '2 Tenants Assigned',
    avatars: [
      { type: 'img' as const, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA8oZ1XBsTp4Lt7XEw2OgU6OZbzEKbtgPt4Vnxs5B6M3QNKi6qTbvf-FZkjTlVQd7mquYzxWcFM692mkz32dGD0t8iTwElOD9BoBKuIXh3bobrUW4sL3muiAvh0ztnbVnEUlpDhO7wJl2SHEwnUoEUPlLbFHBTZYgsWQ5RNZvqJ2GJHjzpvyGuKrBloe-AqBipGitHP2vUrurdQyALL0GDRPjPIv4HEIrGMhZ20QNuLTWu3GWGYlvFK1w6DMygw9pONrFnmzxODQeQN' },
      { type: 'img' as const, src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA1gL-_Tg1YmJgBliKQ0kcWDtAsdobYuBnTA7monQMsXp_mlIU3wOzrjT_88XtVJWerK81kLyIeD8HDy0JL34imhicl3Qv1O2Mp9riXYRSSl_NoSkTavMUxIfTnn7axE0F0VNWBtrLwj2iVs9tOrdyLyNq8aKg6KQsvxk0rcY4SeYx_unfDM5ufeA8NnymPwep-5I1kKE-fJzHUwzDcJ8YBxw0xqszBlHCwTMsozC3IfyNe9n5tUfznQedq9f4DGHUz7nDekHC2LKZ0' },
    ],
  },
  {
    icon: 'cottage', address: '789 Pine Avenue', inviteCode: 'RF-P7A3M',
    rent: '$2,100', tenantCount: 2, tenantLabel: '2 Tenants Assigned',
    avatars: [
      { type: 'initials' as const, text: 'JD' },
      { type: 'initials' as const, text: 'SK' },
    ],
  },
];

function PropertyGrid() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-12">
      {properties.map((p) => (
        <div key={p.inviteCode} className="bg-surface-container-lowest p-8 rounded-[1.5rem] flex flex-col space-y-6 hover:bg-white transition-colors">
          <div className="flex justify-between items-start">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 bg-surface-container rounded-2xl flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-3xl">{p.icon}</span>
              </div>
              <div>
                <h3 className="font-headline text-xl font-bold text-on-surface">{p.address}</h3>
                <div className="flex items-center space-x-2 mt-1">
                  <span className="bg-primary-fixed text-on-primary-fixed px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">Active</span>
                  <span className="text-xs text-outline font-medium">Invite Code: {p.inviteCode}</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-headline font-extrabold text-primary">{p.rent}<span className="text-sm font-medium text-outline">/mo</span></p>
              <p className="text-xs text-outline-variant font-bold uppercase tracking-widest mt-1">Rent Amount</p>
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-surface-container-low rounded-xl">
            <div className="flex items-center space-x-3">
              <span className="material-symbols-outlined text-outline">{p.tenantCount === 1 ? 'person' : 'group'}</span>
              <span className="text-sm font-semibold text-on-surface">{p.tenantLabel}</span>
            </div>
            <div className="flex -space-x-2">
              {p.avatars.map((a, i) =>
                a.type === 'img' ? (
                  <img key={i} className="w-8 h-8 rounded-full border-2 border-white object-cover" alt="Tenant" src={a.src} />
                ) : (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-surface-container-highest flex items-center justify-center text-[10px] font-bold text-primary">{a.text}</div>
                ),
              )}
            </div>
          </div>
          <div className="flex space-x-3">
            <button className="flex-1 py-3 bg-surface-container-high text-on-secondary-container font-bold rounded-lg text-sm transition-all hover:bg-secondary-fixed">Manage Tenants</button>
            <button className="px-5 py-3 text-primary font-bold rounded-lg text-sm hover:bg-surface-container transition-all">Edit</button>
          </div>
        </div>
      ))}
      {/* Add Property Placeholder */}
      <div className="border-2 border-dashed border-outline-variant/30 rounded-[1.5rem] flex flex-col items-center justify-center p-8 space-y-4 hover:border-primary/40 transition-colors group cursor-pointer">
        <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-outline group-hover:bg-primary-fixed transition-colors">
          <span className="material-symbols-outlined text-4xl">add</span>
        </div>
        <div className="text-center">
          <p className="font-bold text-on-surface">Expand Portfolio</p>
          <p className="text-xs text-outline font-medium">Click here to register a new property</p>
        </div>
      </div>
    </div>
  );
}

function TenantManagement() {
  const [lateFeeMode, setLateFeeMode] = useState<'fixed' | 'percentage'>('fixed');

  return (
    <section className="bg-surface-container-low rounded-[2rem] p-10 border border-white/50">
      <div className="flex justify-between items-center mb-10">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 btn-primary-gradient rounded-full flex items-center justify-center text-white shadow-md">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>person_search</span>
          </div>
          <div>
            <h3 className="font-headline text-2xl font-extrabold text-on-surface">Manage Tenants</h3>
            <p className="text-sm font-medium text-on-surface-variant">Editing details for 123 Oak Street, Apt 4B</p>
          </div>
        </div>
        <button className="p-2 text-outline hover:text-primary transition-colors">
          <span className="material-symbols-outlined">more_vert</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-10 gap-x-12">
        {/* Tenant Name */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-outline">Tenant Name</label>
          <div className="flex items-center space-x-4 bg-white p-4 rounded-xl shadow-sm">
            <img className="w-10 h-10 rounded-full object-cover" alt="Alex Sterling" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDtntuSnJqX_U6olzk1AlAY7sWjObDspQFPyAmhrh_fA1WIoKHIH5DwVgLnm1CxlDfczbEGLRfeqnKgsXkkDFz3B5wqI2-c5AvgQxE1b2SLi-HqofFtleEz9Dl9EfuvKgAXDmVlMvhsDzAa0tXv2bv7VlXlkC9_T_BAYagWhniRzR55V-3iyz5_jl932JFumwsZkj8ll1mY0qIkOiJapUSb4Q-q8YAbjVYl7ioSayLABijIZ_WejB2w5btOzkr4cqfXwEB-OmQDPEu7" />
            <div>
              <p className="font-bold text-on-surface">Alex Sterling</p>
              <p className="text-xs text-primary font-medium">Lease expires: Dec 2024</p>
            </div>
          </div>
        </div>

        {/* Rent Amount */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-outline">Rent Amount</label>
          <div className="relative group">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary font-bold">$</div>
            <input className="w-full bg-white border-none rounded-xl py-4 pl-8 pr-4 font-bold text-on-surface shadow-sm focus:ring-2 focus:ring-primary/20 transition-all" type="text" defaultValue="1,500.00" />
            <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-primary-fixed group-focus-within:bg-primary transition-colors" />
          </div>
        </div>

        {/* Due Day */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-outline">Due Day</label>
          <div className="bg-white p-4 rounded-xl shadow-sm flex items-center justify-between">
            <span className="font-bold text-on-surface">15th of every month</span>
            <span className="material-symbols-outlined text-outline">calendar_today</span>
          </div>
        </div>

        {/* Grace Period */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-outline">Grace Period</label>
          <div className="flex items-center space-x-3">
            <input className="w-20 bg-white border-none rounded-xl py-4 px-4 font-bold text-on-surface text-center shadow-sm focus:ring-2 focus:ring-primary/20 transition-all" type="number" defaultValue={5} />
            <span className="font-semibold text-on-surface-variant">Days</span>
          </div>
        </div>

        {/* Late Fee Config */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-outline">Late Fee Config</label>
          <div className="flex items-center bg-surface-container rounded-xl p-1">
            <button
              onClick={() => setLateFeeMode('fixed')}
              className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all ${lateFeeMode === 'fixed' ? 'bg-white shadow-sm text-primary' : 'text-outline hover:text-on-surface'}`}
            >
              Fixed $50.00
            </button>
            <button
              onClick={() => setLateFeeMode('percentage')}
              className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all ${lateFeeMode === 'percentage' ? 'bg-white shadow-sm text-primary' : 'text-outline hover:text-on-surface'}`}
            >
              Percentage 5%
            </button>
          </div>
        </div>

        {/* Liquidity Tracker / Waive Late Fee */}
        <div className="bg-tertiary-container/10 p-6 rounded-2xl border border-tertiary-container/20 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-tertiary-container rounded-lg text-white">
              <span className="material-symbols-outlined">warning</span>
            </div>
            <span className="text-[10px] font-black uppercase text-tertiary-container tracking-tighter">Action Required</span>
          </div>
          <div>
            <p className="text-sm font-bold text-on-tertiary-fixed-variant mb-4">Late fee pending for previous cycle.</p>
            <button className="w-full py-3 bg-tertiary-container text-white font-bold rounded-lg text-sm hover:bg-tertiary transition-all shadow-lg shadow-tertiary/20">
              Waive Late Fee
            </button>
          </div>
        </div>
      </div>

      {/* Save Actions */}
      <div className="mt-12 flex justify-end space-x-4">
        <button className="px-8 py-3 text-outline font-bold hover:text-on-surface transition-colors">Discard Changes</button>
        <button className="px-10 py-3 btn-primary-gradient text-white font-bold rounded-lg shadow-lg shadow-primary/20 hover:scale-[1.02] transition-all">Save Changes</button>
      </div>
    </section>
  );
}

function PropertiesFooter() {
  return (
    <footer className="ml-64 py-8 px-12 bg-background border-t border-outline-variant/15 flex flex-col md:flex-row justify-between items-center">
      <p className="text-xs uppercase tracking-widest text-outline">&copy; 2025 RentFlow Editorial Management. All rights reserved.</p>
      <div className="flex space-x-8 mt-4 md:mt-0">
        <a className="text-xs uppercase tracking-widest text-outline hover:text-primary transition-colors" href="#">Privacy Policy</a>
        <a className="text-xs uppercase tracking-widest text-outline hover:text-primary transition-colors" href="#">Terms of Service</a>
        <a className="text-xs uppercase tracking-widest text-outline hover:text-primary transition-colors" href="#">Cookie Settings</a>
      </div>
    </footer>
  );
}
