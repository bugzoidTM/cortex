import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { getMediaAsset, storeMediaAsset } from "./media";

// Arte do post com a marca do cliente: composição fixa, sem imagem de IA. Sem custo
// por peça e com o nome e o registro sempre legíveis.
const SIZE = 1080;
const FONTS = join(process.cwd(), "src/lib/fonts");
let fonts: Promise<Array<{ name: string; data: Buffer; weight: 500 | 700 }>> | null = null;

function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(FONTS, "PlayfairDisplay-Bold.ttf")).then((data) => ({ name: "Titulo", data, weight: 700 as const })),
    readFile(join(FONTS, "Inter-Medium.ttf")).then((data) => ({ name: "Texto", data, weight: 500 as const })),
  ]);
  return fonts;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

type Node = { type: string; props: Record<string, unknown> };
const box = (style: Record<string, unknown>, children?: unknown): Node => ({ type: "div", props: { style: { display: "flex", ...style }, children } });

export type ArtProfile = { professionalName: string; profession: string; registration: string; primaryColor: string; accentColor: string; logoAssetId: string | null };

export async function renderPostArt(tenantId: string, title: string, profile: ArtProfile): Promise<string> {
  const background = profile.primaryColor;
  const ink = contrast(background, "#FFFFFF") >= contrast(background, "#111111") ? "#FFFFFF" : "#111111";
  // Cor de destaque ilegível sobre o fundo cede lugar à cor do texto.
  const accent = contrast(background, profile.accentColor) >= 2 ? profile.accentColor : ink;
  const logo = profile.logoAssetId ? await getMediaAsset(profile.logoAssetId) : null;
  const fontSize = title.length <= 40 ? 104 : title.length <= 70 ? 86 : title.length <= 100 ? 72 : 60;

  const { ImageResponse } = await import("next/og.js");
  const element = box({ width: "100%", height: "100%", flexDirection: "column", justifyContent: "space-between", background, color: ink, padding: 96 }, [
    box({ width: 132, height: 12, background: accent }),
    box({ fontFamily: "Titulo", fontWeight: 700, fontSize, lineHeight: 1.14, letterSpacing: -1 }, title),
    box({ alignItems: "center", justifyContent: "space-between", width: "100%" }, [
      box({ flexDirection: "column", fontFamily: "Texto", fontWeight: 500 }, [
        box({ fontSize: 36 }, profile.professionalName),
        box({ fontSize: 28, marginTop: 8, color: accent }, profile.registration || profile.profession),
      ]),
      ...(logo
        ? [{ type: "img", props: { src: `data:${logo.mimeType};base64,${logo.bytes.toString("base64")}`, height: 110, style: { maxWidth: 300, objectFit: "contain" } } }]
        : []),
    ]),
  ]);
  const image = new ImageResponse(element as never, { width: SIZE, height: SIZE, fonts: (await loadFonts()).map((font) => ({ ...font, data: font.data as unknown as ArrayBuffer, style: "normal" as const })) });
  // JPEG porque o Instagram não aceita PNG.
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 90 }).toBuffer();
  return storeMediaAsset(tenantId, new Uint8Array(jpeg).buffer, "image/jpeg", true);
}

// Logo enviado pelo operador: normaliza para PNG de até 600 px, o que também descarta
// metadados e qualquer coisa que não seja imagem de verdade.
export async function normalizeLogo(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const png = await sharp(Buffer.from(bytes), { limitInputPixels: 40_000_000 }).resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  return new Uint8Array(png).buffer;
}
