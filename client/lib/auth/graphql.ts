export interface GraphQLErrorShape {
  message: string;
  extensions?: { code?: string };
}

export interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLErrorShape[];
}

export async function graphqlRequest<T>(
  accessToken: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const endpoint = process.env.NEXT_PUBLIC_API_URL;
  if (!endpoint) throw new Error("The BayGram API URL is not configured.");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const result = (await response.json()) as GraphQLResponse<T>;
  if (!response.ok || result.errors?.length) {
    const firstError = result.errors?.[0];
    throw new Error(
      firstError?.message ?? "The request could not be completed.",
    );
  }
  if (!result.data) throw new Error("The API returned an empty response.");
  return result.data;
}

export async function fetchMe(accessToken: string) {
  const result = await graphqlRequest<{
    me: { id: string; username: string } | null;
  }>(accessToken, "query CurrentMe { me { id username } }");
  return result.me;
}
