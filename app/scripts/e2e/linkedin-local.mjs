// Só para teste: carregado com NODE_OPTIONS=--import, manda as chamadas do LinkedIn ao simulador.
const original = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  return original(/^https:\/\/(www|api)\.linkedin\.com\//.test(url) ? url.replace(/^https:\/\/[^/]+/, "http://127.0.0.1:4013") : input, init);
};
