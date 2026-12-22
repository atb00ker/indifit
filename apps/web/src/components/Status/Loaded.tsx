import type { UseQueryResult } from "@tanstack/react-query";
import { LoadError, Skeleton } from "@web/components/Status/Notice";
import type { ReactNode } from "react";

/** Shows a query's data, or that it loads, or why it failed. */
export function Loaded<T>({
  query,
  loading = <Skeleton />,
  children,
}: {
  query: UseQueryResult<T>;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return loading;
}
