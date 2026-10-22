import React from "react";
import Link from "next/link";
import { Shield, Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 font-bold text-white">
                MI
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                Merchant<span className="text-orange-500">India</span>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400 max-w-sm">
              Merchant of India connects manufacturers, wholesale suppliers, and service providers
              with buyers across India. Direct negotiations, zero commission on goods transactions,
              and verified GST business directories.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <Shield className="h-4 w-4" />
              <span>Dedicated to Indian Micro, Small and Medium Enterprises (MSMEs)</span>
            </div>
          </div>

          {/* Buyers Navigation */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">For Buyers</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li><Link href="/categories" className="hover:text-white">Browse Categories</Link></li>
              <li><Link href="/rfq/post" className="hover:text-white">Post Requirement (RFQ)</Link></li>
              <li><Link href="/search" className="hover:text-white">Search Manufacturers</Link></li>
              <li><Link href="/buyers/how-it-works" className="hover:text-white">How Buying Works</Link></li>
            </ul>
          </div>

          {/* Suppliers Navigation */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">For Sellers</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li><Link href="/seller/onboarding" className="hover:text-white">Create Business Profile</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Seller Plans &amp; Leads</Link></li>
              <li><Link href="/seller/verification" className="hover:text-white">GST Verification</Link></li>
              <li><Link href="/seller/leads" className="hover:text-white">Recent Buy Requirements</Link></li>
            </ul>
          </div>

          {/* Legal & Trust */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Trust &amp; Legal</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Platform Use</Link></li>
              <li><Link href="/anti-fraud" className="hover:text-white">Trust &amp; Safety Guidelines</Link></li>
              <li><Link href="/contact" className="hover:text-white">Customer Support</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <p>© 2026 Merchant of India. All rights reserved. Pan-India B2B &amp; B2C Marketplace.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              Made with <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500" /> for India
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
