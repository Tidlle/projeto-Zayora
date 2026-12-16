/**
 * Validação e normalização de documentos (CPF), telefone/WhatsApp e chaves Pix.
 */

export function onlyDigits(input: string): string {
  return input.replace(/\D/g, "");
}

/** Valida os dois dígitos verificadores de um CPF brasileiro (11 dígitos). */
export function isValidCPF(raw: string): boolean {
  const digits = onlyDigits(raw);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  const calcDigit = (sliceLen: number) => {
    let sum = 0;
    for (let i = 0; i < sliceLen; i++) {
      sum += Number(digits[i]) * (sliceLen + 1 - i);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return (
    calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10])
  );
}

/** Formata 11 dígitos como 000.000.000-00. */
export function formatCPF(raw: string): string {
  const d = onlyDigits(raw);
  if (d.length !== 11) return raw;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Mascara o CPF para exibição parcial (***.456.789-**). */
export function maskCPF(raw: string): string {
  const d = onlyDigits(raw);
  if (d.length !== 11) return "***.***.***-**";
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

/** Normaliza telefone brasileiro (DDD + 8 ou 9 dígitos => 10 ou 11 dígitos). */
export function normalizePhone(raw: string): string | null {
  let d = onlyDigits(raw);
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    d = d.slice(2);
  }
  if (d.length !== 10 && d.length !== 11) return null;
  return d;
}

export function formatPhone(raw: string): string {
  const d = onlyDigits(raw);
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return raw;
}

/**
 * Se a chave Pix parecer um CPF (11 dígitos puros ou formatado como CPF),
 * exige que seja idêntica ao CPF titular da conta.
 */
export function validatePixKeyAgainstUser(
  pixKey: string,
  userCpfDigits: string | null,
): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = pixKey.trim();
  if (!trimmed) return { ok: false, error: "Informe uma chave Pix válida." };

  const digits = onlyDigits(trimmed);
  const looksLikeCpf =
    !trimmed.startsWith("+") &&
    digits.length === 11 &&
    !/[a-zA-Z@]/.test(trimmed);

  if (looksLikeCpf && isValidCPF(digits)) {
    if (userCpfDigits && digits !== userCpfDigits) {
      return {
        ok: false,
        error:
          "Quando a chave Pix for um CPF, ela precisa ser do mesmo CPF cadastrado na sua conta.",
      };
    }
    return { ok: true, normalized: digits };
  }

  return { ok: true, normalized: trimmed };
}
