"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import {
  Search,
  MapPin,
  ShieldCheck,
  Phone,
  Lock,
  Layers,
  Wrench,
  Package,
} from "lucide-react";

interface ListingItem {
  id: string;
  businessName: string;
  businessVerification: string;
  title: string;
  slug: string;
  type: "PRODUCT" | "SERVICE";
  categoryName: string;
  description: string;
  state: string;
  city: string;
  priceMin?: number;
  priceMax?: number;
  priceUnit?: string;
  rateMin?: number;
  rateMax?: number;
  rateType?: string;
  minOrderQuantity?: number;
  serviceAreas?: string[];
  contactShielded?: boolean;
  sellerContact?: {
    contactPerson: string;
    phone: string;
    email: string;
  };
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | "PRODUCT" | "SERVICE">("ALL");
  const [selectedState, setSelectedState] = useState("all");
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query) params.set("q", query);
        if (filterType !== "ALL") params.set("type", filterType);
        if (selectedState !== "all") params.set("state", selectedState);

        const res = await fetch(`/api/listings?${params.toString()}`);
        const data = await res.json();
        if (!ignore && data.success) {
          setListings(data.data);
        }
      } catch (err) {
        console.error("Failed to load listings", err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, [filterType, selectedState]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (filterType !== "ALL") params.set("type", filterType);
      if (selectedState !== "all") params.set("state", selectedState);

      const res = await fetch(`/api/listings?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setListings(data.data);
      }
    } catch (err) {
      console.error("Failed to load listings", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Search Header & Filter Bar */}
      <div className="rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 p-6 sm:p-8 text-white shadow-md">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Pan-India Marketplace Directory
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-orange-100">
          Search wholesale products, machinery, raw materials, and verified commercial service specialists.
        </p>

        <form onSubmit={handleSearchSubmit} className="mt-6 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Search by product name, service, keyword, or supplier..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="bg-white text-slate-900 border-none shadow-md h-12"
            />
          </div>
          <Button type="submit" variant="secondary" size="lg" className="h-12 shadow-md">
            <Search className="h-4 w-4 mr-2" />
            Search Directory
          </Button>
        </form>
      </div>

      {/* Filter Tabs & Location Selector */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterType("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterType === "ALL"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Results ({listings.length})
          </button>
          <button
            onClick={() => setFilterType("PRODUCT")}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterType === "PRODUCT"
                ? "bg-orange-600 text-white"
                : "bg-orange-50 text-orange-700 hover:bg-orange-100"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Products Only
          </button>
          <button
            onClick={() => setFilterType("SERVICE")}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterType === "SERVICE"
                ? "bg-blue-600 text-white"
                : "bg-blue-50 text-blue-700 hover:bg-blue-100"
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Services Only
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-slate-500">Filter State:</span>
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 shadow-sm focus:border-orange-500 outline-none cursor-pointer"
          >
            <option value="all">All States &amp; UTs</option>
            <option value="Punjab">Punjab</option>
            <option value="Gujarat">Gujarat</option>
            <option value="Telangana">Telangana</option>
            <option value="Maharashtra">Maharashtra</option>
            <option value="Tamil Nadu">Tamil Nadu</option>
            <option value="Delhi">Delhi NCR</option>
          </select>
        </div>
      </div>

      {/* Listing Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">
          Loading marketplace listings...
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <Layers className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-2 text-sm font-semibold text-slate-900">No listings found</h3>
          <p className="mt-1 text-xs text-slate-500">Try adjusting your search keywords or state filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <Card key={item.id} hoverEffect className="flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant={item.type === "PRODUCT" ? "product" : "service"}>
                    {item.type}
                  </Badge>
                  {item.businessVerification === "VERIFIED" && (
                    <Badge variant="verified">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  )}
                </div>

                <Link href={`/listings/${item.id}`}>
                  <h3 className="font-bold text-base text-slate-900 hover:text-orange-600 line-clamp-2">
                    {item.title}
                  </h3>
                </Link>

                <p className="text-xs font-semibold text-slate-700">{item.businessName}</p>
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>

                <div className="flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{item.city}, {item.state}</span>
                </div>
              </div>

              {/* Pricing & Contact Shield Gate */}
              <div className="mt-5 border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    {item.type === "PRODUCT" ? (
                      <div>
                        <span className="text-base font-bold text-slate-900">
                          ₹{item.priceMin} - ₹{item.priceMax}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">{item.priceUnit}</span>
                      </div>
                    ) : (
                      <div>
                        <span className="text-base font-bold text-slate-900">
                          ₹{item.rateMin} - ₹{item.rateMax}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">/ {item.rateType}</span>
                      </div>
                    )}
                  </div>
                  {item.minOrderQuantity && (
                    <span className="text-[11px] font-medium text-slate-500">
                      MOQ: {item.minOrderQuantity}
                    </span>
                  )}
                </div>

                {item.contactShielded ? (
                  <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200/80 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                      <Lock className="h-3.5 w-3.5 text-orange-600" />
                      <span>Contact details shielded</span>
                    </div>
                    <Link href={`/auth/login?redirect=/listings/${item.id}`}>
                      <Button size="sm" variant="outline" className="text-xs">
                        Unlock OTP
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-lg bg-emerald-50 p-2.5 border border-emerald-200 text-xs text-emerald-800 space-y-1">
                    <div className="flex items-center gap-1 font-semibold">
                      <Phone className="h-3.5 w-3.5" />
                      <span>{item.sellerContact?.phone}</span>
                    </div>
                    <p className="text-[11px] text-emerald-700">
                      Contact: {item.sellerContact?.contactPerson}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
