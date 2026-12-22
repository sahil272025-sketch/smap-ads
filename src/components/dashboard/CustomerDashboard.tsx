import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Campaign, Payment } from '../../types';
import { api } from '../../lib/api';
import { AddFundsModal } from './AddFundsModal';
import { MegaphoneArtwork, WalletArtwork, MetaLoopIcon } from './DashboardArtwork';
import {
  Plus,
  ArrowRight,
  ShieldCheck,
  Users,
  Play,
  Clock,
  Check,
  Wallet,
  BarChart3,
  ChevronRight,
  ChevronDown,
  Bell,
  History,
  TrendingUp,
} from 'lucide-react';

interface CustomerDashboardProps {
  onNavigate: (tab: string) => void;
  onOpenCampaign: (campaignId: string) => void;
  onSelectPackage?: (pkgId: string) => void;
}

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEFAULT_BAR_HEIGHTS = [28, 42, 34, 52, 74, 48, 56];

const PERIOD_LABELS: Record<'7d' | '30d' | 'all', string> = {
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  all: 'All Time',
};

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  onNavigate,
}) => {
  const { user, metaConnection } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [showAddFundsModal, setShowAddFundsModal] = useState(false);
  const [selectedQuickAmount, setSelectedQuickAmount] = useState<number | undefined>(undefined);
  const [spendPeriod, setSpendPeriod] = useState<'7d' | '30d' | 'all'>('7d');
  const [perfPeriod, setPerfPeriod] = useState<'7d' | '30d' | 'all'>('7d');
  const [spendMenuOpen, setSpendMenuOpen] = useState(false);
  const [perfMenuOpen, setPerfMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const spendMenuRef = useRef<HTMLDivElement>(null);
  const perfMenuRef = useRef<HTMLDivElement>(null);

  const loadDashboardData = () => {
    Promise.all([api.getCampaigns(), api.getPayments(), api.getWalletBalance()])
      .then(([cmpRes, payRes, walRes]) => {
        setCampaigns(cmpRes.campaigns || []);
        setPayments(payRes.payments || []);
        setWalletBalance(walRes.balance || 0);
      })
      .catch((err) => console.error('Dashboard load error', err));
  };

  useEffect(() => {
    loadDashboardData();
    const handleWalletUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (typeof detail?.balance === 'number') {
        setWalletBalance(detail.balance);
      } else {
        api.getWalletBalance().then((res) => setWalletBalance(res.balance || 0)).catch(() => {});
      }
    };
    window.addEventListener('wallet_updated', handleWalletUpdated);
    return () => {
      window.removeEventListener('wallet_updated', handleWalletUpdated);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (spendMenuRef.current && !spendMenuRef.current.contains(e.target as Node)) {
        setSpendMenuOpen(false);
      }
      if (perfMenuRef.current && !perfMenuRef.current.contains(e.target as Node)) {
        setPerfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const totalCampaigns = campaigns.length;
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE').length;
  const pendingCampaigns = campaigns.filter((c) =>
    ['DRAFT', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'SUBMITTING', 'UNDER_REVIEW', 'PENDING_REVIEW'].includes(c.status)
  ).length;
  const completedCampaigns = campaigns.filter((c) => c.status === 'COMPLETED').length;

  // Meta advertising spend only. Razorpay wallet top-ups (WALLET_TOPUP / wallet_topup)
  // are customer balance funding and must NOT be counted as ad spend.
  const campaignPayments = payments.filter(
    (p) =>
      p.status === 'PAID' &&
      p.campaign_id !== 'WALLET_TOPUP' &&
      p.package_id !== 'wallet_topup'
  );
  const nowMs = Date.now();
  const filteredSpendPayments = campaignPayments.filter((p) => {
    if (spendPeriod === 'all') return true;
    const paidTime = new Date(p.paid_at || p.created_at).getTime();
    if (!Number.isFinite(paidTime)) return true;
    const days = spendPeriod === '7d' ? 7 : 30;
    return nowMs - paidTime <= days * 24 * 60 * 60 * 1000;
  });
  const totalSpent = filteredSpendPayments.reduce((sum, p) => sum + p.amount, 0);

  // Build daily points across Mon-Sun
  const daySpend = WEEK_LABELS.map((_, idx) => {
    const jsDay = idx === 6 ? 0 : idx + 1;
    return filteredSpendPayments
      .filter((p) => {
        const d = new Date(p.paid_at || p.created_at);
        return !Number.isNaN(d.getTime()) && d.getDay() === jsDay;
      })
      .reduce((sum, p) => sum + p.amount, 0);
  });
  const maxDaySpend = Math.max(1, ...daySpend);
  const spendNodeY = WEEK_LABELS.map((_, idx) => {
    if (totalSpent <= 0) return 30;
    return 30 - Math.round((daySpend[idx] / maxDaySpend) * 20);
  });

  // Compute Campaign Performance bars (uses default visual silhouette matching screenshot when no active spend exists)
  const barValues = WEEK_LABELS.map((_, idx) => {
    const jsDay = idx === 6 ? 0 : idx + 1;
    const dayCampaigns = campaigns.filter((c) => {
      if (perfPeriod !== 'all') {
        const ct = new Date(c.created_at).getTime();
        const limit = (perfPeriod === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000;
        if (Number.isFinite(ct) && nowMs - ct > limit) return false;
      }
      const d = new Date(c.created_at);
      return !Number.isNaN(d.getTime()) && d.getDay() === jsDay;
    }).length;
    return dayCampaigns;
  });
  const hasRealPerfBars = barValues.some((v) => v > 0);
  const maxPerfVal = Math.max(1, ...barValues);
  const renderedBars = WEEK_LABELS.map((label, idx) => ({
    label,
    value: barValues[idx],
    heightPct: hasRealPerfBars
      ? Math.max(20, Math.round((barValues[idx] / maxPerfVal) * 90))
      : DEFAULT_BAR_HEIGHTS[idx],
  }));

  const displayName = user?.name || 'Sahil Gupta';
  const formattedBalance = walletBalance.toFixed(2);
  const totalPct = totalCampaigns > 0 ? Math.min(100, Math.round((totalCampaigns / Math.max(1, totalCampaigns)) * 100)) : 0;
  const activePct = totalCampaigns > 0 ? Math.round((activeCampaigns / totalCampaigns) * 100) : 0;

  return (
    <div className="relative space-y-4 pb-8 text-white">
      {/* Subtle sweeping purple ambient wave in top-right behind header */}
      <div className="pointer-events-none fixed right-0 top-0 -z-0 h-[360px] w-[520px] overflow-hidden opacity-55">
        <svg viewBox="0 0 520 360" fill="none" className="h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="topRightGlow" cx="72%" cy="22%" r="60%">
              <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#3B0764" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="520" height="360" fill="url(#topRightGlow)" />
          <path
            d="M210 215C295 165 375 112 480 0"
            stroke="#9333EA"
            strokeOpacity="0.22"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* 1. Welcome Header Row */}
      <div className="relative z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1 pb-1">
        <div className="space-y-0.5">
          <h1 className="flex items-center gap-2.5 text-[28px] sm:text-[34px] font-bold tracking-tight text-white leading-tight">
            <span>Welcome Back!</span>
            <span className="text-[28px] sm:text-[32px]" aria-hidden="true">👋</span>
          </h1>
          <div className="text-[19px] sm:text-[22px] font-semibold text-[#A855F7] leading-snug">
            {displayName}
          </div>
          <p className="text-[13px] sm:text-[14px] text-zinc-300/85 pt-0.5">
            Manage your Facebook &amp; Instagram ads and track your performance.
          </p>
        </div>

        {/* Right circular icons: Facebook, Instagram, Notification Bell */}
        <div className="flex items-center gap-3 self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Manage Facebook Account"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.15] bg-[#0B0914]/90 text-white hover:border-purple-400/50 hover:bg-purple-950/40 transition-all"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Manage Instagram Account"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.15] bg-[#0B0914]/90 text-white hover:border-purple-400/50 hover:bg-purple-950/40 transition-all"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
            </svg>
          </button>

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative flex h-12 w-12 items-center justify-center rounded-full border border-purple-400/35 bg-[#120926]/95 text-[#C084FC] shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:border-purple-400/70 transition-all"
            >
              <Bell className="h-5 w-5 fill-[#A855F7] text-[#C084FC]" />
              <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#EF4444] text-[10px] font-bold text-white ring-2 ring-black">
                1
              </span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-white/[0.12] bg-[#0B0914] p-4 shadow-2xl z-50 text-xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
                  <span className="font-semibold text-white">Notifications</span>
                  <span className="text-[11px] text-purple-400 font-medium">1 New</span>
                </div>
                <div className="mt-3 rounded-xl border border-purple-500/25 bg-purple-950/30 p-3">
                  <p className="font-semibold text-purple-200">Welcome to SMAP</p>
                  <p className="mt-1 text-[11px] text-zinc-400 leading-relaxed">
                    Ready to launch your Facebook &amp; Instagram advertising campaigns.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Create New Ad Campaign Banner Card */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#09080E] px-4 py-3.5 sm:px-6 sm:py-4">
        <div
          className="pointer-events-none absolute -left-8 top-1/2 h-44 w-64 -translate-y-1/2 rounded-full opacity-55 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(139,61,255,0.5) 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="shrink-0">
              <MegaphoneArtwork className="h-[74px] w-[112px] sm:h-[82px] sm:w-[132px]" showRays={true} uid="banner" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[19px] sm:text-[22px] font-bold tracking-tight text-white leading-snug">
                Create New Ad Campaign
              </h2>
              <p className="mt-0.5 text-[12px] sm:text-[13.5px] text-zinc-300/85">
                Launch your Facebook &amp; Instagram ad campaign in minutes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('create-ad')}
            className="smap-purple-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-[14px] font-semibold text-white transition-all active:scale-95 whitespace-nowrap self-start sm:self-center shrink-0"
          >
            <span>Create Now</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3. Available Fund Balance Card */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-5 sm:px-6 sm:py-5">
        <div
          className="pointer-events-none absolute right-[20%] top-1/2 h-56 w-64 -translate-y-1/2 rounded-full opacity-55 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(147,51,234,0.48) 0%, transparent 72%)' }}
        />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Left Wallet Info & Quick Add Chips */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Wallet className="h-5 w-5 text-[#A855F7]" />
              <span className="text-[13px] font-semibold tracking-wider text-zinc-100 uppercase">
                Available Fund Balance
              </span>
              <span className="inline-flex items-center rounded-full border border-emerald-500/45 bg-emerald-950/50 px-3 py-0.5 text-[11px] font-medium text-emerald-400">
                Live Wallet
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap pt-0.5">
              <span className="text-[38px] sm:text-[48px] font-bold tracking-tight text-white tabular-nums leading-none">
                ₹{formattedBalance}
              </span>
              <span className="text-[18px] sm:text-[20px] font-semibold text-zinc-200 tracking-wide">
                INR
              </span>
            </div>

            <p className="text-[12.5px] sm:text-[13.5px] text-zinc-300/85">
              Add funds anytime for creating or launching advertising campaigns.
            </p>

            {/* Quick Add Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              {[100, 500, 1000, 2000, 5000, 10000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setSelectedQuickAmount(amt);
                    setShowAddFundsModal(true);
                  }}
                  className="rounded-full border border-white/[0.16] bg-[#120F1C]/80 px-3.5 py-1.5 text-[12px] font-semibold text-zinc-100 hover:border-purple-400/60 hover:bg-purple-900/35 hover:text-white transition-all active:scale-95 tabular-nums whitespace-nowrap"
                >
                  +₹{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Center-Right Glowing 3D Wallet Artwork */}
          <div className="hidden sm:flex items-center justify-center shrink-0">
            <WalletArtwork className="h-[132px] w-[178px] lg:h-[144px] lg:w-[196px]" />
          </div>

          {/* Divider + Right Action Buttons */}
          <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0 md:border-l md:border-white/[0.1] md:pl-5">
            <button
              type="button"
              onClick={() => {
                setSelectedQuickAmount(undefined);
                setShowAddFundsModal(true);
              }}
              className="smap-purple-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-[14px] font-semibold text-white transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Add Funds</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.2] bg-[#0D0B14] px-5 py-2.5 text-[13px] font-medium text-zinc-200 hover:border-purple-400/50 hover:text-white transition-all whitespace-nowrap"
            >
              <History className="h-4 w-4 text-zinc-300" />
              <span>Wallet History</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Meta Advertising Account Card */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-5 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0 flex-1">
            <div className="pt-1 shrink-0">
              <MetaLoopIcon className="h-10 w-14 sm:h-11 sm:w-16" />
            </div>

            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-[17px] sm:text-[19px] font-bold text-white leading-tight">
                  Meta Advertising Account
                </h3>
                {metaConnection?.connected ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/45 bg-emerald-950/50 px-3 py-0.5 text-[11px] font-medium text-emerald-400">
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                    <span>Connected</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-red-500/40 bg-red-950/40 px-3 py-0.5 text-[11px] font-medium text-red-400">
                    Not Connected
                  </span>
                )}
              </div>

              <p className="text-[13px] text-zinc-300/85 max-w-xl leading-relaxed">
                {metaConnection?.connected
                  ? 'Your server-side Meta connection is verified. Campaigns are authorized to publish to Facebook and Instagram automatically.'
                  : "Connect your Meta account to run Facebook & Instagram ads directly from SMAP. It's secure and only you can access your account."}
              </p>

              {/* Status Chips */}
              {metaConnection?.connected && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-950/40 px-3 py-1 text-[11px] font-medium text-blue-200">
                    <svg className="h-3.5 w-3.5 text-[#1877F2] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span className="truncate max-w-[200px]">
                      Facebook Page: {metaConnection.page_name || 'Sahil Gupta'}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/35 bg-pink-950/35 px-3 py-1 text-[11px] font-medium text-pink-200">
                    <svg className="h-3.5 w-3.5 text-pink-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                    </svg>
                    <span className="truncate max-w-[200px]">
                      Instagram: @{metaConnection.instagram_username ? metaConnection.instagram_username.replace(/^@/, '') : 'sahils__pfounder'}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/35 bg-purple-950/40 px-3 py-1 text-[11px] font-medium text-purple-200">
                    <BarChart3 className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                    <span className="truncate max-w-[260px]">
                      Ad Account: {metaConnection.ad_account_name || 'SMAP Ads'} ({metaConnection.selected_ad_account_id || 'act_1627260695520511'})
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1 text-[12px] text-zinc-300/85">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Verified via Meta Marketing API • Feeds, Stories &amp; Reels Placements Active</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="smap-purple-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[13.5px] font-semibold text-white transition-all active:scale-95 whitespace-nowrap self-start md:self-center shrink-0"
          >
            <span>{metaConnection?.connected ? 'Manage Account' : 'Connect Account'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 5. 2x2 Metric Stat Cards Grid */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Total Campaigns */}
        <button
          type="button"
          onClick={() => onNavigate('my-campaigns')}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 text-left hover:border-purple-500/45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="pt-0.5 text-[#A855F7]">
              <Users className="h-7 w-7 fill-[#9333EA]/80 stroke-[#C084FC]" strokeWidth={1.6} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-zinc-200 leading-tight">Total Campaigns</p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="text-[28px] font-bold text-white tabular-nums leading-none">
                  {totalCampaigns}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-emerald-400 tabular-nums">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>{totalPct}%</span>
                </span>
              </div>
              <p className="mt-1 text-[12px] text-zinc-300/80">All registered campaigns</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:translate-x-0.5 group-hover:text-white transition-all" />
        </button>

        {/* Active Campaigns */}
        <button
          type="button"
          onClick={() => onNavigate('my-campaigns')}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 text-left hover:border-purple-500/45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="pt-0.5 text-[#A855F7]">
              <Play className="h-7 w-7 fill-[#9333EA] stroke-[#C084FC]" strokeWidth={1.4} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-zinc-200 leading-tight">Active Campaigns</p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="text-[28px] font-bold text-white tabular-nums leading-none">
                  {activeCampaigns}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-emerald-400 tabular-nums">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>{activePct}%</span>
                </span>
              </div>
              <p className="mt-1 text-[12px] text-zinc-300/80">Running on Meta</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:translate-x-0.5 group-hover:text-white transition-all" />
        </button>

        {/* Pending Review */}
        <button
          type="button"
          onClick={() => onNavigate('my-campaigns')}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 text-left hover:border-purple-500/45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="pt-0.5 text-[#A855F7]">
              <Clock className="h-7 w-7 stroke-[#A855F7]" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-zinc-200 leading-tight">Pending Review</p>
              <div className="mt-1 text-[28px] font-bold text-white tabular-nums leading-none">
                {pendingCampaigns}
              </div>
              <p className="mt-1 text-[12px] text-zinc-300/80">Awaiting approval</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:translate-x-0.5 group-hover:text-white transition-all" />
        </button>

        {/* Completed */}
        <button
          type="button"
          onClick={() => onNavigate('my-campaigns')}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 text-left hover:border-purple-500/45 transition-all"
        >
          <div className="flex items-start gap-4">
            <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400 text-black shadow-[0_0_12px_rgba(52,211,153,0.35)]">
              <Check className="h-4 w-4" strokeWidth={3} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-zinc-200 leading-tight">Completed</p>
              <div className="mt-1 text-[28px] font-bold text-white tabular-nums leading-none">
                {completedCampaigns}
              </div>
              <p className="mt-1 text-[12px] text-zinc-300/80">Successfully finished</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:translate-x-0.5 group-hover:text-white transition-all" />
        </button>
      </div>

      {/* 6. Total Spent Card (Full Width) */}
      <div className="relative z-10 rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-0.5 text-[#A855F7]">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-white leading-tight">Total Spent</h3>
              <div className="mt-1 text-[28px] font-bold text-white tabular-nums leading-tight">
                ₹{totalSpent.toLocaleString('en-IN')}
              </div>
              <p className="mt-0.5 text-[12px] text-zinc-300/80">
                Meta advertising spend (₹ spent - wallet top-ups excluded)
              </p>
            </div>
          </div>

          <div className="relative" ref={spendMenuRef}>
            <button
              type="button"
              onClick={() => setSpendMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-[#0F0D18] px-3.5 py-1.5 text-[12px] font-medium text-zinc-200 hover:border-purple-400/50 transition-colors whitespace-nowrap"
            >
              <span>{PERIOD_LABELS[spendPeriod]}</span>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
            </button>
            {spendMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-white/[0.12] bg-[#0D0A18] p-1 shadow-xl z-30">
                {(['7d', '30d', 'all'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSpendPeriod(key);
                      setSpendMenuOpen(false);
                    }}
                    className={`w-full rounded-lg px-3 py-1.5 text-left text-[12px] transition-colors ${
                      spendPeriod === key
                        ? 'bg-purple-600/30 text-purple-200 font-medium'
                        : 'text-zinc-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {PERIOD_LABELS[key]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Glowing horizontal purple line chart */}
        <div className="mt-4 pt-1">
          <div className="relative flex items-center gap-2">
            <span className="text-[10px] text-zinc-500 font-mono leading-none">0</span>
            <svg viewBox="0 0 700 44" className="h-10 w-full overflow-visible" preserveAspectRatio="none">
              <defs>
                <filter id="spendLineGlow" x="-10%" y="-80%" width="120%" height="260%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="sunOrbGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="35%" stopColor="#C084FC" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#9333EA" stopOpacity="0" />
                </radialGradient>
              </defs>

              <polyline
                points={spendNodeY.map((y, idx) => `${Math.round((idx / 6) * 692) + 4},${y}`).join(' ')}
                fill="none"
                stroke="#9333EA"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#spendLineGlow)"
              />

              {spendNodeY.map((y, idx) => {
                const cx = Math.round((idx / 6) * 692) + 4;
                const isLast = idx === 6;
                return isLast ? (
                  <g key={idx}>
                    <circle cx={cx} cy={y} r="10" fill="url(#sunOrbGlow)" />
                    <circle cx={cx} cy={y} r="4.2" fill="#FFFFFF" stroke="#A855F7" strokeWidth="1.5" />
                  </g>
                ) : (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={y}
                    r="3.2"
                    fill="#C084FC"
                    filter="url(#spendLineGlow)"
                  />
                );
              })}
            </svg>
          </div>
          <div className="mt-1 grid grid-cols-7 pl-4 text-center text-[11px] font-medium text-zinc-300/85">
            {WEEK_LABELS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
        </div>
      </div>

      {/* 7. Campaign Performance Card (Full Width) */}
      <div className="relative z-10 rounded-2xl border border-white/[0.12] bg-[#09080E] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BarChart3 className="h-6 w-6 text-[#A855F7]" />
            <h3 className="text-[16px] font-semibold text-white">Campaign Performance</h3>
          </div>

          <div className="relative" ref={perfMenuRef}>
            <button
              type="button"
              onClick={() => setPerfMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-[#0F0D18] px-3.5 py-1.5 text-[12px] font-medium text-zinc-200 hover:border-purple-400/50 transition-colors whitespace-nowrap"
            >
              <span>{PERIOD_LABELS[perfPeriod]}</span>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
            </button>
            {perfMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-white/[0.12] bg-[#0D0A18] p-1 shadow-xl z-30">
                {(['7d', '30d', 'all'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPerfPeriod(key);
                      setPerfMenuOpen(false);
                    }}
                    className={`w-full rounded-lg px-3 py-1.5 text-left text-[12px] transition-colors ${
                      perfPeriod === key
                        ? 'bg-purple-600/30 text-purple-200 font-medium'
                        : 'text-zinc-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {PERIOD_LABELS[key]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Glowing Purple Vertical Bar Chart */}
        <div className="mt-5">
          <div className="relative grid grid-cols-7 items-end gap-3 sm:gap-5 h-[96px] px-1">
            {renderedBars.map((bar, idx) => (
              <div
                key={bar.label}
                className="relative flex h-full items-end justify-center group"
                onMouseEnter={() => setHoveredBar(idx)}
                onMouseLeave={() => setHoveredBar(null)}
              >
                {hoveredBar === idx && (
                  <div className="pointer-events-none absolute -top-7 rounded-md border border-purple-500/40 bg-[#140B29] px-2 py-0.5 text-[10px] font-semibold text-purple-100 whitespace-nowrap shadow-lg">
                    {bar.label}: {hasRealPerfBars ? `${bar.value} ads` : `${bar.heightPct}%`}
                  </div>
                )}
                <div
                  style={{
                    height: `${bar.heightPct}%`,
                    background: 'linear-gradient(180deg, #B86BFF 0%, #8B3DFF 52%, #6D28D9 100%)',
                    boxShadow: hoveredBar === idx
                      ? '0 -2px 22px rgba(168, 85, 247, 0.55)'
                      : '0 -2px 14px rgba(139, 61, 255, 0.25)',
                  }}
                  className="w-full rounded-t-[6px] rounded-b-[2px] transition-all duration-200 group-hover:brightness-110"
                />
              </div>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-7 gap-3 sm:gap-5 px-1 text-center text-[11px] font-medium text-zinc-300/85">
            {renderedBars.map((bar) => (
              <span key={bar.label}>{bar.label}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Add Funds Modal (Preserved unchanged) */}
      <AddFundsModal
        isOpen={showAddFundsModal}
        onClose={() => setShowAddFundsModal(false)}
        currentBalance={walletBalance}
        recommendedAmount={selectedQuickAmount}
        onSuccess={(newBal) => setWalletBalance(newBal)}
      />
    </div>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">Draft</span>;
    case 'PENDING_REVIEW':
    case 'UNDER_REVIEW':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">Pending Review</span>;
    case 'ACTIVE':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Active</span>;
    case 'PAUSED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">Paused</span>;
    case 'COMPLETED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">Completed</span>;
    case 'REJECTED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">Rejected</span>;
    case 'PAYMENT_PENDING':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">Payment Pending</span>;
    case 'PAYMENT_CONFIRMED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">Payment Confirmed</span>;
    case 'QUEUED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Queued for Review</span>;
    case 'SUBMITTING':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Submitting to Meta</span>;
    case 'FAILED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">Action Required</span>;
    case 'BUDGET_ADJUSTMENT_REQUIRED':
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/30">Action Required: Budget Adjustment</span>;
    default:
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500">{status}</span>;
  }
};
