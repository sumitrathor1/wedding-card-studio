"use client";

import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  Car,
  CheckSquare,
  Crown,
  FileSpreadsheet,
  Globe,
  Heart,
  Home,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Music2,
  Palette,
  Receipt,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useState } from "react";
import { AuthenticatedUser } from "@/lib/auth/session";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  module?: string;
  superAdminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Wedding Profile", href: "/dashboard/profile", icon: Heart, module: "website" },
  { label: "Guest Management", href: "/dashboard/guests", icon: Users, module: "guests" },
  { label: "Invitation Studio", href: "/dashboard/invitations", icon: Sparkles, module: "invitations" },
  { label: "Events & Functions", href: "/dashboard/events", icon: CalendarDays, module: "events" },
  { label: "Barat Management", href: "/dashboard/barat", icon: Crown, module: "barat" },
  { label: "Vendor Management", href: "/dashboard/vendors", icon: Briefcase, module: "vendors" },
  { label: "Decoration & Lighting", href: "/dashboard/decor-lighting", icon: Palette, module: "dj_lighting_decor" },
  { label: "DJ & Entertainment", href: "/dashboard/dj", icon: Music2, module: "dj_lighting_decor" },
  { label: "Catering & Food", href: "/dashboard/catering", icon: UtensilsCrossed, module: "catering" },
  { label: "Venue & Garden", href: "/dashboard/venue", icon: Building2, module: "venue" },
  { label: "Photography & Video", href: "/dashboard/photography", icon: Camera, module: "photography" },
  { label: "Travel & Stay", href: "/dashboard/travel", icon: Car, module: "travel" },
  { label: "Shopping & Purchases", href: "/dashboard/shopping", icon: ShoppingBag, module: "expenses" },
  { label: "Budget & Expenses", href: "/dashboard/finance", icon: IndianRupee, module: "expenses" },
  { label: "Bills & Payments", href: "/dashboard/bills", icon: Receipt, module: "expenses" },
  { label: "Tasks & Checklist", href: "/dashboard/tasks", icon: CheckSquare, module: "tasks" },
  { label: "RSVP Management", href: "/dashboard/rsvp", icon: MessageSquareHeart, module: "rsvp" },
  { label: "Reports", href: "/dashboard/reports", icon: FileSpreadsheet, module: "reports" },
  { label: "Website Content", href: "/dashboard/website", icon: Globe, module: "website" },
  { label: "Admin Management", href: "/dashboard/admins", icon: Shield, superAdminOnly: true },
  { label: "Settings & Logs", href: "/dashboard/settings", icon: Settings },
];

export function DashboardShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (user.role === "SUPER_ADMIN") return true;
    if (item.superAdminOnly) return false;
    if (!item.module) return true;
    return Boolean(user.permissions[item.module]?.canView);
  });

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const sidebarJsx = (
    <div className="flex flex-col h-full bg-[#451526] text-[#FFF9F0]">
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-luxury text-lg font-semibold text-[#D6B879]">
              Mohit &amp; Divya
            </p>
            <p className="text-[11px] text-[#F5EDE2]/70">
              Wedding Management Suite
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#F5EDE2]/80"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                active
                  ? "bg-[#D6B879] text-[#292020] font-semibold shadow-xs"
                  : "text-[#F5EDE2]/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="px-3 py-2 rounded-xl bg-white/5 text-xs">
          <p className="font-semibold text-[#FFF9F0] truncate">{user.name}</p>
          <p className="text-[10px] text-[#D6B879] uppercase tracking-wider mt-0.5">
            {user.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"} • {user.phone}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F5EDE2] cursor-pointer transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FFF9F0] text-[#292020]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarJsx}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">
            {sidebarJsx}
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-[#D6B879]/30 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-zinc-200 text-[#641E32]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-[#641E32] hidden sm:inline">
              Mohit Rathor ❤️ Divya Rathor — Command Center
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6B879]/50 text-xs font-medium text-[#641E32] hover:bg-[#F5EDE2] transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              Public Website
            </Link>
            <Link
              href="/dashboard/reports"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#641E32] text-white text-xs font-medium hover:bg-[#451526] transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Reports
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
