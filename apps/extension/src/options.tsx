import "@extension/styles.css";
import { forgetAll } from "@extension/looked";
import { Problem } from "@extension/panel/parts";
import { permissionFor, readNutrients, readServer, saveServer } from "@extension/server";
import { Button, Logo, serverAddress, TextField } from "@indifit/ui";
import { type FormEvent, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

/** Gives back the permission for a server, unless `kept` is on the same host. */
async function release(server: string | undefined, kept: string | undefined): Promise<void> {
  if (!server) return;
  const origin = permissionFor(server);
  if (kept && permissionFor(kept) === origin) return;
  await chrome.permissions.remove({ origins: [origin] });
}

function Options() {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  const [isBusy, setBusy] = useState(false);
  const [connected, setConnected] = useState<string>();

  useEffect(() => {
    void readServer().then((server) => {
      setConnected(server);
      setText(server ?? "");
    });
  }, []);

  const connect = async (server: string) => {
    // First, because the browser asks only right after a click.
    const allowed = await chrome.permissions.request({ origins: [permissionFor(server)] });
    if (!allowed) throw new Error("Indifit needs your permission to ask this server.");
    try {
      await readNutrients(server);
    } catch (error) {
      await release(server, connected);
      throw error;
    }
    if (server !== connected) await forgetAll();
    await saveServer(server);
    await release(connected, server);
    setConnected(server);
    setText(server);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const server = serverAddress(text);
    setProblem(undefined);
    if (!server) {
      setProblem("Enter an address that starts with https://.");
      return;
    }
    setBusy(true);
    connect(server)
      .catch((error: Error) => setProblem(error.message))
      .finally(() => setBusy(false));
  };

  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-10">
      <header className="flex items-center gap-3">
        <Logo className="size-9" />
        <h1 className="page-title">Indifit</h1>
      </header>
      <form onSubmit={submit} className="panel space-y-4 p-5">
        <h2 className="text-xl">Connect To A Server</h2>
        <TextField
          label="Server Address"
          placeholder="https://indifit.example.com"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {problem ? <Problem>{problem}</Problem> : null}
        {connected && !problem ? (
          <p role="status" className="rounded-md bg-pass-soft px-3 py-2.5 text-sm text-pass">
            Connected to {connected}. Reload shop pages that are open.
          </p>
        ) : null}
        <Button type="submit" variant="primary" busy={isBusy}>
          Connect
        </Button>
      </form>
      <section className="space-y-2 text-[0.9375rem]">
        <h2 className="text-xl">What Leaves This Browser</h2>
        <p>
          On a product page of Amazon.in, BigBasket, Blinkit, Flipkart, JioMart or Zepto, Indifit
          sends the address of the product, its title and its barcode to this server. The address
          goes without the parts that shops add for tracking.
        </p>
        <p>
          Nothing is sent from any other page. Indifit does not read your cart, your orders or your
          account, and it needs no account of its own. The server sees your IP address, like every
          site you open. Photos of some products come from Open Food Facts, which then sees your IP
          address too. What Indifit found is forgotten when you close the browser.
        </p>
      </section>
    </main>
  );
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Options />
    </StrictMode>
  );
}
