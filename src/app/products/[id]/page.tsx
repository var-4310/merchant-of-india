import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { PREVIEW_PRODUCTS, PREVIEW_SUPPLIERS } from "@/data/previewCatalog";
import { getPlaceholderImage } from "@/data/imageAssets";

export async function generateStaticParams() {
  return PREVIEW_PRODUCTS.map((p) => ({
    id: p.id,
  }));
}

export const instant = false;

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = PREVIEW_PRODUCTS.find((p) => p.id === id);
  if (!product) {
    notFound();
  }

  const supplier = PREVIEW_SUPPLIERS.find((s) => s.id === product.sid) || PREVIEW_SUPPLIERS[0];
  const imgSrc = getPlaceholderImage(product.image);

  return (
    <main>
      <div className="container">
        <div className="breadcrumbs" style={{ margin: "25px 0 0" }}>
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/products">{product.category}</Link>
          <span>/</span>
          <span>{product.title}</span>
        </div>

        <div className="detail-layout">
          <div>
            <div className="detail-main-image">
              <Image
                src={imgSrc}
                alt={product.title}
                width={640}
                height={480}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
                unoptimized
              />
            </div>
            <div className="thumb-row">
              <div className="thumb active">
                <Image src={imgSrc} alt="" width={82} height={72} unoptimized />
              </div>
            </div>
          </div>

          <div className="detail-info">
            <span className="badge warning" style={{ marginBottom: 10 }}>
              {product.category}
            </span>
            <h1>{product.title}</h1>
            <div className="rating">
              <SvgIcon name="star" size="sm" /> {product.rating} ({product.reviews} buyer reviews)
            </div>

            <div className="detail-price">
              {product.price}{" "}
              <small>
                / {product.unit} · {product.moq} MOQ
              </small>
            </div>

            <div className="detail-action-box">
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                <span className="badge verified">
                  <SvgIcon name="verified" size="sm" /> Direct Supplier
                </span>
                <span className="badge neutral">
                  <SvgIcon name="map-pin" size="sm" /> {product.city}
                </span>
              </div>

              <div className="action-row">
                <Link href={`/messages?with=${encodeURIComponent(supplier.name)}`} style={{ flex: 1 }}>
                  <button className="btn primary wide">
                    <SvgIcon name="message" size="sm" /> Send Direct Enquiry
                  </button>
                </Link>
                <Link href={`/post?item=${encodeURIComponent(product.title)}`} style={{ flex: 1 }}>
                  <button className="btn outline wide">Request Quote</button>
                </Link>
              </div>

              <div className="detail-seller">
                <div className="company-avatar" style={{ width: 48, height: 48, fontSize: 18 }}>
                  {supplier.initials}
                </div>
                <div>
                  <Link href={`/suppliers/${supplier.id}`} style={{ textDecoration: "none" }}>
                    <h3>{supplier.name}</h3>
                  </Link>
                  <p>
                    {supplier.type} · {supplier.area}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Detail Information */}
        <div className="detail-lower">
          <div className="surface">
            <div className="detail-section">
              <h3>Description</h3>
              <p style={{ color: "var(--muted)", lineHeight: 1.7, fontSize: 14 }}>
                {product.detail}
              </p>
            </div>

            <div className="detail-section">
              <h3>Product Specifications</h3>
              <table className="spec-table">
                <tbody>
                  <tr>
                    <td>Minimum Order Quantity (MOQ)</td>
                    <td>{product.moq}</td>
                  </tr>
                  <tr>
                    <td>Pricing Unit</td>
                    <td>Per {product.unit}</td>
                  </tr>
                  <tr>
                    <td>Dispatch Location</td>
                    <td>{product.city}</td>
                  </tr>
                  <tr>
                    <td>Quality Standards</td>
                    <td>Verified Supplier Quality Inspection</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="surface" style={{ padding: 22 }}>
              <h3 style={{ fontSize: 15, marginBottom: 12 }}>Direct Negotiations</h3>
              <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
                Merchant of India does not take a cut on your transaction. Contact the supplier
                directly to discuss shipping, custom branding, and payment terms.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
