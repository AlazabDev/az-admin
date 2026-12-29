import { LayoutGridIcon, UsersIcon, SystemIcon, PluginIcon, BrainIcon, LockIcon, TargetIcon, GearIcon } from "@/icons";
import type { NavItem } from "./types";

export const navItems: NavItem[] = [
  { key: "dashboard", icon: <LayoutGridIcon className="size-6" />, path: "/" },
  { key: "identity", icon: <UsersIcon className="size-6" />, subItems: [
    { key: "users", path: "/users" },
    { key: "organizations", path: "/organizations" },
    { key: "roles", path: "/roles" },
    { key: "permissions", path: "/permissions" },
    { key: "sessions", path: "/sessions" },
  ] },
  { key: "platform", icon: <SystemIcon className="size-6" />, subItems: [
    { key: "applications", path: "/applications" },
    { key: "projects", path: "/projects" },
    { key: "infrastructure", path: "/infrastructure" },
    { key: "servers", path: "/servers" },
    { key: "services", path: "/services" },
    { key: "databases", path: "/databases" },
    { key: "environments", path: "/environments" },
    { key: "data-sources", path: "/data-sources" },
    { key: "domains", path: "/domains" },
    { key: "storage", path: "/storage" },
  ] },
  { key: "integrationsGroup", icon: <PluginIcon className="size-6" />, subItems: [
    { key: "integrations", path: "/integrations" },
    { key: "api-gateway", path: "/api-gateway" },
    { key: "mcp", path: "/mcp" },
    { key: "webhooks", path: "/webhooks" },
  ] },
  { key: "intelligence", icon: <BrainIcon className="size-6" />, subItems: [
    { key: "agents", path: "/agents" },
    { key: "models", path: "/models" },
  ] },
  { key: "securityGroup", icon: <LockIcon className="size-6" />, subItems: [
    { key: "secrets", path: "/secrets" },
  ] },
  { key: "operations", icon: <TargetIcon className="size-6" />, subItems: [
    { key: "monitoring", path: "/monitoring" },
    { key: "notifications", path: "/notifications" },
    { key: "audit-logs", path: "/audit-logs" },
  ] },
  { key: "systemGroup", icon: <GearIcon className="size-6" />, subItems: [
    { key: "settings", path: "/settings" },
  ] },
];

export const othersItems: NavItem[] = [];
export const supportItems: NavItem[] = [];
