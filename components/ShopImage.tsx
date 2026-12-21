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
  ...rest
}: Props) {
  if (!src) return null;
  const sized = displayImage(src, edge);
  return (
    <Image
      referrerPolicy={referrerPolicy}
      {...rest}
      src={sized}
      unoptimized={unoptimized ?? !canOptimizeRemoteImage(sized)}
    />
  );
}
