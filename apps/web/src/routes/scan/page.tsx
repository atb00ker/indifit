import type { ProductResponse } from "@indifit/contracts";
import { Badges, Button, evidenceMarks, TextField } from "@indifit/ui";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { findBarcode } from "@web/api/routes/catalog";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Photo } from "@web/components/Product/Photo";
import { Alert } from "@web/components/Status/Notice";
import { log } from "@web/logging";
import path, { addProductPath, productPath } from "@web/routes/path";
import { type RefObject, useEffect, useRef, useState } from "react";
import { LuImage, LuX } from "react-icons/lu";
import { Link } from "react-router-dom";

/** Between two looks at the camera. */
const INTERVAL = 200;

/** Shows the camera in `video` and calls `onFound` once with the first barcode. */
function useScanner(
  video: RefObject<HTMLVideoElement | null>,
  active: boolean,
  onFound: (barcode: string) => void
): string | undefined {
  const [problem, setProblem] = useState<string>();
  const found = useRef(onFound);
  found.current = onFound;

  useEffect(() => {
    const element = video.current;
    if (!active || !element) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const scan = async () => {
      // Browsers offer the camera only over https and on this machine.
      if (!navigator.mediaDevices) {
        setProblem("This browser does not share a camera here. Enter the number instead.");
        return;
      }
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 } },
      });
      if (stopped) return;
      element.srcObject = stream;
      await element.play();
      const { readBarcode } = await import("@web/products/scanner");
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const read = async () => {
        if (!context || element.videoWidth === 0) return undefined;
        canvas.width = element.videoWidth;
        canvas.height = element.videoHeight;
        context.drawImage(element, 0, 0);
        return readBarcode(context.getImageData(0, 0, canvas.width, canvas.height));
      };
      const look = async () => {
        const barcode = await read();
        if (stopped) return;
        if (barcode) found.current(barcode);
        else timer = setTimeout(() => void look(), INTERVAL);
      };
      await look();
    };

    const release = () => {
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
    scan()
      .catch((error: unknown) => {
        if (stopped) return;
        log("warn", "web.scan.camera.failed", { reason: String(error) });
        setProblem("The camera is not available. Allow it in the browser or enter the number.");
      })
      .finally(() => {
        // The page may have closed while the browser asked for the camera.
        if (stopped) release();
      });
    return () => {
      stopped = true;
      clearTimeout(timer);
      release();
    };
  }, [active, video]);

  return problem;
}

function Found({ product }: { product: ProductResponse }) {
  const { details } = product;
  return (
    <>
      <div className="flex items-center gap-4">
        <Photo {...details} imageUrl={product.imageUrl} className="size-16 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-lg">{details.name}</h2>
          <p className="text-sm text-muted">
            {[details.brand, details.quantity, "Matched by barcode"].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <Badges marks={evidenceMarks(product.evidence)} />
      <ButtonLink to={productPath(product.id)} variant="primary" className="w-full">
        Open Product
      </ButtonLink>
    </>
  );
}

export default function ScanPage() {
  const video = useRef<HTMLVideoElement>(null);
  const [number, setNumber] = useState("");
  const [unread, setUnread] = useState(false);
  const lookup = useMutation({ mutationFn: findBarcode });
  const find = (barcode: string) => {
    setNumber(barcode);
    setUnread(false);
    lookup.mutate(barcode);
  };
  const problem = useScanner(video, lookup.isIdle, find);

  const readPicture = async (picture: File) => {
    const { readBarcode } = await import("@web/products/scanner");
    const barcode = await readBarcode(picture).catch(() => undefined);
    if (barcode) find(barcode);
    else setUnread(true);
  };

  return (
    <div className="max-md:fixed max-md:inset-0 max-md:z-20 max-md:flex max-md:flex-col max-md:bg-[#1c1c1a] max-md:pb-[3.75rem] md:page md:max-w-xl md:pt-6">
      <PageTitle page="Scan Barcode" />
      <div className="flex items-center max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-10 max-md:bg-black/60 max-md:p-1.5 max-md:text-white md:mb-4">
        <Link to={path.home} aria-label="Close Scanner" className="icon-button md:hidden">
          <LuX aria-hidden />
        </Link>
        <h1 className="flex-1 text-lg max-md:mr-11 max-md:text-center md:text-4xl">Scan Barcode</h1>
      </div>
      <div className="relative overflow-hidden bg-[#1c1c1a] text-white max-md:min-h-40 max-md:flex-1 md:rounded-xl">
        <video
          ref={video}
          muted
          playsInline
          className="w-full object-cover max-md:absolute max-md:inset-0 max-md:h-full md:aspect-4/3"
        />
        <div
          aria-hidden
          className={`absolute inset-x-[12%] inset-y-[24%] rounded-xl border-3 border-white ${problem ? "hidden" : ""}`}
        />
        <p
          role="status"
          className="absolute inset-x-0 bottom-0 bg-black/60 px-4 py-2.5 text-center text-sm max-md:pb-5"
        >
          {problem ?? (lookup.isIdle ? "Hold the barcode inside the frame" : `Barcode ${number}`)}
        </p>
      </div>

      <div
        className="space-y-4 bg-surface p-4 max-md:-mt-3 max-md:z-10 max-md:max-h-[60%] max-md:overflow-y-auto max-md:rounded-t-xl md:panel md:mt-4"
        aria-live="polite"
      >
        {lookup.data ? <Found product={lookup.data} /> : null}
        {lookup.data === null ? (
          <div className="space-y-3">
            <h2 className="text-lg">Not In The Catalog</h2>
            <p className="text-muted">Nobody has added the product with this barcode yet.</p>
            <ButtonLink to={addProductPath(number)} variant="primary" className="w-full">
              Add Product
            </ButtonLink>
          </div>
        ) : null}
        {lookup.isPending ? <p>Searching…</p> : null}
        <Alert>
          {unread
            ? "There is no readable barcode in this picture."
            : lookup.isError && errorMessage(lookup.error)}
        </Alert>
        {lookup.isIdle ? null : (
          <Button className="w-full" onClick={() => lookup.reset()}>
            Scan Another
          </Button>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (number.trim()) find(number.trim());
          }}
        >
          <TextField
            label="Barcode Number"
            inputMode="numeric"
            autoComplete="off"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            className="flex-1"
          />
          <Button type="submit">Find</Button>
        </form>
        <label className="link inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm has-focus-visible:outline-2">
          <LuImage aria-hidden />
          Read A Picture Instead
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const picture = event.target.files?.[0];
              event.target.value = "";
              if (picture) void readPicture(picture);
            }}
          />
        </label>
      </div>
    </div>
  );
}
