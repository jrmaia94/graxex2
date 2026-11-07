import { Cliente, Veiculo } from "@prisma/client";
import { AlertTriangleIcon, TruckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { NotifyClient } from "./notify/notify-client";
import { Input } from "./ui/input";
import { Checkbox } from "./ui/checkbox";
import { notificarCliente } from "@/app/actions/notificar-cliente-action";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ClienteFull extends Cliente {
  veiculos: Veiculo[];
}

const CardCliente = ({ cliente }: { cliente: ClienteFull }) => {
  const [isPending, startTransition] = useTransition();
  const [isNotifying, setIsNotifying] = useState<boolean>(cliente.notificarCiclo);
  function notifyClient(e: boolean) {
    startTransition(async () => {
      await notificarCliente(e, cliente.id).then((res) => {
        setIsNotifying(res.notificarCiclo);
        toast.success(`O cliente ${cliente.name} ${!res.notificarCiclo ? "não " : ""}será listado nas notificações!`);
      }).catch((err) => {
        console.log(err);
        toast.error(`Ocorreu um erro ao atualizar os dados do cliente ${cliente.name}!`);
      })
    })
  }
  return (
    <div className={cn("flex flex-row items-center gap-2 py-4 px-2")}>
      <div className="flex justify-between w-full">
        <div className="flex flex-col items-start overflow-hidden gap-1 w-full">
          <div className="flex gap-4 w-full">
            {cliente.phone && (
              <Link
                href={`https://wa.me//${cliente.phone
                  ?.toString()
                  .replace(
                    /\D/g,
                    ""
                  )}?text=Bom%20dia!%20Vamos%20engraxar%20hoje?`}
                target="_blank"
                className="flex gap-1"
              >
                <Image
                  className="rounded-full"
                  alt="Ícone Whatsapp"
                  src="/wpp-icon.svg"
                  width={15}
                  height={15}
                />
              </Link>
            )}
            <Link
              href={`/clientes/${cliente.id}`}
              className="truncate w-full max-w-[78%]"
            >
              <h3 className=" text-lg">{cliente.name}</h3>
            </Link>
          </div>
        </div>
        <div className="flex gap-8 items-center">
          <Link href={`/dashboard/${cliente.id}`}>
            {cliente.veiculos ? (
              <div className="flex gap-2">
                <span>{cliente.veiculos.length}</span>
                <TruckIcon />
              </div>
            ) : null}
          </Link>
          <Checkbox onCheckedChange={notifyClient} checked={isNotifying} disabled={isPending} />
          <div className="flex gap-2">
            <NotifyClient cliente={cliente}>
              <AlertTriangleIcon />
            </NotifyClient>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CardCliente;
