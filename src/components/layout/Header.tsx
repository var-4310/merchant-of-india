import React from "react";
import Link from "next/link";
import { Search, MapPin, ShieldCheck, User as UserIcon } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur">
      {/* Top Bar: Brand, Trust Badges & Language Selector */}
      <div className="border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-xs text-slate-600">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-600"></span>
            <span>India&apos;s Verified B2B &amp; B2C Business Network</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>GST &amp; MSME Verified Suppliers</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-800">Language:</span>
              <select className="bg-transparent text-xs text-slate-700 outline-none cursor-pointer">
                <option value="en">English</option>
                <option value="hi">हिंदी (Hindi)</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-600 font-bold text-white shadow-sm">
            MI
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-slate-900 leading-none">
              Merchant<span className="text-orange-600">India</span>
            </span>
            <span className="text-[10px] tracking-wider text-emerald-700 font-medium uppercase">
              Business India Directory
            </span>
          </div>
        </Link>

        {/* Global Search & Location Bar */}
        <div className="hidden flex-1 max-w-2xl md:flex items-center rounded-lg border border-slate-300 bg-slate-50/50 p-1 shadow-inner focus-within:border-orange-500 focus-within:bg-white focus-within:ring-1 focus-within:ring-orange-500">
          <div className="flex items-center gap-1.5 border-r border-slate-200 px-3 text-slate-500">
            <MapPin className="h-4 w-4 text-orange-600" />
            <select className="bg-transparent text-xs font-medium text-slate-700 outline-none cursor-pointer">
              <option value="all">All India</option>
              <option value="delhi">Delhi NCR</option>
              <option value="mumbai">Mumbai, MH</option>
              <option value="hyderabad">Hyderabad, TS</option>
              <option value="bengaluru">Bengaluru, KA</option>
              <option value="chennai">Chennai, TN</option>
            </select>
          </div>
          <input
            type="text"
            placeholder="Search products, services, or verified manufacturers..."
            className="w-full bg-transparent px-3 py-1 text-sm text-slate-900 placeholder-slate-400 outline-none"
          />
          <button className="flex h-8 items-center gap-1.5 rounded-md bg-orange-600 px-4 text-xs font-medium text-white shadow hover:bg-orange-700">
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
          </button>
        </div>

        {/* User Navigation Actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/rfq/post"
            className="hidden sm:inline-flex items-center rounded-lg border border-orange-600/30 bg-orange-50/60 px-3 py-1.5 text-xs font-medium text-orange-700 hover:bg-orange-100"
          >
            Post Buy Requirement
          </Link>
          <Link
            href="/seller/onboarding"
            className="hidden lg:inline-flex items-center text-xs font-medium text-slate-700 hover:text-orange-600"
          >
            Sell on Merchant India
          </Link>
          <Link
            href="/auth/login"
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-slate-800"
          >
            <UserIcon className="h-3.5 w-3.5" />
            <span>Sign In / OTP</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
