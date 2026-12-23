import { useState } from "react";
import { LuPackage, LuSalad } from "react-icons/lu";

type PictureProps = {
  /** Fresh or packaged, for the drawing of a product without a photo. */
  kind: string;
  source: string | null;
  className: string;
};

/** The photo of a product, or a drawing of its kind. It repeats the name beside it. */
export function Picture({ kind, source, className }: PictureProps) {
  const [broken, setBroken] = useState<string>();
  if (source && source !== broken) {
    return (
      <img
        src={source}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(source)}
        className={`rounded-md bg-white object-contain ${className}`}
      />
    );
  }
  const Icon = kind === "fresh" ? LuSalad : LuPackage;
  return (
    <span className={`flex items-center justify-center rounded-md bg-raised ${className}`}>
      <Icon aria-hidden className="size-1/2 stroke-[1.25] text-muted" />
    </span>
  );
}
