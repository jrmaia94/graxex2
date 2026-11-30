import ClientContactDashboard from "@/components/notify/ClientContactDashboard";
import { getClienteForNotify } from "../actions/get-clientes";
import { WApiService } from "../actions/send-message-whatsapp";

const wApi = new WApiService()

export async function clientsWithValidatedPhones(clientes: Awaited<ReturnType<typeof getClienteForNotify>>) {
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

export default async function ContatarClientesPage() {
  const clientes = await getClienteForNotify()
  const phoneValidatedClientes = await clientsWithValidatedPhones(clientes)
  return (
    <div className="flex justify-center mt-[90px]">
      <ClientContactDashboard clientes={phoneValidatedClientes} />
    </div>
  )
}