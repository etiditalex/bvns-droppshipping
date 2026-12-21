"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { displayImage } from "@/lib/image-hosts";

type Props = Omit<ImageProps, "src"> & {
  src: string;
  edge?: number;
  alternatives?: string[];
};

const placeholder = "/brand/product-unavailable.svg";

export default function ShopImage({
  src,
  edge = 800,
  alternatives = [],
  referrerPolicy = "no-referrer",
  onLoad,
  onError,
  alt,
  ...rest
}: Props) {
  // Keep the exact supplier URL as a retry, including signed query parameters.
  const urls = new Set<string>();
  for (const value of [src, ...alternatives]) {
    const raw = value
      ?.trim()
      .replace(/^\/\//, "https://")
      .replace(/^http:/i, "https:");
    if (
      !raw ||
      !/^(https:\/\/|\/(?!\/)|blob:|data:image\/)/i.test(raw) ||
      urls.has(raw)
    )
      continue;
    urls.add(displayImage(raw, edge));
    urls.add(raw);
    if (urls.size >= 4) break;
  }
  const sources = [...urls];
  return (
    <Photo
      key={JSON.stringify(sources)}
      sources={sources}
      alt={alt}
      referrerPolicy={referrerPolicy}
      onLoad={onLoad}
      onError={onError}
      {...rest}
    />
  );
}

function Photo({
  sources,
  alt,
  onLoad,
  onError,
  ...props
}: Omit<ImageProps, "src"> & { sources: string[] }) {
  const [index, setIndex] = useState(0);
  const current = sources[index];
  function retry() {
    // Duplicate events from an old request must not skip the next candidate.
    if (current) setIndex(index + 1);
  }
  return (
    <Image
      {...props}
      key={current || placeholder}
      src={current || placeholder}
      alt={current || !alt ? alt : alt + " — image unavailable"}
      unoptimized
      onError={(event) => {
        retry();
        if (index === sources.length - 1) onError?.(event);
      }}
      onLoad={(event) => {
        const image = event.currentTarget;
        if (image.naturalWidth <= 1 || image.naturalHeight <= 1) retry();
        else if (current) onLoad?.(event);
      }}
    />
  );
}
