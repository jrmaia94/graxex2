import ClientContactDashboard from "@/components/notify/ClientContactDashboard";
import { getClienteForNotify } from "../actions/get-clientes";
import { clientsWithValidatedPhones } from "../actions/validatePhones";

export default async function ContatarClientesPage() {
  const clientes = await getClienteForNotify()
  const phoneValidatedClientes = await clientsWithValidatedPhones(clientes)
  return (
    <div className="flex justify-center mt-[90px]">
      <ClientContactDashboard clientes={phoneValidatedClientes} />
    </div>
  )
}