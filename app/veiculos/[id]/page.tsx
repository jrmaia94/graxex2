"use client";
import { Button } from "@/components/ui/button";
import InputMask from "react-input-mask";
import { useSession } from "next-auth/react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { updateVeiculo } from "@/app/actions/update-veiculo";
import { createVeiculo } from "@/app/actions/post-veiculo";
import { Cliente, Veiculo } from "@prisma/client";
import Loader from "@/components/loader";
import Link from "next/link";
import SendImage from "@/components/send-image";
import { ComboboxClientes } from "@/components/combox-cliente";
import { getAllClientes } from "@/app/actions/get-clientes";
import { VeiculoFull } from "@/app/page";
import { getAllVeiculos } from "@/app/actions/get-veiculos";
import { SwitchNotify } from "@/components/switch-notify-client";
import { StatusBadge } from "@/components/badge-boolean";
import { isValidPhoneNumber } from "@/lib/helpers";

interface VeiculoPageProps {
  params: {
    id: string | number;
  };
}

interface VeiculoFoto {
  modelo: string;
  fabricante: string;
  cor: string;
  empresa: string;
  placa: string;
  numero_da_frota: string;
}

interface FormState {
  id: number;
  modelo: string;
  fabricante: string | null;
  cor: string | null;
  placa: string;
  frota: string | null;
  notificarCiclo: boolean;
  observacao: string | null;
  nomeMotorista: string | null;
  phoneMotorista: string | null;
  numEixos: number;
  ciclo: number;
}

const initialFormState: FormState = {
  id: -1,
  modelo: "",
  fabricante: "",
  cor: "",
  placa: "",
  frota: "",
  notificarCiclo: false,
  ciclo: 25,
  nomeMotorista: "",
  numEixos: 0,
  observacao: "",
  phoneMotorista: ""
};

const VeiculoPage = ({ params }: VeiculoPageProps) => {
  // Garantir que tenha usuário logado
  const { data }: { data: any } = useSession({
    required: true,
  });

  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [veiculo, setVeiculo] = useState<VeiculoFull>();
  const [veiculos, setVeiculos] = useState<VeiculoFull[]>([]);
  const [fabricantes, setFabricantes] = useState<string[]>([]);
  const [modelos, setModelos] = useState<string[]>([]);
  const [veiculoFoto, setVeiculoFoto] = useState<VeiculoFoto | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [selectedCliente, setSelectedCliente] = useState<number>(-1);

  const [formData, setFormData] = useState<FormState>(initialFormState);


  const [isCreate, setIsCreate] = useState(false);

  // Controle do formulário
  /*   const inputIDRef = useRef<any>(null);
    const inputModeloRef = useRef<any>(null);
    const inputFabricanteRef = useRef<any>(null);
    const inputPlacaRef = useRef<any>(null);
    const inputCorRef = useRef<any>(null);
    const selectEixosRef = useRef<any>(null);
    const inputDocumentRef = useRef<any>(null);
    const inputFrotaRef = useRef<any>(null);
    const inputObsRef = useRef<any>(null);
    const inputNomeMotoRef = useRef<any>(null);
    const inputPhoneMotoRef = useRef<any>(null);
    const inputFreqServicosRef = useRef<any>(null); */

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
    // Limpa espaços e transforma "" em null

    // Efetuando cadastro
    startTransition(() => {
      const cadVeiculo: Pick<
        Veiculo,
        | "clienteId"
        | "cor"
        | "fabricante"
        | "frota"
        | "modelo"
        | "nomeMotorista"
        | "numEixos"
        | "observacao"
        | "phoneMotorista"
        | "placa"
        | "ciclo"
        | "notificarCiclo"
      > = {
        clienteId: selectedCliente,
        modelo: clearFields(formData.modelo) || "",
        fabricante: clearFields(formData.fabricante),
        placa: clearFields(formData.placa)?.toUpperCase() || "",
        cor: clearFields(formData.cor),
        frota: clearFields(formData.frota),
        observacao: clearFields(formData.observacao),
        nomeMotorista: clearFields(formData.nomeMotorista),
        phoneMotorista: clearFields(formData.phoneMotorista),
        numEixos: formData.numEixos,
        ciclo: formData.ciclo,
        notificarCiclo: formData.notificarCiclo
      };

      params.id === "create"
        ? data?.user &&
        createVeiculo(cadVeiculo, data.user)
          .then((res) => {
            toast.success("Veículo cadastrado com sucesso!");
            router.push(`/veiculos/${res.id}`);
          })
          .catch((err) => {
            console.log(err);
            toast.error("Erro ao cadastrar cliente!");
          })
        : data?.user &&
        updateVeiculo(
          { id: parseInt(params.id.toString()), ...cadVeiculo },
          data.user
        )
          .then((res) => {
            toast.success("Veículo atualizado!");
          })
          .catch((err) => {
            console.log(err);
            toast.error("Erro ao atualizar o veículo!");
          });
    });
  };

  // Lida com o carregamento da página com parâmetros
  useEffect(() => {
    startTransition(() => {
      if (data?.user) {
        getAllClientes(data.user)
          .then((res) => {
            setClientes(res);
          })
          .catch((err) => {
            console.log(err);
          });

        getAllVeiculos(data.user)
          .then((res) => {
            setVeiculos(res);
          })
          .catch((err) => {
            console.log(err);
          });
      }
    });
  }, [data]);

  useEffect(() => {
    veiculos.length > 0 &&
      startTransition(() => {
        let fabs = [];
        let models = [];
        for (let item of veiculos) {
          item.fabricante && fabs.push(item.fabricante.toUpperCase());
          item.modelo && models.push(item.modelo.toUpperCase());
        }
        fabs = [...new Set(fabs)];
        models = [...new Set(models)];
        setFabricantes(fabs);
        setModelos(models);
        if (params.id !== "create") {
          setIsCreate(false);

          let localVeiculo = veiculos.find(
            (item) => item.id === parseInt(params.id.toString())
          );
          localVeiculo
            ? setVeiculo(localVeiculo)
            : toast.error(
              `Não foi possível encontrar o veiculo com id ${params.id}!`
            );
        } else {
          setIsCreate(true);
        }
      });
  }, [params, veiculos]);

  // Atualiza inputs com os dados do cliente encontrado
  useEffect(() => {
    if (veiculo) {
      startTransition(() => {
        const { ciclo, cor, fabricante, modelo, nomeMotorista, numEixos, observacao, phoneMotorista, placa, frota, id, notificarCiclo, } = veiculo
        setSelectedCliente(veiculo.clienteId);
        setFormData({
          id,
          ciclo,
          modelo,
          notificarCiclo,
          numEixos,
          placa,
          cor,
          fabricante,
          frota,
          nomeMotorista,
          observacao,
          phoneMotorista
        })
      });
    }
  }, [veiculo]);

  // Lida com a mascara do input CPF/CNPJ

  useEffect(() => {
    veiculoFoto &&
      startTransition(() => {
        const { cor, modelo, numero_da_frota, placa } = veiculoFoto
        setFormData((prev) => ({
          ...prev,
          modelo,
          fabricante: veiculoFoto.fabricante.toUpperCase(),
          placa,
          cor,
          frota: numero_da_frota
        }))
      });
  }, [veiculoFoto]);

  return (
    <div className="flex justify-center mt-[90px]">
      <div className="px-8 pt-8 w-full max-w-[600px]">
        {isPending && <Loader />}
        <form
          onSubmit={handleSubmit}
          className="gap-4 flex flex-col bg-ring rounded-xl py-4 px-8"
        >
          {isCreate && <SendImage setVeiculoFoto={setVeiculoFoto} />}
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
            <label className="text-primary-foreground">Cliente</label>
            {!isCreate && (
              <select
                className="h-8 bg-primary text-primary-foreground p-1 rounded-sm"
                value={selectedCliente}
                onChange={(e) => setSelectedCliente(parseInt(e.target.value))}
              >
                <option value={-1}>Selecione um cliente</option>
                {clientes?.map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.name}
                  </option>
                ))}
              </select>
            )}
            {isCreate && (
              <ComboboxClientes
                selectedCliente={selectedCliente}
                setSelectedCliente={setSelectedCliente}
                clientes={clientes}
              />
            )}
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Fabricante</label>
            <input
              value={formData.fabricante ?? ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, fabricante: e.target.value }))}
              type="text"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm"
              list="list-fabricante"
            />
            <datalist id="list-fabricante">
              {fabricantes.map((item, index) => {
                return <option value={item} key={index}></option>;
              })}
            </datalist>
          </div>
          <div className="flex flex-col">
            <label className="text-primary-foreground">Modelo</label>
            <input
              list="list-modelos"
              required
              value={formData.modelo ?? ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, modelo: e.target.value }))}
              type="text"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm"
            />
            <datalist id="list-modelos">
              {modelos.map((item, index) => {
                return <option value={item} key={index}></option>;
              })}
            </datalist>
          </div>
          <div className="flex justify-between gap-2">
            <div className="flex flex-col">
              <label className="text-primary-foreground">Placa</label>
              <InputMask
                value={formData.placa ?? ""}
                mask="aaa-9*99"
                className="h-8 text-primary-foreground bg-primary p-1 rounded-sm w-full max-w-[150px]"
                onChange={(e) => setFormData((prev) => ({ ...prev, placa: e.target.value.toUpperCase() }))}
              />
            </div>
            <div className="flex flex-col">
              <label className="text-primary-foreground">Cor</label>
              <input
                type="text"
                className="h-8 bg-primary text-primary-foreground p-1 rounded-sm w-[60px]"
                value={formData.cor ?? ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, cor: e.target.value }))}
              />
            </div>
            <div className="flex flex-col">
              <label className="text-primary-foreground">Frota</label>
              <input
                type="text"
                className="h-8 bg-primary text-primary-foreground p-1 rounded-sm w-[70px]"
                value={formData.frota ?? ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, frota: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <div className="flex flex-col">
              <label className="text-primary-foreground">Obs</label>
              <input
                type="text"
                className="h-8 bg-primary text-primary-foreground p-1 rounded-sm w-full"
                value={formData.observacao ?? ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, observacao: e.target.value }))}
              />
            </div>
            <div className="flex flex-col">
              <label className="text-primary-foreground">Eixos</label>
              <select
                className="text-primary-foreground h-8 p-1 rounded-sm w-[100px]"
                name="eixos"
                id="eixos"
                value={formData.numEixos ?? 2}
                onChange={(e) => setFormData((prev) => ({ ...prev, numEixos: parseInt(e.target.value) }))}
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
                <option value={5}>5</option>
                <option value={6}>6</option>
                <option value={7}>7</option>
                <option value={8}>8</option>
                <option value={9}>9</option>
              </select>
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <div className="flex flex-col">
              <label className="text-primary-foreground">
                Nome do motorista
              </label>
              <input
                value={formData.nomeMotorista ?? ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, nomeMotorista: e.target.value }))}
                type="text"
                className="h-8 bg-primary text-primary-foreground p-1 rounded-sm max-w-[250px] w-full"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-primary-foreground">
                Telefone do motorista
              </label>
              <div className="flex gap-2 items-center">
                <InputMask
                  value={formData.phoneMotorista ?? ""}
                  onChange={(e) => setFormData((prev) => ({ ...prev, phoneMotorista: e.target.value }))}
                  mask="+55(99)99999-9999"
                  className="h-8 text-primary-foreground bg-primary p-1 rounded-sm max-w-[200px] w-full"
                />
                <StatusBadge status={formData.phoneMotorista ? isValidPhoneNumber(formData.phoneMotorista).then(res => res) : Promise.resolve("failure")} />
              </div>
            </div>
          </div>
          <div className="max-w-fit flex items-center gap-2 text-primary-foreground">
            <SwitchNotify type="vehicle" instanceId={formData.id} notifying={formData.notificarCiclo} disabled={!veiculo} />
            Notificar veículo?
          </div>

          <div className="flex flex-col">
            <label className="text-primary-foreground">Ciclo(dias)</label>
            <input
              type="number"
              className="h-8 bg-primary text-primary-foreground p-1 rounded-sm max-w-[80px] w-full"
              value={formData.ciclo ?? ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, ciclo: Number(e.target.value) }))}
            />
          </div>
          <div className="flex gap-10 items-center">
            <Button
              disabled={isPending}
              className="w-[100px] bg-primary"
              type="submit"
            >
              Salvar
            </Button>
            <Link className="text-blue-400" href="/veiculos/create">
              Novo
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default VeiculoPage;
