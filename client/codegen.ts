import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  schema: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/graphql",
  documents: "lib/graphql/documents/**/*.graphql",
  generates: {
    "lib/graphql/generated/": {
      preset: "client",
      presetConfig: { fragmentMasking: false },
    },
  },
  ignoreNoDocuments: true,
};

export default config;
