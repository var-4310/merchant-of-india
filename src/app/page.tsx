import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Building2,
  Wrench,
  ShieldCheck,
  FileText,
  MapPin,
  TrendingUp,
} from "lucide-react";

export default function HomePage() {
  const categories = [
    { name: "Industrial Machinery & Tools", count: "1,240+ suppliers", icon: Building2 },
    { name: "Electrical & Electronics", count: "890+ suppliers", icon: TrendingUp },
    { name: "Plumbing & Hardware", count: "650+ suppliers", icon: Wrench },
    { name: "Textiles, Fabrics & Garments", count: "1,800+ suppliers", icon: Building2 },
    { name: "Packaging Materials & Boxes", count: "420+ suppliers", icon: Building2 },
    { name: "Commercial Professional Services", count: "980+ verified pros", icon: Wrench },
  ];

  const featuredListings = [
    {
      id: "prod-1",
      title: "Stainless Steel SS-304 Heavy Duty Fasteners",
      businessName: "Bharat Fasteners & Alloys Ltd.",
      city: "Ludhiana",
      state: "Punjab",
      type: "PRODUCT" as const,
      price: "₹140 / kg",
      moq: "500 kg MOQ",
      verified: true,
    },
    {
      id: "serv-2",
      title: "Commercial Solar Rooftop EPC & Maintenance",
      businessName: "SuryaShakti Green Power Solutions",
      city: "Ahmedabad",
      state: "Gujarat",
      type: "SERVICE" as const,
      price: "₹45,000 / kW installed",
      moq: "Pan-Gujarat Coverage",
      verified: true,
    },
    {
      id: "prod-3",
      title: "Corrugated 5-Ply Shipping Packaging Boxes",
      businessName: "Deccan Paper Crafts",
      city: "Hyderabad",
      state: "Telangana",
      type: "PRODUCT" as const,
      price: "₹18 / box",
      moq: "2,000 boxes MOQ",
      verified: true,
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50/70 via-white to-slate-50 border-b border-slate-200 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-100/60 px-3.5 py-1 text-xs font-semibold text-orange-800">
              <span className="flex h-2 w-2 rounded-full bg-orange-600"></span>
              India&apos;s Dedicated B2B &amp; Service Provider Network
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Source Directly from <span className="text-orange-600">Verified Indian</span> Manufacturers &amp; Pros
            </h1>
            <p className="text-base text-slate-600 sm:text-lg">
              Connect with wholesale manufacturers, distributors, and certified service professionals across
              all 28 states &amp; 8 UTs. Zero middleman fees, direct negotiation, GST verified.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link href="/rfq/post">
                <Button size="lg" variant="primary" className="w-full sm:w-auto shadow-md">
                  <FileText className="h-4 w-4 mr-2" />
                  Post a Buy Requirement (RFQ)
                </Button>
              </Link>
              <Link href="/seller/onboarding">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  <Building2 className="h-4 w-4 mr-2" />
                  List Your Business Free
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Top Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Explore Key Industries</h2>
            <p className="text-sm text-slate-500">Discover verified product suppliers and skilled service specialists</p>
          </div>
          <Link href="/categories" className="text-xs font-semibold text-orange-600 hover:underline">
            View All Categories →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {categories.map((cat, idx) => {
            const Icon = cat.icon;
            return (
              <Card key={idx} hoverEffect className="cursor-pointer group flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-slate-900 group-hover:text-orange-600 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{cat.count}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Fresh High-Demand Listings */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Featured Business Listings</h2>
            <p className="text-sm text-slate-500">Directly negotiated wholesale goods and certified service contracts</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredListings.map((item) => (
            <Card key={item.id} hoverEffect className="flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant={item.type === "PRODUCT" ? "product" : "service"}>
                    {item.type}
                  </Badge>
                  {item.verified && (
                    <Badge variant="verified">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      GST Verified
                    </Badge>
                  )}
                </div>

                <h3 className="font-bold text-base text-slate-900 line-clamp-2 hover:text-orange-600 cursor-pointer">
                  {item.title}
                </h3>

                <p className="text-xs font-medium text-slate-700">{item.businessName}</p>

                <div className="flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{item.city}, {item.state}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.price}</p>
                  <p className="text-[11px] text-slate-400">{item.moq}</p>
                </div>
                <Link href={`/auth/login?redirect=/listings/${item.id}`}>
                  <Button size="sm" variant="outline">
                    View Contact
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* How Merchant of India Works */}
      <section className="bg-slate-100/70 border-y border-slate-200 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              How Merchant of India Empowers Business
            </h2>
            <p className="text-sm text-slate-600">
              Designed for transparent business interactions with zero transaction cuts on your goods.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600 font-bold">
                1
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Post Requirements or Search</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Submit an RFQ with your quantity, specifications, and delivery pincode or browse verified suppliers.
              </p>
            </Card>

            <Card className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 font-bold">
                2
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Receive Direct Quotations</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Verified manufacturers and service providers respond with competitive quotes and terms.
              </p>
            </Card>

            <Card className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold">
                3
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Direct Negotiation &amp; Deal</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Connect via authenticated chat, WhatsApp, or phone. Arrange custom payment and delivery terms directly.
              </p>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
