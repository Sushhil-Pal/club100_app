import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { AUTH_SESSION_CHANGE_KEY } from "../../services/authService";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

type QueryProviderProps = {
  children: ReactNode;
};

export default function QueryProvider({
  children,
}: QueryProviderProps) {
  useEffect(() => {
    const onSessionChange = (event: StorageEvent) => {
      if (event.key === AUTH_SESSION_CHANGE_KEY) {
        // Reload rather than allowing an old account's mounted views to refetch
        // with a different account's cookie. The server rechecks route access.
        queryClient.clear();
        window.location.reload();
      }
    };
    window.addEventListener("storage", onSessionChange);
    return () => window.removeEventListener("storage", onSessionChange);
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}