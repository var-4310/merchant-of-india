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
          aria-label={saved ? `Unsave ${product.title}` : `Save ${product.title}`}
          title="Save listing"
        >
          <SvgIcon name="heart" size="sm" />
        </button>
      </div>

      <div className="product-body">
        <div className="product-trust-line">
          {product.verified ? (
            <span className="badge verified">Verified business</span>
          ) : (
            <span className="badge neutral">Business listing</span>
          )}
          <span className="rating">
            <SvgIcon name="star" size="sm" /> {product.rating} <span>({product.reviews})</span>
          </span>
        </div>

        <Link href={`/products/${product.id}`} style={{ textDecoration: "none" }}>
          <h3 title={product.title}>{product.title}</h3>
        </Link>
        <div className="product-price">
          {product.price}{" "}
          {product.price.includes("Request") ? null : (
            <small>/ {product.unit}</small>
          )}
        </div>

        <div className="product-meta">
          <span>
            Min. order: <strong>{product.moq}</strong>
          </span>
          <span>
            <SvgIcon name="pin" size="sm" /> {product.city}
          </span>
        </div>

        <div className="product-foot">
          <Link
            href={`/suppliers/${product.sid}`}
            className="product-vendor"
            title={product.supplier}
          >
            {product.supplier}
          </Link>
          <Link href={`/products/${product.id}`}>
            <button className="product-arrow" aria-label={`View ${product.title}`}>
              <SvgIcon name="right" size="sm" />
            </button>
          </Link>
        </div>
      </div>
    </article>
  );
}
