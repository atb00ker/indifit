import { useQuery } from "@tanstack/react-query";
import API from "@web/api/endpoints";
import { previewQuery } from "@web/api/routes/contributions";
import { API_URL } from "@web/config";
import { useEffect, useState } from "react";
import { LuPackage, LuSalad } from "react-icons/lu";

type PhotoProps = {
  kind: string;
  photoId: string | null;
  /** The photo at the source, for a product without one of ours. */
  imageUrl?: string | null;
  className: string;
};

/** The photo of a published product, or a drawing of its kind. It repeats the name beside it. */
export function Photo({ kind, photoId, imageUrl, className }: PhotoProps) {
  const source = photoId ? `${API_URL}${API.photo(photoId)}` : imageUrl;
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

/** A photo that waits for review. Only its owner and moderators get it. */
export function PreviewPhoto({ photoId, className }: { photoId: string; className: string }) {
  const { data: photo } = useQuery(previewQuery(photoId));
  const [source, setSource] = useState<string>();
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return source ? (
    <img src={source} alt="Of the product" className={`rounded-md object-contain ${className}`} />
  ) : (
    <span className={`block rounded-md bg-raised ${className}`} />
  );
}
