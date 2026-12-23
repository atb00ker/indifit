import { Button, Logo, serverAddress, TextField } from "@indifit/ui";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { checkServer } from "@web/api/routes/catalog";
import { CenteredPage } from "@web/components/Layout/CenteredPage";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Alert } from "@web/components/Status/Notice";
import { saveServer } from "@web/config";
import { type FormEvent, useState } from "react";

/** The first screen of the Android app. */
export default function ConnectPage() {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  const connect = useMutation({
    mutationFn: checkServer,
    onSuccess: (_, server) => {
      saveServer(server);
      globalThis.location.reload();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const server = serverAddress(text);
    setProblem(server ? undefined : "Enter an address that starts with https://.");
    if (server) connect.mutate(server);
  };

  return (
    <CenteredPage className="space-y-6">
      <PageTitle page="Connect To A Server" />
      <p className="flex items-center gap-3">
        <Logo className="size-9" />
        <span className="text-3xl font-bold tracking-tight">Indifit</span>
      </p>
      <form className="panel space-y-4 p-5" onSubmit={submit}>
        <h1 className="text-xl">Connect To A Server</h1>
        <p className="text-muted">
          Enter the address of the Indifit server that has the food data.
        </p>
        <TextField
          label="Server Address"
          placeholder="https://indifit.example.com"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="url"
          value={text}
          error={problem}
          onChange={(event) => setText(event.target.value)}
        />
        <Alert>{connect.isError ? errorMessage(connect.error) : null}</Alert>
        <Button type="submit" variant="primary" className="w-full" busy={connect.isPending}>
          Connect
        </Button>
      </form>
    </CenteredPage>
  );
}
