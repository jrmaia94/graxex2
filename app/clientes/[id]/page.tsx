"use client";
import { getClienteById } from "@/app/actions/get-clientes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import InputMask from "react-input-mask";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { CreateCliente, createCliente } from "@/app/actions/post-cliente";
import { updateCliente, UpdateCliente } from "@/app/actions/update-cliente";
import { useRouter } from "next/navigation";
import Loader from "@/components/loader";
import HandleVeiculo from "@/components/veiculos/handleVeiculo";
import { TruckIcon } from "lucide-react";
import Link from "next/link";
import { isValidPhoneNumber } from "@/lib/helpers";
import { StatusBadge } from "@/components/badge-boolean";
import { SwitchNotify } from "@/components/switch-notify-client";

interface ClientePageProps {
  params: {
    id: string | number;
  };
}

interface FormState {
  id: number;
  name: string;
  CPFCNPJ: string | null;
  address: string | null;
  phone: string | null;
  ciclo: number;
  notificarCiclo: boolean
}

const initialFormState: FormState = {
  id: -1,
  name: "",
  CPFCNPJ: "",
  address: "",
  phone: "",
  ciclo: 0,
  notificarCiclo: false
};

const ClientePage = ({ params }: ClientePageProps) => {
  // Garantir que tenha usuário logado
  const { data }: { data: any } = useSession({
    required: true,
  });

  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [cliente, setCliente] = useState<UpdateCliente>();
  const [formData, setFormData] = useState<FormState>(initialFormState);
  const [typeOfDoc, setTypeOfDoc] = useState("cnpj");

  const maskDoc =
    typeOfDoc === "cpf" ? "999.999.999-99" : "99.999.999/9999-99";

  // Limpa espaços e transforma "" em null
  const clearFields = (field: string | null) => {
    if (field === "" || !field) {
      return null;
    } else {
      return field.trim().replace(/\s+/g, " ");
    }
  };

  // Lida com o envio do formulário
  const handleSubmit = (e: any) => {
    e.preventDefault();

    // Efetuando cadastro
    startTransition(() => {
      const cadCliente: CreateCliente = {
        name: clearFields(formData.name) || "",
        address: clearFields(formData.address),
        CPFCNPJ: clearFields(formData.CPFCNPJ),
        phone: clearFields(formData.phone),
        ciclo: Number(formData.ciclo) || 0,
        notificarCiclo: formData.notificarCiclo,
        //image: inputFileRef.current?.value,
      };

      if (params.id === "create" && data.user) {
        createCliente(cadCliente, data.user)
          .then((res) => {
            toast.success("Cliente cadastrado com sucesso!");
            setTimeout(() => {
              router.push(`/clientes/${res.id}`);
            }, 300);
          })
          .catch((err) => {
            console.log(err);
            toast.error("Erro ao cadastrar cliente!");
          });
      } else if (data.user && params.id !== "create") {
        updateCliente(
          { id: parseInt(params.id.toString()), ...cadCliente },
          data.user
        )
          .then((res) => {
            toast.success(`Cliente ${res.name} atualizado!`);
          })
          .catch((err) => {
            console.log(err);
            toast.error("Erro ao atualizar o cliente!");
          });
      }
    });
  };

  // Lida com o carregamento da página com parâmetros
  useEffect(() => {
    startTransition(() => {
      if (params.id !== "create" && data?.user) {
        getClienteById(parseInt(params.id.toString()), data.user)
          .then((res) => {
            if (res) setCliente(res);
          })
          .catch((err) => {
            console.log(err);
            toast.error(
              `Não foi possível encontrar o cliente com id ${params.id}!`
            );
          });
      }
    });
  }, [params, data]);

  // Atualiza inputs com os dados do cliente encontrado
  useEffect(() => {
    if (!cliente) return;
    startTransition(() => {
      const cleanDoc = cliente.CPFCNPJ || "";
      const digitsOnly = cleanDoc.replace(/\D/g, "");
      setTypeOfDoc(digitsOnly.length > 11 ? "cnpj" : "cpf");

      const { id, address, ciclo, CPFCNPJ, name, notificarCiclo, phone } = cliente;

      setFormData({
        id,
        address,
        ciclo,
        CPFCNPJ,
        name,
        notificarCiclo,
        phone
      })
    });
  }, [cliente]);

  return (
    <div className="flex justify-center mt-[90px]">
      <div className="px-8 pt-8 w-full max-w-[600px]">
        {isPending && <Loader />}
        <form
          onSubmit={handleSubmit}
          className="gap-4 flex flex-col bg-ring rounded-xl py-4 px-8 relative"
        >
          <Button
            size="icon"
            variant="ghost"
            className="text-primary-foreground"
            asChild
          >
            <Link
              href={`/dashboard/${cliente?.id}`}
              className="absolute right-6 top-6"
            >
              <TruckIcon />
            </Link>
          </Button>
          <div className="flex flex-col">
            <label className="text-primary-foreground">id</label>
            <input
              readOnly
              disabled
              value={formData.id}
              type="text"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm w-[100px]"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Nome</label>
            <input
              required
              value={formData.name}
              onChange={(e) => {
                setFormData(prev => ({ ...prev, name: e.target.value }))
              }}
              type="text"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm"
            />
          </div>
          <div className="gap-1 flex flex-col">
            <RadioGroup value={typeOfDoc} onValueChange={(val) => setTypeOfDoc(val as "cpf" | "cnpj")} className="flex flex-row">
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  className="text-primary-foreground border-primary-foreground"
                  value="cpf"
                  id="cpf"
                />
                <Label className="text-primary-foreground" htmlFor="cpf">
                  CPF
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  className="text-primary-foreground border-primary-foreground"
                  value="cnpj"
                  id="cnpj"
                />
                <Label className="text-primary-foreground" htmlFor="cnpj">
                  CNPJ
                </Label>
              </div>
            </RadioGroup>
            <InputMask
              value={formData.CPFCNPJ ?? ""}
              mask={maskDoc}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, CPFCNPJ: e.target.value }))
              }
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm w-[160px]"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Endereço</label>
            <input
              value={formData.address ?? ""}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, address: e.target.value }))
              }
              type="text"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Telefone</label>
            <div className="flex gap-2 items-center">
              <InputMask
                value={formData.phone ?? ""}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, phone: e.target.value }))
                }
                mask="+55(99)99999-9999"
                className="h-8 text-primary-foreground bg-primary p-1 rounded-sm w-[200px]"
              />
              <StatusBadge status={cliente?.phone ? isValidPhoneNumber(cliente.phone).then(res => res) : Promise.resolve("failure")} />
            </div>
          </div>
          <div className="max-w-fit flex items-center gap-2 text-primary-foreground">
            <SwitchNotify disabled={!cliente} type="client" instanceId={formData.id} notifying={formData.notificarCiclo} clientName={formData.name} />
            Notificar cliente?
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Ciclo(dias)</label>
            <input
              value={formData.ciclo}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  ciclo: Number(e.target.value),
                }))
              }
              type="number"
              className="h-8 text-primary-foreground bg-primary p-1 rounded-sm w-full max-w-[80px]"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Imagem</label>
            <Input
              disabled
              type="file"
              className="h-8 text-primary-foreground bg-primary border-none p-1"
            />
          </div>
          <div className="flex justify-between">
            <Button
              disabled={isPending}
              className="w-[100px] bg-primary"
              type="submit"
            >
              Salvar
            </Button>
            <HandleVeiculo>
              <Button type="button" variant={"ghost"} className="text-primary bg-gray-800">
                Cadastrar veículo
              </Button>
            </HandleVeiculo>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClientePage;
