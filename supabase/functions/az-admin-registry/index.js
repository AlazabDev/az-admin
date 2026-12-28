import { createHandler } from "./handler.mjs";
Deno.serve(createHandler({
  projectUrl: Deno.env.get("SUPABASE_URL"),
  publishableKey: Deno.env.get("SUPABASE_ANON_KEY"),
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  integrationEnv: {
    AZ_INTEGRATION_ELEVENLABS_KEY: Deno.env.get("AZ_INTEGRATION_ELEVENLABS_KEY"),
    AZ_INTEGRATION_MCP_TOKEN: Deno.env.get("AZ_INTEGRATION_MCP_TOKEN"),
    AZ_INTEGRATION_WAI_MCP_TOKEN: Deno.env.get("AZ_INTEGRATION_WAI_MCP_TOKEN"),
  },
}));
