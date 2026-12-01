import { notificarCliente, notificarVeiculo } from "@/app/actions/notificar-cliente-action";
import { Checkbox } from "./ui/checkbox"
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Loader2Icon } from "lucide-react";

interface SwitchNotifyProps {
  type: 'client' | 'vehicle'
  instanceId: number;
  notifying: boolean;
  clientName?: string;
  disabled?: boolean;
}

export const SwitchNotify = ({ type, instanceId, clientName, notifying, disabled = false }: SwitchNotifyProps) => {
  const [isNotifying, setIsNotifying] = useState(false)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setIsNotifying(notifying)
  }, [notifying])

  function notifyClient(e: boolean) {
    startTransition(async () => {
      switch (type) {
        case 'client':
          await notificarCliente(e, instanceId).then((res) => {
            setIsNotifying(res.notificarCiclo);
            toast.success(`O cliente ${clientName} ${!res.notificarCiclo ? "não " : ""}será listado nas notificações!`);
          }).catch((err) => {
            console.log(err);
            toast.error(`Ocorreu um erro ao atualizar os dados do cliente ${clientName}!`);
          })
          break;
        case 'vehicle':
          await notificarVeiculo(e, instanceId).then((res) => {
            setIsNotifying(res.notificarCiclo);
            toast.success(`O veículo ${!res.notificarCiclo ? "não " : ""}será listado nas notificações!`);
          }).catch((err) => {
            console.log(err);
            toast.error(`Ocorreu um erro ao atualizar os dados do veículo!`);
          })
          break;
      }
    })
  }

  return <div className="relative flex items-center gap-1">
    <Checkbox onCheckedChange={notifyClient} checked={isNotifying} disabled={isPending || disabled} />
    {isPending &&
      <div className="absolute top-1/2 -translate-y-1/2 z-50 left-1/2 -translate-x-1/2">
        <Loader2Icon className="animate-spin" size={18} />
      </div>
    }
  </div>
}