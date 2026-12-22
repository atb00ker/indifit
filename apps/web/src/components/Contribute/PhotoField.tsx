import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { uploadPhoto } from "@web/api/routes/contributions";
import { Button } from "@web/components/Button/Button";
import { PreviewPhoto } from "@web/components/Product/Photo";
import { Alert } from "@web/components/Status/Notice";
import { fitPhoto } from "@web/products/photo";
import { LuCamera } from "react-icons/lu";

/** Takes or picks a photo and uploads it at once. It stays private until the change is public. */
export function PhotoField({
  photoId,
  onChange,
  onBusy,
}: {
  photoId: string | null;
  onChange: (photoId: string | null) => void;
  onBusy: (busy: boolean) => void;
}) {
  const upload = useMutation({
    mutationFn: async (photo: File) => uploadPhoto(await fitPhoto(photo)),
    onMutate: () => onBusy(true),
    onSuccess: onChange,
    onSettled: () => onBusy(false),
  });
  return (
    <div className="space-y-3">
      {photoId ? (
        <PreviewPhoto photoId={photoId} className="aspect-4/3 w-full border border-line" />
      ) : null}
      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-control p-4 text-center text-sm text-muted hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-accent ${photoId ? "" : "aspect-4/3"}`}
      >
        <LuCamera aria-hidden className="size-6" />
        {upload.isPending ? "Uploading…" : photoId ? "Replace Photo" : "Add A Photo Of The Front"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={upload.isPending}
          onChange={(event) => {
            const photo = event.target.files?.[0];
            event.target.value = "";
            if (photo) upload.mutate(photo);
          }}
        />
      </label>
      {photoId ? (
        <Button className="w-full" onClick={() => onChange(null)}>
          Remove Photo
        </Button>
      ) : null}
      <Alert>{upload.isError ? errorMessage(upload.error) : null}</Alert>
    </div>
  );
}
