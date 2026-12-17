import type { VivicodeLanHostContract } from "./contract.js";

export async function startLanHostManager(hosts: VivicodeLanHostContract) {
  const asr = await hosts.configureVosAsr();
  hosts.showVosHosts();
  return asr;
}
