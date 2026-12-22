// Reads barcodes on this device. Loading it brings WebAssembly, so only the scan page does.

import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

// From this site. The library would load it from a CDN.
const wasm = new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href;
prepareZXingModule({ overrides: { locateFile: () => wasm } });

/** The first product barcode in a picture. */
export async function readBarcode(picture: ImageData | Blob): Promise<string | undefined> {
  const found = await readBarcodes(picture, {
    formats: ["EAN13", "EAN8", "UPCA", "UPCE"],
    maxNumberOfSymbols: 1,
  });
  return found.find((code) => code.isValid)?.text;
}
