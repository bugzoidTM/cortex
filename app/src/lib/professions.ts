// Perfil de regras de cada profissão. A profissão é texto livre; o perfil sai dela por código,
// para que ninguém escape das regras do próprio conselho escolhendo outra opção.
export type Sector = "advocacia" | "geral";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function sectorOf(profession: string): Sector {
  return /advog|advocacia|juridic|jurista/.test(normalize(profession)) ? "advocacia" : "geral";
}

export const OAB_FORMAT = /^OAB\/[A-Z]{2}\s*(n[º°.]?\s*)?\d[\d.]*(-?[A-Z])?$/;

// Profissões com conselho que regula publicidade e cujas normas ainda não viraram regra aqui.
// Recebem a revisão geral e um aviso para a leitura humana. Ao conferir uma norma na fonte,
// crie o perfil dela em compliance.ts e tire a profissão desta lista.
const COUNCILS: Array<[RegExp, string]> = [
  [/medic(o|a|ina)(?!.*veterin)|cirurgia plastica|dermatolog|psiquiatr|pediatr|cardiolog|ginecolog|ortopedist/, "CFM"],
  [/veterin/, "CFMV"],
  [/dentist|odontolog|ortodont/, "CFO"],
  [/psicolog/, "CFP"],
  [/nutricion/, "CFN"],
  [/fisioterap|terapeuta ocupacional/, "COFFITO"],
  [/fonoaudiolog/, "CFFa"],
  [/enfermeir|enfermagem/, "Cofen"],
  [/farmaceut/, "CFF"],
  [/biomedic/, "CFBM"],
  [/educador fisic|educacao fisica|personal/, "Confef"],
  [/contador|contabil/, "CFC"],
  [/corretor(a)? de imove/, "Cofeci"],
  [/engenheir|agronom/, "Confea"],
  [/arquitet/, "CAU"],
];

export function uncheckedCouncil(profession: string): string | null {
  const name = normalize(profession);
  return COUNCILS.find(([rule]) => rule.test(name))?.[1] ?? null;
}
