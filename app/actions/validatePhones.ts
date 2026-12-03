import { revalidatePath } from "next/cache"
import { getClienteForNotify } from "./get-clientes"
import { WApiService } from "./send-message-whatsapp"

const wApi = new WApiService()

export async function clientsWithValidatedPhones(clientes: Awaited<ReturnType<typeof getClienteForNotify>>) {
  return await Promise.all(clientes.map(async (c) => {
    const veiculosComValidacaoDeTelefone = []
    const veiculosComTelefone = c.veiculos.filter(v => v.phoneMotorista && v.phoneMotorista !== "")
    const veiculosSemTelefone = c.veiculos.filter(v => !v.phoneMotorista || v.phoneMotorista === "")
    if (veiculosComTelefone.length > 0) {
      for (const v of veiculosComTelefone) {
        const isValidPhone = await wApi.verifyNumber({ phone: v.phoneMotorista ?? "" })
        veiculosComValidacaoDeTelefone.push({ ...v, isValidPhone })
      }
    }
    if (veiculosSemTelefone.length > 0) {
      for (const v of veiculosSemTelefone) {
        veiculosComValidacaoDeTelefone.push({
          ...v,
          isValidPhone: false
        })
      }
    }
    const isValidPhoneOfClient = await wApi.verifyNumber({ phone: c.phone ?? "" })
    revalidatePath("/")
    return ({
      ...c,
      isValidPhone: isValidPhoneOfClient,
      veiculos: [...veiculosComValidacaoDeTelefone]
    })
  }))
}