import { print } from "graphql";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { createClient } from "@/lib/supabase/client";

interface GraphQLErrorShape {
  message: string;
  extensions?: { code?: string };
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLErrorShape[];
}

function hasUnauthenticatedError(result: GraphQLResponse<unknown>) {
  return result.errors?.some(
    (error) => error.extensions?.code === "UNAUTHENTICATED",
  );
}

async function send<T>(
  endpoint: string,
  token: string,
  query: string,
  variables?: Record<string, unknown>,
) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const result = (await response.json()) as GraphQLResponse<T>;
  return { response, result };
}

async function expireSession(): Promise<never> {
  const supabase = createClient();
  try {
    await supabase.auth.signOut();
  } finally {
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("baygram:session-expired"));
  }
  throw new Error("Your session expired. Please sign in again.");
}

export async function graphqlRequest<TData, TVariables = Record<string, never>>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
): Promise<TData> {
  const endpoint = process.env.NEXT_PUBLIC_API_URL;
  if (!endpoint) throw new Error("The BayGram API URL is not configured.");

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  let token = sessionData.session?.access_token;
  if (!token) return expireSession();

  const query = print(document);
  let { response, result } = await send<TData>(
    endpoint,
    token,
    query,
    variables as Record<string, unknown> | undefined,
  );

  if (response.status === 401 || hasUnauthenticatedError(result)) {
    const { data, error } = await supabase.auth.refreshSession();
    token = data.session?.access_token;
    if (error || !token) return expireSession();
    ({ response, result } = await send<TData>(
      endpoint,
      token,
      query,
      variables as Record<string, unknown> | undefined,
    ));
    if (response.status === 401 || hasUnauthenticatedError(result))
      return expireSession();
  }

  if (!response.ok || result.errors?.length) {
    throw new Error(
      result.errors?.[0]?.message ?? "The request could not be completed.",
    );
  }
  if (!result.data) throw new Error("The API returned an empty response.");
  return result.data;
}
