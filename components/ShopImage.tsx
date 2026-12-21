"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { canOptimizeRemoteImage, displayImage } from "@/lib/image-hosts";

type Props = Omit<ImageProps, "src"> & {
  src: string;
  /** Longest edge requested from the supplier CDN, in pixels. */
  edge?: number;
};

export default function ShopImage({
  src,
  edge = 800,
  unoptimized,
  referrerPolicy = "no-referrer",
  onError,
  ...rest
}: Props) {
  const [failedSrc, setFailedSrc] = useState("");
  if (!src) return null;
  const failed = failedSrc === src;
  const sized = displayImage(src, edge);
  const live = failed ? displayImage(src, 1600) : sized;
  const skip = failed || unoptimized || !canOptimizeRemoteImage(live);
  return (
    <Image
      referrerPolicy={referrerPolicy}
      {...rest}
      key={failed ? "raw:" + src : "opt:" + sized}
      src={live}
      unoptimized={skip}
      onError={(event) => {
        if (!failed) setFailedSrc(src);
        onError?.(event);
      }}
    />
  );
}
