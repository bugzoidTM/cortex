// CPF (11 dígitos) e CNPJ (14 posições, inclusive o formato alfanumérico válido desde jul/2026).
export function normalizeTaxId(value: string) {
  return value.replace(/[^0-9a-z]/gi, "").toUpperCase();
}

export function isValidTaxId(value: string) {
  const id = normalizeTaxId(value);
  if (/^\d{11}$/.test(id)) return isValidCpf(id);
  if (/^[0-9A-Z]{12}\d{2}$/.test(id)) return isValidCnpj(id);
  return false;
}

function isValidCpf(cpf: string) {
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

function isValidCnpj(cnpj: string) {
  if (/^(.)\1{13}$/.test(cnpj)) return false;
  // Cada posição vale o código ASCII menos 48: dígitos ficam 0-9 e letras começam em 17.
  const digit = (length: number) => {
    let sum = 0;
    let weight = length - 7;
    for (let i = 0; i < length; i += 1) {
      sum += (cnpj.charCodeAt(i) - 48) * weight;
      weight = weight === 2 ? 9 : weight - 1;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}
