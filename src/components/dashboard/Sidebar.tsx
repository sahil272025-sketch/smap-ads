import React from 'react';
import {
  Home,
  SquarePlus,
  Play,
  Wallet,
  User,
  Headphones,
  Settings,
  LogOut,
  ArrowRight,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SmapBrandLogo, MegaphoneArtwork } from './DashboardArtwork';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onViewPlans?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  mobileOpen = false,
  onCloseMobile,
  onViewPlans,
}) => {
  const { user, logout } = useAuth();

  const displayName = user?.name || 'Sahil Gupta';

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <Home className="h-[18px] w-[18px]" strokeWidth={2.2} /> },
    { id: 'create-ad', label: 'Create Ads', icon: <SquarePlus className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
    { id: 'my-campaigns', label: 'My Ads', icon: <Play className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
    { id: 'wallet', label: 'Wallet', icon: <Wallet className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
    { id: 'profile', label: 'Profile', icon: <User className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
    { id: 'support', label: 'Support', icon: <Headphones className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-[18px] w-[18px]" strokeWidth={1.9} /> },
  ];

  const handleItemClick = (id: string) => {
    setCurrentTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  const handleLogout = () => {
    if (onCloseMobile) onCloseMobile();
    logout();
  };

  const content = (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[#040308] text-white">
      {/* Top purple ambient radial glow */}
      <div
        className="pointer-events-none absolute -top-14 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full opacity-45 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(139,61,255,0.65) 0%, rgba(76,29,149,0.18) 55%, transparent 80%)' }}
      />

      {/* Bottom sweeping purple neon wave matching screenshot */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-44 overflow-hidden">
        <svg viewBox="0 0 240 160" fill="none" className="h-full w-full" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="sidebarWave1" x1="0" y1="160" x2="220" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7E22CE" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#9333EA" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#040308" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="sidebarWave2" x1="0" y1="160" x2="240" y2="55" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C084FC" stopOpacity="0.7" />
              <stop offset="55%" stopColor="#6D28D9" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#040308" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 160V90C55 78 135 55 240 18V160H0Z" fill="url(#sidebarWave1)" />
          <path d="M0 160V126C65 110 140 82 240 52V160H0Z" fill="url(#sidebarWave2)" />
          <path d="M0 126C65 110 140 82 240 52" stroke="#D8B4FE" strokeWidth="1.2" opacity="0.45" />
        </svg>
      </div>

      {/* Main Scrollable Sidebar Body */}
      <div className="relative z-10 flex h-full flex-col justify-between overflow-y-auto px-3.5 pb-4 pt-5">
        {/* Top Section: Brand + Nav */}
        <div className="space-y-5">
          {/* Brand Lockup */}
          <div className="relative flex flex-col items-center justify-center px-2 pt-1 text-center">
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden absolute right-0 top-0 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            )}

            <button
              onClick={() => handleItemClick('dashboard')}
              className="group flex flex-col items-center gap-1 focus:outline-none"
            >
              <SmapBrandLogo className="h-12 w-14 transition-transform duration-200 group-hover:scale-105" />
              <span className="text-[26px] font-extrabold tracking-tight text-white leading-none mt-1">
                SMAP
              </span>
              <span className="text-[12px] font-medium text-zinc-300/90 leading-tight mt-0.5">
                Ads Platform
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1.5 pt-1" aria-label="Sidebar Navigation">
            {navItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item.id)}
                  className={`w-full flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-[14px] transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? 'smap-purple-btn border border-purple-400/50 font-semibold text-white'
                      : 'font-medium text-zinc-200/90 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-zinc-300'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-[14px] font-medium text-zinc-200/90 hover:bg-red-500/10 hover:text-red-300 transition-all duration-150 whitespace-nowrap"
            >
              <LogOut className="h-[18px] w-[18px] text-zinc-300" strokeWidth={1.9} />
              <span>Logout</span>
            </button>

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleItemClick('admin')}
                className={`w-full flex items-center gap-3.5 rounded-xl px-4 py-2 text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                  currentTab === 'admin'
                    ? 'bg-amber-600/90 text-white shadow-md'
                    : 'text-amber-400/90 hover:bg-amber-500/10 hover:text-amber-300'
                }`}
              >
                <ShieldCheck className="h-[17px] w-[17px]" strokeWidth={1.9} />
                <span>Admin Panel</span>
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Section: Promo Card + User Online Card */}
        <div className="space-y-3 pt-5">
          {/* Grow Your Business with SMAP Card */}
          <div className="relative overflow-hidden rounded-2xl border border-purple-500/25 bg-[#080612]/95 px-3.5 pb-4 pt-3 text-center shadow-[0_0_25px_rgba(109,40,217,0.2)]">
            <div
              className="pointer-events-none absolute top-0 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full blur-2xl opacity-55"
              style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.75) 0%, transparent 72%)' }}
            />
            <div className="relative flex justify-center">
              <MegaphoneArtwork className="h-24 w-32" showRays={false} uid="sidebar" />
            </div>
            <h4 className="relative mt-0.5 text-[14px] font-bold leading-snug text-white">
              Grow Your
              <br />
              Business
              <br />
              with SMAP
            </h4>
            <button
              type="button"
              onClick={() => {
                if (onViewPlans) onViewPlans();
                else handleItemClick('create-ad');
              }}
              className="smap-purple-btn relative mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold text-white transition-all active:scale-95 whitespace-nowrap"
            >
              <span>Create Ad</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bottom User Status Card */}
          <button
            type="button"
            onClick={() => handleItemClick('profile')}
            className="w-full flex items-center gap-3 rounded-2xl border border-white/[0.12] bg-[#0B0914]/90 px-3 py-2.5 text-left backdrop-blur-sm hover:border-purple-500/40 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-purple-500/70 to-indigo-900/80 ring-1 ring-purple-400/50">
              {user?.profile_picture ? (
                <img
                  src={user.profile_picture}
                  alt={displayName}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User className="h-5 w-5 text-purple-100" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-white leading-tight">
                {displayName}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Online</span>
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[224px] shrink-0 border-r border-white/[0.08] bg-[#040308] h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 w-[256px] max-w-[82vw] border-r border-white/[0.1] bg-[#040308] shadow-2xl z-50">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
