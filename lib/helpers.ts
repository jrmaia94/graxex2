export function validatePhone(phone: string): { valid: boolean, formattedPhone?: string } { //Valida apenas numeros e retorna telefone formatado

  if (!phone || phone === "") {
    return { valid: false };
  }
  const cleanedPhone = phone.toString().replace(/\D/g, "");
  const isValid = !isNaN(Number(cleanedPhone));

  if (!isValid) {
    return { valid: false };
  }

  return { valid: true, formattedPhone: cleanedPhone };
}


export const isValidPhoneNumber = async (phone: string): Promise<"success" | "failure" | "loading"> => {//Valida se existe wpp e retorna true ou false

  const { valid, formattedPhone } = validatePhone(phone)

  if (!valid || !formattedPhone) return Promise.resolve("failure")

  return fetch("/api/whatsapp/verify-contact",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        phoneNumber: formattedPhone
      })
    }
  ).then(async (result) => {
    const data = await result.json()
    if (data.success) {
      return "success"
    } else {
      return "failure"
    }
  })
};