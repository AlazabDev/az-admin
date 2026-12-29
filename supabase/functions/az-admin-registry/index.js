import { createHandler } from "./handler.mjs";
Deno.serve(createHandler({
  projectUrl: Deno.env.get("SUPABASE_URL"),
  publishableKey: Deno.env.get("SUPABASE_ANON_KEY"),
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  schedulerKey: Deno.env.get("AZ_MONITOR_SCHEDULER_KEY"),
  aiEnv: {
    AZ_AI_ELEVEN_PRIMARY_KEY: Deno.env.get("AZ_AI_ELEVEN_PRIMARY_KEY"),
    AZ_AI_ELEVEN_ART_KEY: Deno.env.get("AZ_AI_ELEVEN_ART_KEY"),
    AZ_AI_ELEVEN_UBERFIX_KEY: Deno.env.get("AZ_AI_ELEVEN_UBERFIX_KEY"),
    AZ_AI_OLLAMA_BEARER_TOKEN: Deno.env.get("AZ_AI_OLLAMA_BEARER_TOKEN"),
    AZ_AI_OLLAMA_BASIC_AUTH: Deno.env.get("AZ_AI_OLLAMA_BASIC_AUTH"),
  },
  integrationEnv: {
    AZ_INTEGRATION_ELEVENLABS_KEY: Deno.env.get("AZ_INTEGRATION_ELEVENLABS_KEY"),
    AZ_INTEGRATION_MCP_TOKEN: Deno.env.get("AZ_INTEGRATION_MCP_TOKEN"),
    AZ_INTEGRATION_WAI_MCP_TOKEN: Deno.env.get("AZ_INTEGRATION_WAI_MCP_TOKEN"),
  },
}));
