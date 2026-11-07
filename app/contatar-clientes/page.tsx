import ClientContactDashboard from "@/components/notify/ClientContactDashboard";
import { getClienteForNotify } from "../actions/get-clientes";

export default async function ContatarClientesPage() {
  const clientes = await getClienteForNotify();
  return (
    <div className="flex justify-center mt-[90px]">
      <ClientContactDashboard clientes={clientes} />
    </div>
  )
}