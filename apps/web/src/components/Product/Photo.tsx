import { Picture } from "@indifit/ui";
import { useQuery } from "@tanstack/react-query";
import API from "@web/api/endpoints";
import { previewQuery } from "@web/api/routes/contributions";
import { serverUrl } from "@web/config";
import { useEffect, useState } from "react";

type PhotoProps = {
  kind: string;
  photoId: string | null;
  /** The photo at the source, for a product without one of ours. */
  imageUrl?: string | null;
  className: string;
};

/** The photo of a published product, or a drawing of its kind. */
export function Photo({ kind, photoId, imageUrl = null, className }: PhotoProps) {
  const source = photoId ? serverUrl(API.photo(photoId)) : imageUrl;
  return <Picture kind={kind} source={source} className={className} />;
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
