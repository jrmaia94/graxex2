import { getClienteForNotify } from "./get-clientes"
import { WApiService } from "./send-message-whatsapp"


export async function clientsWithValidatedPhones(clientes: Awaited<ReturnType<typeof getClienteForNotify>>) {
  const wApi = new WApiService()

  return await Promise.all(clientes.map(async (c) => {
    const veiculosComValidacaoDeTelefone = []
    const veiculosComTelefone = c.veiculos.filter(v => v.phoneMotorista && v.phoneMotorista !== "")
    const veiculosSemTelefone = c.veiculos.filter(v => !v.phoneMotorista || v.phoneMotorista === "")
    if (veiculosComTelefone.length > 0) {
      veiculosComValidacaoDeTelefone.push(...veiculosComTelefone.map(async (v) => ({
        ...v,
        isValidPhone: await wApi.verifyNumber({ phone: v.phoneMotorista ?? "" })
      })))
    }
    if (veiculosSemTelefone.length > 0) {
      veiculosSemTelefone.forEach(v => {
        veiculosComValidacaoDeTelefone.push({
          ...v,
          isValidPhone: false
        })
      })
    }
    return ({
      ...c,
      isValidPhone: await wApi.verifyNumber({ phone: c.phone ?? "" }),
      veiculos: await Promise.all(veiculosComValidacaoDeTelefone)
    })
  }))
}