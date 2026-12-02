"use client";

import React, { useState, useMemo, useEffect, useRef, useTransition } from "react";
import {
  Search,
  Car,
  AlertTriangle,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Phone,
  Users,
  CheckCircle2,
  Clock,
  X,
  ShieldAlert,
  SlidersHorizontal,
  User2Icon,
  Truck,
  CheckCheckIcon,
  EditIcon
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Checkbox } from "../ui/checkbox";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { toast } from "sonner";
import Link from "next/link";
import { StatusBadge } from "../badge-boolean";
import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog";
import { clientsWithValidatedPhones } from "@/app/actions/validatePhones";

type removeItemProps = {
  id: number,
  clientId: number,
  type: string,
  phone: string,
  nome: string,
  n_veiculo: number,
  isValidPhone: boolean,
  veiculos: number[] | null
}

const getVeiculosComAtrasosDefinidos = (client: ClientType) => client.veiculos.map(v => {
  const ciclo = v.ciclo > 0 ? v.ciclo : client.ciclo > 0 ? client.ciclo : 25;
  const dataUltimoAtendimento = v.dataUltimoAtendimento;
  let diasDesdeUltAtend = 0;
  if (!dataUltimoAtendimento) {
    diasDesdeUltAtend = -99
  } else {
    diasDesdeUltAtend = Math.ceil((new Date().getTime() - dataUltimoAtendimento.getTime()) / (1000 * 60 * 60 * 24));
  }

  let atraso = diasDesdeUltAtend > ciclo ? diasDesdeUltAtend - ciclo : 0;

  return {
    nome: v.nomeMotorista && v.nomeMotorista !== "" ? v.nomeMotorista : client.name,
    veiculoId: v.id,
    veiculo: v,
    ciclo: ciclo,
    diasDesdeUltAtend,
    dataUltimoAtendimento,
    atraso
  }
}).sort((a, b) => b.atraso - a.atraso)

const buildMessage = (message: string, nomeDestinatário: string, dias_ulti_atend_cliente: number, veiculo?: { frota?: string, fabricante?: string, modelo: string, placa: string, data_ulti_atend: Date, dias_ulti_atend: number }[] | null) => {
  const firstMessage = message.split("{{LIST}}")[0].replaceAll("{{NOME}}", nomeDestinatário).replaceAll("{{DIAS}}", dias_ulti_atend_cliente.toString())
  const secondMessage = message.split("{{LIST}}")[1]?.trim()

  const veiculoExample = [
    {
      frota: '01',
      fabricante: 'VOLVO',
      modelo: 'FH16',
      placa: 'ABC-1D23',
      dias_ulti_atend: 99,
      data_ulti_atend: Intl.DateTimeFormat("pt-BR").format(new Date(Date.now() - (99 * 24 * 60 * 60 * 1000)))
    }
  ];

  const veiculoForMessage = veiculo ?? veiculoExample

  let updatedMessage = firstMessage;

  const variables = {
    "{{FROTA_VEICULO}}": "frota",
    "{{FABRICANTE_VEICULO}}": "fabricante",
    "{{MODELO_VEICULO}}": "modelo",
    "{{PLACA_VEICULO}}": "placa",
    "{{DIAS}}": "dias_ulti_atend",
    "{{DATA_ULT}}": "data_ulti_atend"
  } as const;

  if (secondMessage) {
    veiculoForMessage.forEach(v => {
      let updatedSecondMessage = secondMessage;
      (Object.keys(variables) as Array<keyof typeof variables>).forEach((key) => {
        // 1. Pegamos a propriedade correspondente do objeto variables
        const propName = variables[key];
        // 2. Buscamos o valor no veiculoExample
        let value = v[propName];

        if (propName === "frota" && !value) {
          updatedSecondMessage = updatedSecondMessage.replace(" - ", "");
        }
        if (propName === "dias_ulti_atend" && value === -99) {
          value = "Sem atendimento"
        } else if (propName === "dias_ulti_atend") {
          value = value?.toString() + " dias"
        }

        //dias desde a últ. lub
        // 3. Atualizamos a 'updatedMessage' (e convertemos para String caso seja número)
        updatedSecondMessage = updatedSecondMessage.replace(key, String(value));
      });
      updatedMessage = updatedMessage + "\n\t" + updatedSecondMessage;
    })
  }


  return updatedMessage;
};

type ClientType = Awaited<ReturnType<typeof clientsWithValidatedPhones>>[number]

interface VariacaoClientType extends Omit<ClientType, "veiculos"> {
  veiculos: ReturnType<typeof getVeiculosComAtrasosDefinidos>
}

export default function ClientContactDashboard({ clientes }: { clientes: ClientType[] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [delayFilter, setDelayFilter] = useState("all");
  const [selectedClients, setSelectedClients] = useState<number[]>([]);
  const [selectedVeiculos, setSelectedVeiculos] = useState<number[]>([]);
  const [expandedClients, setExpandedClients] = useState<number[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [singleTargetClient, setSingleTargetClient] = useState<VariacaoClientType | null>(null);
  const defaultMessage = `E aí, blz?\nPassando pra te avisar que fizemos a última lubrificação há {{DIAS}} dias.\n\nVeículo(s):{{LIST}}\n\t* Modelo: {{FABRICANTE_VEICULO}} - {{MODELO_VEICULO}}\n\t  Frota: {{FROTA_VEICULO}}\n\t   Placa: {{PLACA_VEICULO}}\n\t   {{DATA_ULT}} - {{DIAS}}\n\nBora engraxar?`
  const defaultMessageWithoutVeiculos = `E aí, blz?\nPassando pra te avisar que fizemos a última lubrificação há {{DIAS}} dias.\n\nBora engraxar?`
  const [customMessage, setCustomMessage] = useState(defaultMessage);
  const [viewMessage, setViewMessage] = useState(buildMessage(defaultMessage, "Cliente", 99));
  const [sendingState, setSendingState] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [incluirVeiculos, setIncluirVeiculos] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition()

  const removeItem = (clienteId: number, veiculoId: number, isLastVeiculo: boolean) => {
    setSelectedVeiculos(prev => {
      if (prev.length === 1) {
        setSelectedClients([])
      } else if (isLastVeiculo) {
        setSelectedClients(prev => prev.filter(id => id !== clienteId))
      }
      return prev.filter(id => id !== veiculoId)
    });
  }

  useEffect(() => {
    setCustomMessage(incluirVeiculos ? defaultMessage : defaultMessageWithoutVeiculos);
  }, [incluirVeiculos])

  useEffect(() => {
    if (textareaRef.current) {
      // Reseta a altura para recalcular corretamente se o texto diminuir
      textareaRef.current.style.height = 'auto';
      // Define a nova altura baseada no scrollHeight
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [viewMessage]);

  useEffect(() => {
    setViewMessage(buildMessage(customMessage, "Cliente", 99))
  }, [customMessage])

  useEffect(() => {
    if (isModalOpen) {
      setViewMessage(prev => prev + ' ')
      //setViewMessage(prev => prev.slice(0, -1))
    }
  }, [isModalOpen])

  // Helpers  
  const getCriticalVehicles = (client: ClientType) => client.veiculos.filter(v => {
    const ciclo = v.ciclo > 0 ? v.ciclo : client.ciclo;
    const dataUltimoAtendimento = v.dataUltimoAtendimento;
    if (!dataUltimoAtendimento) {
      return true
    } else if (((new Date().getTime() - dataUltimoAtendimento.getTime()) / (1000 * 60 * 60 * 24)) > ciclo) {
      return true
    } else {
      return false
    }
  })

  // Filtros
  const filteredClients = useMemo(() => {
    return clientes.map(c => {
      const veiculos = getVeiculosComAtrasosDefinidos(c)
      return {
        ...c,
        veiculos
      }
    }).filter((client) => {
      const matchesSearch =
        client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.phone?.includes(searchTerm) ||
        client.veiculos.some(
          (v) =>
            v.veiculo.modelo.toLowerCase().includes(searchTerm.toLowerCase()) ||
            v.veiculo.placa.toLowerCase().includes(searchTerm.toLowerCase())
        );

      const atrasos = client.veiculos.map((v) => v.diasDesdeUltAtend);
      let matchesDelay = true;

      if (delayFilter === "1-15") matchesDelay = atrasos.some((a) => a >= 1 && a <= 15);
      else if (delayFilter === "16-30") matchesDelay = atrasos.some((a) => a >= 16 && a <= 30);
      else if (delayFilter === "31-60") matchesDelay = atrasos.some((a) => a >= 31 && a <= 60);
      else if (delayFilter === "60+") matchesDelay = atrasos.some((a) => a > 60);

      return matchesSearch && matchesDelay;
    });
  }, [searchTerm, delayFilter]);

  // Estatísticas Rápidas
  const stats = useMemo(() => {
    const totalVehicles = clientes.flatMap((cliente) => cliente.veiculos).length;
    const criticalClients = clientes.filter((c) => getCriticalVehicles(c).length > 0).length;
    return {
      totalClients: clientes.length,
      totalVehicles,
      criticalClients
    };
  }, []);

  // Handlers de Seleção
  const handleSelectAll = () => {
    if (selectedClients.length === filteredClients.length) {
      setSelectedClients([]);
    } else {
      setSelectedClients(filteredClients.map((c) => c.id));
    }
  };

  const handleSelectClient = (clientId: number) => {
    setSelectedClients((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]
    );
  };

  const toggleExpandClient = (clientId: number) => {
    setExpandedClients((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]
    );
  };

  const openModalForSingle = (client: VariacaoClientType) => {
    setSingleTargetClient(client);
    setSelectedClients([client.id]);
    setIsModalOpen(true);
  };

  const openModalForBatch = () => {
    setSingleTargetClient(null);
    setIsModalOpen(true);
  };

  const handleSendWhatsApp = async () => {
    setSendingState(true);

    startTransition(async () => {
      for (const id of selectedClients) {
        const c = clientes.find(cl => cl.id === id)
        if (c) {
          const veiculosComMotorista = c.veiculos.filter(v => v.isValidPhone && selectedVeiculos.includes(v.id)).map(v => v.id)
          const veiculosSemMotorista = c.veiculos.filter(v => !v.isValidPhone && selectedVeiculos.includes(v.id)).map(v => v.id)
          const veiculosComInfos = getVeiculosComAtrasosDefinidos(c)
          const responses: any[] = []

          for (const idV of veiculosComMotorista) {
            const v = veiculosComInfos.find(item => item.veiculoId === idV)
            if (!v) return;
            const message = buildMessage(
              customMessage,
              v.nome,
              v.diasDesdeUltAtend,
              [
                {
                  dias_ulti_atend: v.diasDesdeUltAtend,
                  fabricante: v.veiculo.fabricante ?? "",
                  frota: v.veiculo.frota ?? "",
                  modelo: v.veiculo.modelo,
                  placa: v.veiculo.placa,
                  data_ulti_atend: v.veiculo.dataUltimoAtendimento ?? new Date()
                }
              ]
            )

            if (!v.veiculo.isValidPhone) {
              toast.error(`Telefone do motorista ${v.veiculo.nomeMotorista} inválido`)
              return;
            }

            const response = await fetch("/api/whatsapp/send-text", {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                clientId: v.veiculo.clienteId,
                veiculos: [v.veiculoId],
                phone: v.veiculo.phoneMotorista?.toString()
                  .replace(
                    /\D/g,
                    ""
                  ),
                message
              })
            });

            responses.push(await response.json());
          }

          if (veiculosSemMotorista.length > 0) {
            let phone = c.phone
              ?.toString()
              .replace(
                /\D/g,
                ""
              )

            if (!phone) {
              toast.error(`Telefone do cliente ${c.name} inválido`)
              setSendingState(false);
              setSendSuccess(false);
              return;
            }
            const veiculos = veiculosComInfos.filter(veiculo => veiculosSemMotorista.includes(veiculo.veiculoId));
            if (veiculos.length > 0) {
              const message = buildMessage(
                customMessage,
                c.name,
                veiculos[0].diasDesdeUltAtend,
                veiculos.map(v => ({ dias_ulti_atend: v.diasDesdeUltAtend, modelo: v.veiculo.modelo, placa: v.veiculo.placa, fabricante: v.veiculo.fabricante ?? "", frota: v.veiculo.frota ?? "", data_ulti_atend: v.veiculo.dataUltimoAtendimento ?? new Date() }))
              );
              const response = await fetch("/api/whatsapp/send-text", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  clientId: c.id,
                  veiculos: veiculos.map(v => v.veiculoId),
                  phone,
                  message
                })
              });
              responses.push(await response.json());
            }
          }

          if (responses.every(r => r.success)) {
            toast.success("Mensagens enviadas com sucesso!")
            setSendingState(false);
            setSendSuccess(true);
            setTimeout(() => {
              setSendSuccess(false);
              setIsModalOpen(false);
              setSelectedClients([])
              setSingleTargetClient(null)
            }, 1500);
          } else if (responses.some(r => r.success)) {
            toast.warning("Algumas mensagens não foram enviadas!")
            setSendingState(false);
            setSendSuccess(true);
            setTimeout(() => {
              setSendSuccess(false);
              setIsModalOpen(false);
              setSelectedClients([])
              setSingleTargetClient(null)
            }, 1500);
          } else {
            toast.error("Nenhuma mensagem enviada!")
            setSendingState(false);
            setSendSuccess(false);
          }
        }
      }
    })
  };

  const renderDelayBadge = ({ days, ciclo }: { days: number; ciclo: number }) => {
    if (days === -99) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold dark:bg-red-400/20 dark:text-red-200">
          <AlertTriangle className="w-3 h-3 dark:text-red-200 shrink-0" />
          Não atendido
        </span>
      );
    }
    if (days > 2 * ciclo) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold dark:bg-red-400/20 dark:text-red-200">
          <AlertTriangle className="w-3 h-3 dark:text-red-200 shrink-0" />
          {days} dias
        </span>
      );
    }
    if (days > ciclo) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold dark:bg-amber-400/20 dark:text-amber-200">
          <Clock className="w-3 h-3 dark:text-amber-200 shrink-0" />
          {days} dias
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium dark:bg-emerald-400/20 dark:text-emerald-200">
        <CheckCircle2 className="w-3 h-3 dark:text-emerald-200 shrink-0" />
        {days} dias
      </span>
    );
  };

  const selectedCount = selectedClients.length;

  useEffect(() => {
    setSelectedVeiculos(prev => {
      const veiculos = selectedClients.flatMap((clientId) => {
        const client = clientes.find((c) => c.id === clientId);
        return client ? client.veiculos.map((v) => v.id) : [];
      });
      if (prev.length <= veiculos.length) {
        return veiculos;
      } else {
        return prev
      }
    });
    if (selectedClients.length === 0) setIsModalOpen(false)
  }, [selectedClients])

  function getDataUltNotClient(client: typeof filteredClients[number]) {
    const lastDateForEachVeiculos = client.veiculos.map(vei => getDataUltNotVeiculo(vei.veiculo)).filter((v): v is NonNullable<typeof v> => !!v)
    if (lastDateForEachVeiculos.length === 0) {
      return null
    }
    return lastDateForEachVeiculos.reduce((ult, atual) => { return atual > ult ? atual : ult })
  }

  function getDataUltNotVeiculo(veiculo: ClientType["veiculos"][number]) {
    if (veiculo.notifiedClientes.length === 0) {
      return null
    }
    return veiculo.notifiedClientes.reduce((ult, atual) => { return atual > ult ? atual : ult }).createdAt
  }

  return (
    <div className="min-h-screen w-full max-w-[1200px] bg-background text-slate-900 dark:text-slate-100 p-3 sm:p-6 pb-24 md:pb-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">

        {/* Header Principal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Image src={"/wpp-icon.png"} width={24} height={24} alt="Logo Whatsapp" />
              Central de contatos
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Gestão da frota de clientes e envio de notificações.
            </p>
          </div>

          {/* Botão topo visível principalmente em telas médias+ */}
          <button
            onClick={openModalForBatch}
            disabled={selectedCount === 0}
            className={`hidden sm:flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all shadow-sm ${selectedCount > 0
              ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-95"
              : "bg-gray-800/[.97] text-slate-600 cursor-not-allowed"
              }`}
          >
            <Image src={"/wpp-icon.png"} width={16} height={16} alt="Logo Whatsapp" />
            <span>Enviar Mensagem ({selectedCount})</span>
          </button>
        </div>

        {/* Grid de Cards de Estatísticas Responsivo (2x2 no mobile) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
          <div className="bg-gray-800 p-3.5 sm:p-5 rounded-xl shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-slate-500">Clientes</span>
              <div className="p-1.5 sm:p-2 bg-blue-50 dark:bg-blue-950 rounded-lg text-blue-600 dark:text-blue-400">
                <Users className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-4xl font-bold">{clientes.length}</div>
              <p className="text-[10px] sm:text-xs text-slate-400">Total monitorados</p>
            </div>
          </div>

          <div className="bg-gray-800 p-3.5 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-slate-500">Veículos</span>
              <div className="p-1.5 sm:p-2 bg-indigo-50 dark:bg-indigo-950 rounded-lg text-indigo-600 dark:text-indigo-400">
                <Car className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-4xl font-bold">{clientes.flatMap((cliente) => cliente.veiculos).length}</div>
              <p className="text-[10px] sm:text-xs text-slate-400">Total monitorados</p>
            </div>
          </div>

          <div className="bg-gray-800 p-3.5 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-slate-500">Críticos (&gt;30d)</span>
              <div className="p-1.5 sm:p-2 bg-red-50 dark:bg-red-950 rounded-lg text-red-600 dark:text-red-400">
                <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-4xl font-bold text-red-700">{stats.criticalClients}</div>
              <p className="text-[10px] sm:text-xs text-red-700">Requer atenção</p>
            </div>
          </div>
        </div>

        {/* Barra de Filtros & Pesquisa Responsiva */}
        <div className="bg-gray-800 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">

          <div className="flex items-center gap-2 sm:w-[50%] w-full">
            {/* Input de Busca */}
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar cliente, telefone, placa..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-400 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Toggle Filtros no Mobile */}
            <button
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="sm:hidden p-2 rounded-lg bg-gray-800 text-slate-600 dark:text-slate-300 shrink-0"
              title="Filtros"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Filtros em Telas Maiores OU expandido no Mobile */}
          <div className={`${showMobileFilters ? "block" : "hidden"} sm:flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-0 border-slate-100 dark:border-slate-800`}>
            <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider shrink-0">Filtrar qtd. dias:</span>
              <select
                value={delayFilter}
                onChange={(e) => setDelayFilter(e.target.value)}
                className="text-xs sm:text-sm bg-gray-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 focus:outline-none font-medium"
              >
                <option value="all">Todos</option>
                <option value="1-15">1 a 15 dias</option>
                <option value="16-30">16 a 30 dias</option>
                <option value="31-60">31 a 60 dias</option>
                <option value="60+">Mais de 60 dias</option>
              </select>
            </div>
          </div>
        </div>

        {/* Seleção Global rápida para Mobile */}
        <div className="flex items-center justify-between sm:hidden px-1">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            {selectedClients.length > 0 && selectedClients.length === filteredClients.length ? (
              <CheckSquare className="w-4 h-4 text-emerald-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>Selecionar todos ({filteredClients.length})</span>
          </button>
          <span className="text-xs text-slate-400 font-mono">
            {selectedCount} de {filteredClients.length} marcados
          </span>
        </div>

        {/* ========================================================= */}
        {/* VIEW 1: CARDS MOBILE (Visíveis apenas em < md: 768px)      */}
        {/* ========================================================= */}
        <div className="space-y-3 md:hidden">
          {filteredClients.length === 0 ? (
            <div className="text-center py-12 bg-gray-800 rounded-xl text-slate-400 text-sm">
              Nenhum cliente encontrado.
            </div>
          ) : (
            filteredClients.sort((a, b) => b.veiculos[0].atraso - a.veiculos[0].atraso).map((client) => {
              const isSelected = selectedClients.includes(client.id);
              const isExpanded = expandedClients.includes(client.id);
              const lastDataForClient = getDataUltNotClient(client) as Date
              return (
                <div
                  key={client.id}
                  className={`bg-gray-800 rounded-xl border transition-all overflow-hidden ${isSelected
                    ? "border-emerald-500 dark:border-emerald-500 ring-1 ring-emerald-500 shadow-sm"
                    : "border-slate-200 dark:border-gray-800 shadow-sm"
                    }`}
                >
                  {/* Topo do Card: Checkbox + Avatar + Nome + Badge */}
                  <div className="p-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleSelectClient(client.id)}
                          className="p-1 -ml-1 text-slate-400 hover:text-emerald-600 transition-colors"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </button>
                        {client.imageUrl ? (
                          <img
                            src={client.imageUrl ?? ""}
                            alt={client.name}
                            className="hidden min-[350px]:block w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <User2Icon className="hidden min-[350px]:block " />
                        )}
                        <div>
                          <div className="flex items-center gap-1">
                            <Link href={`/clientes/${client.id}`} target="_blank">
                              <h3 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">
                                {client.name}
                              </h3>
                            </Link>
                          </div>
                          <span
                            className={cn("text-[10px] min-[350px]:text-xs flex items-center gap-1 mt-0.5 hover:underline transition-all text-slate-400", client.isValidPhone ? "text-emerald-500" : "text-rose-500")}
                          >
                            <Phone className="w-3 h-3" />
                            {client.phone && client.phone !== "" ? client.phone : "Não informado"}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end">
                        <div>
                          {renderDelayBadge({ days: client.veiculos[0].diasDesdeUltAtend, ciclo: client.veiculos[0].ciclo })}
                        </div>
                        {!!lastDataForClient && (
                          <span className="flex flex-col items-end text-[10px] rounded-md ">Ult. notificação: <strong className={cn("text-xs", (Date.now() - lastDataForClient.getTime()) < (7 * 24 * 60 * 60 * 1000) ? "text-emerald-500" : "text-rose-500")}>{Intl.DateTimeFormat('pt-BR').format(getDataUltNotClient(client) as Date)}</strong></span>
                        )}
                      </div>

                    </div>

                    {/* Resumo Rápido de Valores e Veículos */}
                    {/*                    <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-gray-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between w-full items-center">
                        <div className="flex gap-2 items-center">
                          <Truck className="w-5 h-5 text-slate-400" />
                          <span className="text-slate-400 block text-[10px]">VEÍCULOS</span>
                        </div>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          {client.veiculos.length} modelo(s) monitorados
                        </span>
                      </div>
                    </div> */}

                    {/* Botões de Ação do Card */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => openModalForSingle(client)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold active:scale-95 transition-all shadow-sm"
                      >
                        <Image src={"/wpp-icon.png"} alt="Logo Whatsapp" width={14} height={14} />
                        Enviar notificação
                      </button>
                      <button
                        onClick={() => toggleExpandClient(client.id)}
                        className="flex items-center justify-center gap-1 py-2 px-3 bg-slate-100 dark:bg-gray-900 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <span>Veículos</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Detalhes expansíveis do veículo no mobile */}
                  {isExpanded && (
                    <div className="bg-slate-50 dark:bg-gray-800 p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                        Lista de Veículos Registrados
                      </div>
                      {client.veiculos.map((v) => {
                        const lastDataForVeiculo = getDataUltNotVeiculo(v.veiculo) as Date
                        return (
                          <div
                            key={v.veiculo.id}
                            className="bg-white dark:bg-gray-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <Link href={"/veiculos/" + v.veiculo.id} target="_blank" className="text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400">
                                <div className="flex items-center justify-start">
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{v.veiculo.frota ? `${v.veiculo.frota} - ` : ''}</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{v.veiculo.fabricante ? `${v.veiculo.fabricante} - ` : ''}</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{v.veiculo.modelo}</span>
                                </div>
                              </Link>
                              <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                {v.veiculo.placa}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-slate-500 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                              <span className="font-mono text-slate-900 dark:text-slate-100 font-medium">
                                Ciclo: <strong className="text-slate-700 dark:text-slate-300 font-mono">{v.ciclo} dias</strong>
                              </span>
                              <span>{renderDelayBadge({ days: v.diasDesdeUltAtend, ciclo: v.ciclo })}</span>
                              {!!lastDataForVeiculo && (
                                <span className="flex flex-col items-end text-[10px] rounded-md ">Ult. notificação: <strong className={cn("text-xs", (Date.now() - lastDataForVeiculo.getTime()) < (7 * 24 * 60 * 60 * 1000) ? "text-emerald-500" : "text-rose-500")}>{Intl.DateTimeFormat('pt-BR').format(lastDataForVeiculo)}</strong></span>
                              )}
                            </div>
                            {v.veiculo.phoneMotorista && v.veiculo.phoneMotorista !== "" && (
                              <div className={cn("flex items-center justify-between text-slate-500 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800", v.veiculo.isValidPhone ? "text-emerald-400" : "text-rose-300")}>
                                <span>{v.veiculo.nomeMotorista}</span>
                                <span className="font-mono font-semibold">
                                  {v.veiculo.phoneMotorista}
                                </span>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* ========================================================= */}
        {/* VIEW 2: TABELA DESKTOP (Visível em md: >= 768px)          */}
        {/* ========================================================= */}
        <div className="hidden md:block bg-white dark:bg-gray-800 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-gray-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-4 px-4 w-12 text-center">
                    <button
                      onClick={handleSelectAll}
                      className="text-slate-400 hover:text-emerald-600 transition-colors"
                      title="Selecionar Todos"
                    >
                      {selectedClients.length > 0 && selectedClients.length === filteredClients.length ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                  </th>
                  <th className="py-4 px-4 w-10"></th>
                  <th className="py-4 px-4">Cliente</th>
                  <th className="py-4 px-4">Contato</th>
                  <th className="py-4 px-4 text-center">Qtd. Veículos</th>
                  <th className="py-4 px-4">Dias desde o ult. atend.</th>
                  <th className="py-4 px-4">Ciclo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-400">
                      Nenhum cliente encontrado com os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((client, i) => {
                    const isSelected = selectedClients.includes(client.id);
                    const isExpanded = expandedClients.includes(client.id);
                    return (
                      <React.Fragment key={client.id}>
                        <tr
                          className={`group transition-colors ${isSelected
                            ? cn("bg-emerald-900/20")
                            : cn("hover:bg-gray-900/50", i % 2 === 0 ? "bg-gray-700/20" : "bg-gray-800")
                            }`}
                        >
                          <td className="py-4 px-4 text-center">
                            <button
                              onClick={() => handleSelectClient(client.id)}
                              className="text-slate-400 hover:text-emerald-600 transition-colors"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Square className="w-5 h-5" />
                              )}
                            </button>
                          </td>
                          <td className="py-4 px-4">
                            <button
                              onClick={() => toggleExpandClient(client.id)}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                            >
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </button>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              {client.imageUrl ? (
                                <img
                                  src={client.imageUrl ?? ""}
                                  alt={client.name}
                                  className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                />
                              ) : (
                                <User2Icon />
                              )}
                              <div>
                                <Link href={"/clientes/" + client.id} target="_blank" className="text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400">
                                  <div className="font-semibold">{client.name}</div>
                                </Link>
                                <div className="text-xs text-slate-500 dark:text-slate-400">{client.CPFCNPJ}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className={cn("flex items-center gap-2 text-slate-300 font-mono text-xs", client.isValidPhone ? "text-emerald-400" : "text-red-400")}>
                              <Phone className="w-3 h-3" />
                              {client.phone && client.phone !== "" ? client.phone : "Não informado"}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-100 dark:bg-gray-900 text-slate-700 dark:text-slate-300 font-medium text-xs">
                              <Truck className="w-3.5 h-3.5 text-slate-500" />
                              {client.veiculos.length}
                            </span>
                          </td>
                          <td className="py-4 px-4">{renderDelayBadge({ days: client.veiculos[0].diasDesdeUltAtend, ciclo: client.veiculos[0].ciclo })}</td>
                          <td className="py-4 px-4">{client.veiculos[0].ciclo} dias</td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/70 dark:bg-gray-800 border-t border-b border-slate-200 dark:border-slate-800">
                            <td colSpan={7} className="py-3 px-6 md:px-12">
                              <div className="p-3 bg-white dark:bg-gray-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-inner">
                                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                                  <Car className="w-3.5 h-3.5" /> Veículos Registrados ({client.veiculos.length})
                                </div>
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {client.veiculos.map((item) => {
                                    if (item.veiculo.placa === 'BXJ-1C91') {
                                      console.log(item);
                                    }
                                    return (
                                      <div key={item.veiculo.id} className="py-2 flex items-center justify-between text-xs">
                                        <Link href={"/veiculos/" + item.veiculo.id} target="_blank" className="flex items-center gap-3">
                                          <span className="font-mono bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-semibold">
                                            {item.veiculo.placa}
                                          </span>
                                          <span className="text-slate-800 dark:text-slate-200 font-medium">{item.veiculo.fabricante} - {item.veiculo.modelo}</span>
                                        </Link>
                                        <div className="flex items-center gap-6">
                                          <span className={cn("text-slate-500", item.veiculo.isValidPhone ? "text-emerald-300" : "text-red-300")}>
                                            {item.veiculo.nomeMotorista}
                                          </span>
                                          <span className={cn("text-slate-500", item.veiculo.isValidPhone ? "text-emerald-300" : "text-red-300")}>
                                            {item.veiculo.phoneMotorista}
                                          </span>
                                          <span className="text-slate-500">
                                            {renderDelayBadge({ days: item.diasDesdeUltAtend, ciclo: item.ciclo })}
                                          </span>
                                          <span className="font-mono text-slate-700 dark:text-slate-300">
                                            Ciclo: <strong className="text-slate-800 dark:text-slate-200 font-mono">{item.ciclo} dias</strong>
                                          </span>
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Floating Bottom Sticky Bar (Responsivo e ideal para uso com o polegar) */}
      {selectedCount > 0 && (
        <div className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-auto bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-4 py-3 rounded-2xl shadow-2xl border border-slate-800 dark:border-slate-200 flex items-center justify-between gap-4 z-40 animate-in fade-in slide-in-from-bottom-5">
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shrink-0">
              {selectedCount}
            </span>
            <span className="text-xs sm:text-sm font-medium truncate">
              {selectedCount === 1 ? "selecionado" : "selecionados"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSelectedClients([])
                setSelectedVeiculos([])
              }}
              className="text-xs text-slate-400 hover:text-white dark:hover:text-slate-900 px-2 py-1 transition-colors"
            >
              Limpar
            </button>
            <button
              onClick={openModalForBatch}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Image src={"/wpp-icon.png"} width={16} height={16} alt="Logo Whatsapp" />
              <span>Enviar<span className="hidden min-[350px]:inline"> WhatsApp</span></span>
            </button>
          </div>
        </div>
      )}

      {/* Modal / Bottom-Sheet Responsivo de Envio */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-gray-950/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-gray-900 border-t sm:border border-gray-200 dark:border-gray-800 rounded-t-2xl sm:rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl relative animate-in slide-in-from-bottom-10 sm:zoom-in-95 duration-200 scale-90 md:scale-[80%] min-[1441px]:scale-100">

            {/* Manipulador visual para mobile bottom sheet */}
            <div className="w-12 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto mb-4 sm:hidden" />
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-600 dark:text-emerald-400 shrink-0">
                <Image src={"/wpp-icon.png"} width={24} height={24} alt="Logo Whatsapp" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {singleTargetClient ? `Enviar para ${singleTargetClient.name}` : `Disparar para ${selectedCount} cliente(s)`}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Integração via WhatsApp acionada.
                </p>
              </div>
            </div>

            {/* Tags dos destinatários */}
            <div className="mb-4">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                Destinatários ({selectedVeiculos.length})
              </label>
              <div className="flex flex-wrap gap-1 max-h-20 min-[350px]:max-h-40 lg:max-h-80 overflow-y-auto p-2 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {selectedClients.map((id) => {
                  const prevClient = clientes.find((c) => c.id === id);
                  if (!prevClient) return null;
                  const client = { ...prevClient, veiculos: getVeiculosComAtrasosDefinidos(prevClient) }
                  const motoristas: removeItemProps[] = client.veiculos.filter(v => v.veiculo.phoneMotorista && v.veiculo.phoneMotorista !== "" && selectedVeiculos.includes(v.veiculoId)).map(v => {
                    return ({
                      id: v.veiculoId,
                      clientId: client.id,
                      type: 'veiculo',
                      phone: v.veiculo.phoneMotorista as string,
                      nome: v.veiculo.nomeMotorista as string,
                      n_veiculo: 1,
                      isValidPhone: v.veiculo.isValidPhone,
                      veiculos: null
                    })
                  })
                  const veiculosCliente = client.veiculos.filter(v => (!v.veiculo.phoneMotorista || v.veiculo.phoneMotorista === "") && selectedVeiculos.includes(v.veiculoId))
                  veiculosCliente.length > 0 && motoristas.push({ id: client.id, clientId: client.id, type: 'cliente', phone: client.phone ?? "", nome: client.name, n_veiculo: veiculosCliente.length, isValidPhone: client.isValidPhone, veiculos: veiculosCliente.map(i => i.veiculoId) })

                  return motoristas.map(item => {
                    const veiculos = item.type === "veiculo" ? client.veiculos.filter(v => v.veiculoId === item.id) : client.veiculos.filter(v => item.veiculos?.includes(v.veiculoId))
                    return (
                      <div key={item.id} className="flex flex-col w-full">
                        {item.type === "veiculo" && (
                          <div
                            className="w-full p-1 px-2 gap-0 flex flex-col items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded font-medium text-slate-700 dark:text-slate-300"
                          >
                            <div className="flex items-center w-full justify-between">
                              <div className="flex items-center gap-1 text-[11px] leading-none">
                                <StatusBadge size="sm" status={new Promise((resolve) => item.isValidPhone ? resolve('success') : resolve('failure'))} />
                                <p className="pl-1">
                                  {item.nome}
                                </p>
                              </div>
                              <div onClick={() => removeItem(item.clientId, item.id, motoristas.filter(m => m.clientId === item.clientId).length === 1)} className="p-2 transition-all rounded-md text-gray-400 hover:bg-red-800/20 hover:text-gray-200 cursor-pointer">
                                <X className="w-4 h-4" />
                              </div>
                            </div>
                            <div className="flex justify-start w-full pl-8 text-[10px] gap-1 items-center">
                              <span className="px-1 py-0 bg-slate-700 rounded-sm">{veiculos[0].veiculo.placa}</span>
                              <span className="truncate max-w-[45%]">
                                {veiculos[0].veiculo.frota && veiculos[0].veiculo.frota !== "" && veiculos[0].veiculo.frota + " - "}
                                {veiculos[0].veiculo.fabricante && veiculos[0].veiculo.fabricante !== "" && veiculos[0].veiculo.fabricante + " - "}
                                {veiculos[0].veiculo.modelo}
                              </span>
                              <span className="ms-auto">
                                {renderDelayBadge({ ciclo: veiculos[0].ciclo, days: veiculos[0].diasDesdeUltAtend })}
                              </span>
                            </div>
                          </div>
                        )}
                        {item.type === "cliente" && (
                          <div
                            className="w-full p-1 px-2 gap-0 flex flex-col items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded font-medium text-slate-700 dark:text-slate-300"
                          >
                            <div className="flex items-center w-full justify-between">
                              <div className="flex items-center gap-1 text-[11px] leading-none">
                                <StatusBadge size="sm" status={new Promise((resolve) => item.isValidPhone ? resolve('success') : resolve('failure'))} />
                                <p className="pl-1">
                                  {item.nome}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 w-full">
                              {veiculos.map(vei => (
                                <div key={vei.veiculoId} className="flex justify-start w-full pl-6 text-[10px] gap-1 items-center">
                                  <span className="px-1 py-0.5 bg-slate-700 rounded-sm truncate">{vei.veiculo.placa}</span>
                                  <span className="truncate max-w-[60%]">
                                    {vei.veiculo.frota && vei.veiculo.frota !== "" && vei.veiculo.frota + " - "}
                                    {vei.veiculo.fabricante && vei.veiculo.fabricante !== "" && vei.veiculo.fabricante + " - "}
                                    {vei.veiculo.modelo}
                                  </span>
                                  <span className="ms-auto">
                                    {renderDelayBadge({ ciclo: vei.ciclo, days: vei.diasDesdeUltAtend })}
                                  </span>
                                  <div onClick={() => removeItem(item.clientId, vei.veiculoId, motoristas.filter(m => m.clientId === item.clientId).length === 1 && veiculos.length === 1)} className="p-2 transition-all rounded-md text-gray-400 hover:bg-red-800/20 hover:text-gray-200 cursor-pointer">
                                    <X className="w-4 h-4" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })
                })}
              </div>
              <div className="flex items-center text-xs text-slate-300 italic gap-2 my-1">
                <span className="flex items-center gap-2">
                  <StatusBadge size="sm" status={Promise.resolve("success")} />
                  Número de whatsapp validado.
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge size="sm" status={Promise.resolve("failure")} />
                  Número de whatsapp inválido.
                </span>
              </div>
            </div>
            {/* Botões */}
            <div className="my-4 gap-2 flex flex-col">
              <div className="flex items-center gap-2">
                <Checkbox id="incluir-veiculos" checked={incluirVeiculos} onCheckedChange={e => setIncluirVeiculos(!!e)} />
                <Label htmlFor="incluir-veiculos">Incluir veículos na mensagem?</Label>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={() => setCustomMessage(incluirVeiculos ? defaultMessage : defaultMessageWithoutVeiculos)} type="button" size="xs">Resetar mensagem</Button>
              </div>
            </div>

            {/* Template da mensagem */}
            <div className="mb-5">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Visualização da Mensagem
                </label>
                <Dialog>
                  <DialogTrigger>
                    <EditIcon className="w-4 h-4" />
                  </DialogTrigger>
                  <DialogContent className="[&>button]:hidden w-full">
                    <div className="mb-5 w-full">
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Texto para a mensagem
                      </label>
                      <textarea
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        className="[field-sizing:content] w-full resize-none text-xs sm:text-sm p-3 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 font-sans text-slate-800 dark:text-slate-200"
                      />
                      <div className="text-xs text-slate-400 flex flex-col">
                        <span>Variáveis:</span>
                        <strong className="ml-2 text-slate-200">{'{{FROTA_VEICULO}}'}</strong>
                        <strong className="ml-2 text-slate-200">{'{{FABRICANTE_VEICULO}}'}</strong>
                        <strong className="ml-2 text-slate-200">{'{{MODELO_VEICULO}}'}</strong>
                        <strong className="ml-2 text-slate-200">{'{{PLACA_VEICULO}}'}</strong>
                        <strong className="ml-2 text-slate-200">{'{{DIAS}}'}</strong>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="bg-[url('/fundo_wpp.png')] flex w-full relative justify-end items-center">
                <div className="w-full max-w-[450px] px-3 pr-5 bg-[#144d37] py-2 z-10 m-3 rounded-xl">
                  <div className="w-full p-0 m-0 text-sm bg-transparent font-sans text-slate-200 whitespace-pre-wrap">{viewMessage}</div>
                  <div className="absolute top-3 right-0 w-0 h-0 border-t-[15px] rounded-sm border-t-[#144d37] border-l-[15px] border-l-transparent border-r-[15px] border-r-transparent"></div>
                  <div className="absolute flex gap-1 bottom-4 right-5 z-20 text-xs text-slate-300">
                    {Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date())}
                    <CheckCheckIcon className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>

            {/* Botões do Modal */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-1/2 sm:w-auto px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancelar
              </button>

              <button
                onClick={handleSendWhatsApp}
                disabled={sendingState || sendSuccess}
                className="w-1/2 sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {sendingState ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Enviando...</span>
                  </>
                ) : sendSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Enviado!</span>
                  </>
                ) : (
                  <>
                    <Image src={"/wpp-icon.png"} alt="WhatsApp Icon" width={16} height={16} />
                    <span>Enviar Agora</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}