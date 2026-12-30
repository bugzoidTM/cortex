import { lookup as dnsLookup } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";

// O cliente do teste informa a URL do provedor de IA dele. Sem trava, qualquer cadastro
// faria o servidor chamar serviços internos da VPS (SSRF). Regras: só HTTPS, só nome
// público, e o IP é conferido NO MOMENTO da conexão (o DNS pode mudar depois do cadastro).

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

const blockedV4 = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blockedV4.addSubnet(net, prefix, "ipv4");

// IPv6: só o espaço global (2000::/3) é aceito, menos túneis que embutem IPv4 e a faixa de documentação.
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const blockedV6 = new BlockList();
for (const [net, prefix] of [["2001::", 32], ["2001:db8::", 32], ["2002::", 16]] as const) blockedV6.addSubnet(net, prefix, "ipv6");

export function isPublicIp(address: string) {
  const family = isIP(address);
  if (family === 4) return !blockedV4.check(address, "ipv4");
  if (family === 6) return globalV6.check(address, "ipv6") && !blockedV6.check(address, "ipv6");
  return false;
}

export function isAllowedPublicUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (isIP(host)) return isPublicIp(host);
  if (!host.includes(".")) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|test)$/.test(host);
}

export type PublicHttpResponse = { status: number; text: string };

// POST JSON que nunca segue redirecionamento e recusa destino que resolva para IP não público.
export function postJsonToPublicUrl(value: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<PublicHttpResponse> {
  if (!isAllowedPublicUrl(value)) return Promise.reject(new Error("url_not_allowed"));
  const payload = Buffer.from(JSON.stringify(body));

  return new Promise((resolve, reject) => {
    const req = request(
      value,
      {
        method: "POST",
        headers: { ...headers, "content-type": "application/json", "content-length": payload.length },
        signal,
        lookup: (hostname, options, callback) => {
          dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
            if (error) return callback(error, "", 0);
            if (!addresses.length || addresses.some((item) => !isPublicIp(item.address))) {
              return callback(new Error("url_not_allowed"), "", 0);
            }
            if (options.all) return callback(null, addresses);
            return callback(null, addresses[0].address, addresses[0].family);
          });
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_RESPONSE_BYTES) {
            req.destroy(new Error("response_too_large"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(payload);
  });
}
