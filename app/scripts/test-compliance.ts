import assert from "node:assert/strict";
import { canRelease, checkFixedRules } from "../src/lib/compliance";
import { hashContent, postingSlots, withSignature } from "../src/lib/editorial";
import { postPrompt } from "../src/lib/editorial-prompts";
import { sectorOf, uncheckedCouncil } from "../src/lib/professions";
import { clientProfileSchema } from "../src/lib/clients";

const veto = (sector: "advocacia" | "geral", text: string) => checkFixedRules(sector, text).filter((item) => item.level === "vedado").length > 0;
const hold = (sector: "advocacia" | "geral", text: string, material = "") => checkFixedRules(sector, text, material).length > 0;

for (const text of ["Garantimos o resultado.", "Causa ganha!", "Receba sua indenização", "Fale conosco", "Agende sua consulta", "Consulta gratuita", "Meu cliente venceu", "Conseguimos a liminar", "O melhor advogado da cidade", "Não perca o prazo", "Chame no WhatsApp", "Aumente suas chances", "Blinde seu patrimônio", "GARANTIR SEUS DIREITOS"]) assert.ok(veto("advocacia", text), `devia vetar: ${text}`);
for (const text of ["Nenhum advogado pode garantir resultado.", "Caso ocorra atraso, o banco responde.", "Um cliente de banco pode pedir o contrato.", "O consumidor recorra ao Procon", "A guarda compartilhada não é divisão de tempo.", "O nome chama atenção.", "Contratempo acontece."]) assert.deepEqual(checkFixedRules("advocacia", text), [], `falso alarme: ${text}`);
for (const text of ["Conforme a Lei 8.245/91", "Lei nº 8.245", "O art. 5º diz", "Súmula 385", "o prazo é de cinco anos", "cerca de 30% do valor", "multa de R$ 500,00", "em 15 dias"]) assert.ok(hold("advocacia", text) && !veto("advocacia", text), `devia pedir conferência: ${text}`);
assert.ok(!hold("advocacia", "O prazo é de 30 dias.", "Avisar que o prazo é de 30 dias, conferido por mim."), "citação vinda do material não segura o post");
assert.ok(hold("advocacia", "Sou especialista em família."));

// Outras profissões: convite e contato podem; promessa e dado sem fonte, não.
for (const text of ["Fale conosco pelo WhatsApp.", "Agende uma conversa.", "Orçamento sem compromisso."]) assert.deepEqual(checkFixedRules("geral", text), [], `falso alarme: ${text}`);
for (const text of ["Resultado garantido.", "Garantimos o sucesso do projeto.", "Método infalível", "Tratamento 100% seguro", "Renda garantida"]) assert.ok(veto("geral", text), `devia vetar: ${text}`);
for (const text of ["Estudos comprovam que funciona", "Meu paciente melhorou", "Essa planta cura ansiedade", "A melhor clínica da cidade", "economia de 40%"]) assert.ok(hold("geral", text) && !veto("geral", text), `devia pedir conferência: ${text}`);
assert.deepEqual(checkFixedRules("geral", "Ninguém sério garante: não existe resultado garantido, nem fórmula."), []);
assert.ok(veto("geral", "Não existe resultado garantido em geral, mas aqui o sucesso é garantido e temos lucro certo."), "negação não isenta a promessa seguinte");

assert.ok(!canRelease(checkFixedRules("advocacia", "Causa ganha")));
assert.ok(canRelease(checkFixedRules("advocacia", "O art. 5º diz")));

for (const profession of ["Advogada", "advogado trabalhista", "Consultor Jurídico", "ADVOCACIA"]) assert.equal(sectorOf(profession), "advocacia", profession);
for (const profession of ["Arquiteta", "Contador", "Consultor de RH", "Fotógrafa"]) assert.equal(sectorOf(profession), "geral", profession);
assert.equal(uncheckedCouncil("Médica dermatologista"), "CFM");
assert.equal(uncheckedCouncil("Médica veterinária"), "CFMV");
assert.equal(uncheckedCouncil("Psicóloga"), "CFP");
assert.equal(uncheckedCouncil("Fotógrafo"), null);

// Prazo e valor seguram; modo de dizer, não.
const cita = (text: string) => checkFixedRules("geral", text).length > 0;
for (const text of ["O prazo de um dia já passou.", "Peça em até uma hora.", "Vale por um ano.", "Depois de dois anos muda.", "Custa um salário mínimo.", "São três salários."]) assert.ok(cita(text), `deveria segurar: ${text}`);
for (const text of ["Um dia difícil não apaga o progresso.", "Muda de um dia para outro.", "A loja combina um salário com a atendente."]) assert.ok(!cita(text), `não deveria segurar: ${text}`);

// Doze posts seguidos não podem sair todos da mesma fôrma.
const redes = { linkedin: true, instagram: true };
assert.equal(new Set(Array.from({ length: 12 }, (_, i) => postPrompt("geral", redes, i + 1))).size, 12);
assert.ok(!postPrompt("geral", { linkedin: true, instagram: false }, 1).includes('"instagram"'));

const perfil = { professionalName: "Ana Souza", areas: "Família", networks: ["linkedin"], weekdays: [5, 1, 1, 3], postTime: "09:00", primaryColor: "#14213D", accentColor: "#C8A24A" };
assert.ok(!clientProfileSchema.safeParse({ ...perfil, profession: "Advogada", registration: "" }).success, "advogado sem OAB é recusado");
assert.ok(clientProfileSchema.safeParse({ ...perfil, profession: "Advogada", registration: "OAB/BA 12.345" }).success);
assert.deepEqual(clientProfileSchema.parse({ ...perfil, profession: "Fotógrafa" }).weekdays, [1, 3, 5]);

const slots = postingSlots("2027-01-04", [1, 3, 5], "09:00");
assert.equal(slots.length, 12);
assert.equal(slots[0].toISOString(), "2027-01-04T12:00:00.000Z");
assert.equal(slots[11].toISOString(), "2027-01-29T12:00:00.000Z");
assert.equal(postingSlots("2027-01-04", [1], "22:30")[0].toISOString(), "2027-01-05T01:30:00.000Z", "segunda 22:30 de Brasília já é terça em UTC");

const lawyer = { professionalName: "Ana Souza", profession: "Advogada", registration: "OAB/BA 12.345" };
const signed = withSignature("Texto.", lawyer, 3000);
assert.match(signed, /Ana Souza \| OAB\/BA 12\.345\nConteúdo informativo/);
assert.equal(withSignature(signed, lawyer, 3000), signed, "assinar de novo não duplica");
assert.equal(withSignature("Texto.", { professionalName: "Beto Lima", profession: "Fotógrafo", registration: "" }, 3000), "Texto.\n\nBeto Lima | Fotógrafo");
assert.throws(() => withSignature("a".repeat(2990), lawyer, 3000), /texto_longo/);
assert.notEqual(hashContent({ linkedinText: "a", instagramText: "b", artTitle: "", mediaAssetId: null }), hashContent({ linkedinText: "ab", instagramText: "", artTitle: "", mediaAssetId: null }));
console.log("Regras por profissão, assinatura e datas: OK");
process.exit(0);
