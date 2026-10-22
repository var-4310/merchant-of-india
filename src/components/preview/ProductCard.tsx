"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SvgIcon } from "@/components/preview/SvgIcon";
import { PreviewProduct } from "@/data/previewCatalog";
import { getPlaceholderImage } from "@/data/imageAssets";

interface ProductCardProps {
  product: PreviewProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const [saved, setSaved] = useState(false);
  const imgSrc = getPlaceholderImage(product.image);

  return (
    <article className="product-card">
      <div className={`product-image category-${product.image}`}>
        {imgSrc && (
          <Image
            loading="lazy"
            alt={product.title}
            src={imgSrc}
            width={640}
            height={480}
            unoptimized
          />
        )}
        <span className="product-category-tag">{product.category}</span>
        <button
          className={`save-btn ${saved ? "saved" : ""}`}
          onClick={() => setSaved(!saved)}
          aria-label={saved ? "Unsave item" : "Save item"}
        >
          <SvgIcon name="heart" size="sm" />
        </button>
        {product.verified && (
          <span className="badge verified">
            <SvgIcon name="verified" size="sm" /> Verified
          </span>
        )}
      </div>

      <div className="product-body">
        <Link href={`/products/${product.id}`} style={{ textDecoration: "none" }}>
          <h3 title={product.title}>{product.title}</h3>
        </Link>
        <div className="product-price">
          {product.price}{" "}
          <small>
            / {product.unit} · {product.moq} MOQ
          </small>
        </div>

        <div className="product-meta">
          <span>
            <SvgIcon name="map-pin" size="sm" /> {product.city}
          </span>
          <span className="rating">
            <SvgIcon name="star" size="sm" /> {product.rating} ({product.reviews})
          </span>
        </div>

        <div className="product-foot">
          <Link href={`/suppliers/${product.sid}`} style={{ fontSize: 11, color: "var(--muted)", textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 140 }}>
            {product.supplier}
          </Link>
          <Link href={`/products/${product.id}`}>
            <button className="btn outline sm">Explore Details</button>
          </Link>
        </div>
      </div>
    </article>
  );
}
