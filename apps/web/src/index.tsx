import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@web/api/client";
import { ErrorBoundary } from "@web/components/Error/ErrorBoundary";
import { UpdateNotice } from "@web/components/UpdateNotice/UpdateNotice";
import { isApp, readServer } from "@web/config";
import { startPwa } from "@web/pwa/release";
import { AppRouter } from "@web/routes";
import ConnectPage from "@web/routes/connect/page";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // A refusal stays one. Only a lost connection or a broken server is worth another try.
      retry: (failures, error) =>
        failures < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});

const container = document.getElementById("root");
if (container) {
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ErrorBoundary>{isApp && !readServer() ? <ConnectPage /> : <AppRouter />}</ErrorBoundary>
          <UpdateNotice />
        </BrowserRouter>
      </QueryClientProvider>
    </React.StrictMode>
  );
}

startPwa();
