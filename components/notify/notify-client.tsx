"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { Switch } from "../ui/switch"
import { Button } from "../ui/button"
import { Cliente } from "@prisma/client"
import { atualizarCicloDeCliente } from "@/app/actions/notificar-cliente-action"
import { toast } from "sonner"

export function NotifyClient({ children, cliente }: { children: React.ReactNode, cliente: Cliente }) {
  const [replicarPara, setReplicarPara] = useState<"cliente" | "veiculos">("cliente")
  const [ciclo, setCiclo] = useState<number>(cliente.ciclo)
  const [isOpen, setIsOpen] = useState<boolean>(false)

  function atualizarDados() {
    if (ciclo > 0) {
      atualizarCicloDeCliente(ciclo, cliente.id, replicarPara === "veiculos").then(() => {
        toast.success("Dados atualizados com sucesso.")
        setIsOpen(false)
      }).catch(err => {
        console.log(err);
        toast.error("Erro ao atualizar dados.")
      })
    } else {
      toast.error("O intervalo de dias deve ser maior que 0.")
    }
  }
  return (
    <Dialog open={isOpen} onOpenChange={e => setIsOpen(e)}>
      <DialogTrigger>
        {children}
      </DialogTrigger>
      <DialogContent>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Intervalo de ciclo de engraxamento para o cliente {cliente.name}
            </DialogTitle>
            <DialogDescription>
              Preencha o intervalo de dias para notificar esse cliente. Esse valor sobrescreverá o campo &quot;ciclo&quot; no cadastro do cliente/veículo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-8 w-full">
            <div className="flex flex-col items-center space-y-2 w-[30%]">
              <Label>Intervalo de dias</Label>
              <Input type="number" className="bg-white text-black" value={ciclo} onChange={(e) => setCiclo(Number(e.target.value))} />
            </div>
            <div className="flex flex-col items-center space-y-2 w-[70%] justify-between">
              <Label htmlFor="tipo_replicacao">{replicarPara === "cliente" ? "Registrar para o cliente" : "Registrar para o cliente e replicar para todos os veículos vinculados"}</Label>
              <Switch className="bg-primary!" color="white" id="tipo_replicacao" checked={replicarPara === "veiculos"} onCheckedChange={(checked) => setReplicarPara(checked ? "veiculos" : "cliente")} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={atualizarDados} type="button">Aplicar</Button>
          </DialogFooter>
        </DialogContent>
      </DialogContent>
    </Dialog>
  )
}