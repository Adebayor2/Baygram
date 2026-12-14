"use client";

import { useQuery } from "@tanstack/react-query";
import { CurrentMeDocument } from "@/lib/graphql/generated/graphql";
import { graphqlRequest } from "@/lib/graphql/client";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => graphqlRequest(CurrentMeDocument),
    staleTime: 60_000,
    retry: false,
  });
}
