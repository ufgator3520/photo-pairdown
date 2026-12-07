// Where the share worker may run. Lovable previews and the editor must never get a service
// worker: it outlives the code that registered it and can leave a preview stale.

const PREVIEW_DOMAINS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_LABEL = /^project--.+-dev$/;
const EDITOR_DOMAINS = ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"];

export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (EDITOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) return true;
  const label = host.split(".")[0] ?? "";
  if (!PREVIEW_DOMAINS.some((d) => host.endsWith(d))) return false;
  return PREVIEW_LABEL.test(label) || DEV_LABEL.test(label);
}
