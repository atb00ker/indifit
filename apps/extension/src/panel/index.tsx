import "@extension/styles.css";
import { confirmed, type Looked } from "@extension/looked";
import { Confirmed } from "@extension/panel/Confirmed";
import { Frame } from "@extension/panel/Frame";
import { Possible } from "@extension/panel/Possible";
import { PageLink, Problem, Waiting } from "@extension/panel/parts";
import { type Page, usePage } from "@extension/panel/usePage";
import { addAddress, searchAddress } from "@extension/server";
import type { MatchRequest } from "@indifit/contracts";
import { Button } from "@indifit/ui";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";

function Missing({ server, page }: { server: string; page: MatchRequest }) {
  return (
    <>
      <h2 className="text-base">Not In The Catalog</h2>
      <p className="text-muted">
        No product of the catalog fits this page. Search for it, or add it from the pack.
      </p>
      <div className="flex gap-2">
        <PageLink url={searchAddress(server, page.title ?? "")} variant="primary">
          Search
        </PageLink>
        <PageLink url={addAddress(server, page.barcode)}>Add Product</PageLink>
      </div>
    </>
  );
}

function Found({ server, looked: { page, match, error } }: { server: string; looked: Looked }) {
  const [isRefused, setRefused] = useState(false);
  if (error) return <Problem>{error}</Problem>;
  if (!match) return <Waiting />;
  const product = confirmed(match);
  if (product) return <Confirmed server={server} page={page} product={product} />;
  if (match.products.length === 0 || isRefused) return <Missing server={server} page={page} />;
  return (
    <Possible
      server={server}
      page={page}
      products={match.products}
      onRefuse={() => setRefused(true)}
    />
  );
}

function Content({ server, looked }: Page) {
  if (!server) {
    return (
      <>
        <h2 className="text-base">Connect To A Server</h2>
        <p className="text-muted">Choose the Indifit server that has the food data.</p>
        <Button
          variant="primary"
          className="w-full"
          onClick={() => void chrome.runtime.openOptionsPage()}
        >
          Choose A Server
        </Button>
      </>
    );
  }
  if (looked) return <Found key={looked.page.url} server={server} looked={looked} />;
  return (
    <>
      <h2 className="text-base">No Product On This Page</h2>
      <p className="text-muted">
        Open a product at Amazon.in, BigBasket, Blinkit, Flipkart, JioMart or Zepto. Reload pages
        that were open before you installed Indifit or chose its server.
      </p>
      <div className="flex">
        <PageLink url={searchAddress(server, "")} variant="primary">
          Search Indifit
        </PageLink>
      </div>
    </>
  );
}

function Panel() {
  const page = usePage();
  if (!page) return null;
  return (
    <Frame isAlert={page.isAlert} server={page.server}>
      <Content {...page} />
    </Frame>
  );
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Panel />
    </StrictMode>
  );
}
