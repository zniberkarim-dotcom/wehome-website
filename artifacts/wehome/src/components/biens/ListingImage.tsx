import { useState, type ImgHTMLAttributes } from "react";
import { photoProps, type PhotoPreset } from "@/lib/images";

/**
 * A listing photo served at the right size. If the resized copy cannot be produced (the transformation fails for that file),
 * the original is tried before the caller's `onError` runs, so a photo that exists never disappears.
 */
export function ListingImage({
  url,
  preset,
  onError,
  ...rest
}: { url: string; preset: PhotoPreset } & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes">) {
  const [original, setOriginal] = useState(false);
  const props = original ? { src: url } : photoProps(url, preset);
  const resized = props.src !== url;
  return (
    <img
      {...rest}
      {...props}
      decoding="async"
      onError={(e) => {
        if (resized && !original) setOriginal(true);
        else onError?.(e);
      }}
    />
  );
}
