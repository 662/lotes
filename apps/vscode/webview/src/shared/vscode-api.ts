import type { WebviewToHostMessage } from "./protocol";

interface VscodeApi {
  postMessage(message: WebviewToHostMessage): void;
}

declare global {
  function acquireVsCodeApi(): VscodeApi;
}

let api: VscodeApi | undefined;

export function getVscodeApi(): VscodeApi {
  api ??= acquireVsCodeApi();
  return api;
}
