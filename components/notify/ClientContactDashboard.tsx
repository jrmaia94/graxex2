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
  CheckCheckIcon
} from "lucide-react";
import { Prisma } from "@prisma/client";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Checkbox } from "../ui/checkbox";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { toast } from "sonner";

const getVeiculosComAtrasosDefinidos = (client: ClientType) => client.veiculos.map(v => {
  const ciclo = v.ciclo > 0 ? v.ciclo : client.ciclo;
  const dataUltimoAtendimento = v.dataUltimoAtendimento;
  let diasDesdeUltAtend = 0;
  if (!dataUltimoAtendimento) {
    diasDesdeUltAtend = -99
  } else {
    diasDesdeUltAtend = Math.ceil((new Date().getTime() - dataUltimoAtendimento.getTime()) / (1000 * 60 * 60 * 24));
  }

  let atraso = diasDesdeUltAtend > ciclo ? diasDesdeUltAtend - ciclo : 0;

  return {
    veiculoId: v.id,
    veiculo: v,
    ciclo: ciclo,
    diasDesdeUltAtend,
    atraso
  }
}).sort((a, b) => b.atraso - a.atraso)

const buildMessage = (message: string, veiculo?: { frota?: string, fabricante?: string, modelo: string, placa: string, dias_ulti_atend: number }[] | null) => {
  const firstMessage = message.split("{{LIST}}")[0]
  const secondMessage = message.split("{{LIST}}")[1]?.trim()

  const veiculoExample = [
    {
      frota: '01',
      fabricante: 'VOLVO',
      modelo: 'FH16',
      placa: 'ABC-1D23',
      dias_ulti_atend: 25
    }
  ];

  const veiculoForMessage = veiculo ?? veiculoExample

  let updatedMessage = firstMessage;

  const variables = {
    "{{FROTA_VEICULO}}": "frota",
    "{{FABRICANTE_VEICULO}}": "fabricante",
    "{{MODELO_VEICULO}}": "modelo",
    "{{PLACA_VEICULO}}": "placa",
    "{{DIAS}}": "dias_ulti_atend"
  } as const;

  if (secondMessage) {
    veiculoForMessage.forEach(v => {
      let updatedSecondMessage = secondMessage;
      (Object.keys(variables) as Array<keyof typeof variables>).forEach((key) => {
        // 1. Pegamos a propriedade correspondente do objeto variables
        const propName = variables[key];
        // 2. Buscamos o valor no veiculoExample
        const value = v[propName];
        // 3. Atualizamos a 'updatedMessage' (e convertemos para String caso seja número)
        updatedSecondMessage = updatedSecondMessage.replace(key, String(value));
      });
      updatedMessage = updatedMessage + "\n\t" + updatedSecondMessage;
    })
  }


  return updatedMessage;
};


type ClientType = Prisma.ClienteGetPayload<{
  include: {
    veiculos: {
      include: {
        agendamentos: {
          include: {
            agendamento: true
          }
        };
      };
    };
  };
}>;

interface VariacaoClientType extends Omit<ClientType, "veiculos"> {
  veiculos: ReturnType<typeof getVeiculosComAtrasosDefinidos>
}

export default function ClientContactDashboard({ clientes }: { clientes: ClientType[] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [delayFilter, setDelayFilter] = useState("all");
  const [selectedClients, setSelectedClients] = useState<number[]>([]);
  const [expandedClients, setExpandedClients] = useState<number[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [singleTargetClient, setSingleTargetClient] = useState<VariacaoClientType | null>(null);
  const [cumprimento, setCumprimento] = useState<"Bom dia" | "Boa tarde" | "Boa noite">(() => {
    const hours = new Date(Date.now()).getHours()
    if (hours < 12) {
      return "Bom dia"
    } else if (hours < 18) {
      return "Boa tarde"
    } else {
      return "Boa noite"
    }
  })
  const defaultMessage = `${cumprimento} {{NOME}}, identificamos veículos da sua frota que já passaram do prazo estipulado para engraxamento.\nSegue uma lista com o(s) veículo(s) que precisam de engraxamento.{{LIST}}\n\t* {{FROTA_VEICULO}} - {{FABRICANTE_VEICULO}} {{MODELO_VEICULO}} - {{PLACA_VEICULO}} - {{DIAS}} dias desde a últ. lub.`
  const defaultMessageWithoutVeiculos = `${cumprimento} {{NOME}}, identificamos veículos da sua frota que já passaram do prazo estipulado para engraxamento.`
  const [customMessage, setCustomMessage] = useState(defaultMessage);
  const [viewMessage, setViewMessage] = useState(buildMessage(defaultMessage));
  const [sendingState, setSendingState] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [incluirVeiculos, setIncluirVeiculos] = useState<boolean>(true);
  const [isPending, startTransition] = useTransition()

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
    setViewMessage(buildMessage(customMessage))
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

      const atraso = client.veiculos[0].diasDesdeUltAtend;
      let matchesDelay = true;

      if (delayFilter === "1-15") matchesDelay = atraso >= 1 && atraso <= 15;
      else if (delayFilter === "16-30") matchesDelay = atraso >= 16 && atraso <= 30;
      else if (delayFilter === "31-60") matchesDelay = atraso >= 31 && atraso <= 60;
      else if (delayFilter === "60+") matchesDelay = atraso > 60;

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

    await startTransition(async () => {
      for (const id of selectedClients) {
        const c = clientes.find(cl => cl.id === id)
        if (c) {
          const veiculosComMotorista = c.veiculos.filter(v => v.phoneMotorista && v.phoneMotorista.trim() !== "").map(v => v.id)
          const veiculosSemMotorista = c.veiculos.filter(v => !veiculosComMotorista.includes(v.id)).map(v => v.id)
          const veiculosComInfos = getVeiculosComAtrasosDefinidos(c)

          for (const idV of veiculosComMotorista) {
            const v = veiculosComInfos.find(item => item.veiculoId === idV)
            if (!v) return;
            const message = buildMessage(
              customMessage,
              [
                {
                  dias_ulti_atend: v.diasDesdeUltAtend,
                  fabricante: v.veiculo.fabricante ?? "",
                  frota: v.veiculo.frota ?? "",
                  modelo: v.veiculo.modelo,
                  placa: v.veiculo.placa
                }
              ]
            )

            let phoneMot = v.veiculo.phoneMotorista
              ?.toString()
              .replace(
                /\D/g,
                ""
              )

            if (!phoneMot) {
              toast.error(`Telefone do motorista ${v.veiculo.nomeMotorista} inválido`)
              return;
            }

            const response = await fetch("/api/whatsapp/send-text", {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                phone: v.veiculo.phoneMotorista,
                message
              })
            });

            console.log(response);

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
              return;
            }
            const veiculos = veiculosComInfos.filter(veiculo => veiculosSemMotorista.includes(veiculo.veiculoId));
            if (veiculos.length > 0) {
              const message = buildMessage(
                customMessage,
                veiculos.map(v => ({ dias_ulti_atend: v.diasDesdeUltAtend, modelo: v.veiculo.modelo, placa: v.veiculo.placa, fabricante: v.veiculo.fabricante ?? "", frota: v.veiculo.frota ?? "" }))
              );
              const response = await fetch("/api/whatsapp/send-text", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  phone,
                  message
                })
              });
              console.log(await response.json());
            }
          }
        }
      }
    })
    setTimeout(() => {
      setSendingState(false);
      setSendSuccess(true);
      setTimeout(() => {
        setSendSuccess(false);
        setIsModalOpen(false);
        setSelectedClients([]);
        setSingleTargetClient(null);
      }, 1200);
    }, 1500);
  };

  const renderDelayBadge = ({ days, ciclo }: { days: number; ciclo: number }) => {
    if (days === -99) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-900">
          <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0" />
          Não atendido (Crítico)
        </span>
      );
    }
    if (days > 2 * ciclo) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-900">
          <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0" />
          {days}d (Crítico)
        </span>
      );
    }
    if (days > ciclo) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900">
          <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
          {days}d (Atenção)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900">
        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
        {days}d (OK)
      </span>
    );
  };

  const selectedCount = selectedClients.length;

  useEffect(() => {
    if (selectedClients.length === 0) setIsModalOpen(false)
  }, [selectedClients])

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
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <User2Icon />
                        )}
                        <div>
                          <h3 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">
                            {client.name}
                          </h3>
                          <a
                            href={`tel:${client.phone}`}
                            className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            {client.phone}
                          </a>
                        </div>
                      </div>

                      <div>{renderDelayBadge({ days: client.veiculos[0].diasDesdeUltAtend, ciclo: client.veiculos[0].ciclo })}</div>
                    </div>

                    {/* Resumo Rápido de Valores e Veículos */}
                    <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-gray-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between w-full items-center">
                        <div className="flex gap-2 items-center">
                          <Truck className="w-5 h-5 text-slate-400" />
                          <span className="text-slate-400 block text-[10px]">VEÍCULOS</span>
                        </div>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          {client.veiculos.length} modelo(s) monitorados
                        </span>
                      </div>
                    </div>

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
                      {client.veiculos.map((v) => (
                        <div
                          key={v.veiculo.id}
                          className="bg-white dark:bg-gray-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{v.veiculo.modelo}</span>
                            <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              {v.veiculo.placa}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-500 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                            <span>{renderDelayBadge({ days: v.diasDesdeUltAtend, ciclo: v.ciclo })}</span>
                            <span className="font-mono text-slate-900 dark:text-slate-100 font-medium">
                              Ciclo: <strong className="text-slate-700 dark:text-slate-300 font-mono">{v.ciclo} dias</strong>
                            </span>
                          </div>
                        </div>
                      ))}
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
                                <div className="font-semibold text-slate-900 dark:text-slate-100">{client.name}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">{client.CPFCNPJ}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-mono text-xs">
                              <Image src="/wpp-icon.png" alt="WhatsApp" width={16} height={16} />
                              {client.phone}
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
                                  {client.veiculos.map((item) => (
                                    <div key={item.veiculo.id} className="py-2 flex items-center justify-between text-xs">
                                      <div className="flex items-center gap-3">
                                        <span className="font-mono bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-semibold">
                                          {item.veiculo.placa}
                                        </span>
                                        <span className="text-slate-800 dark:text-slate-200 font-medium">{item.veiculo.fabricante} - {item.veiculo.modelo}</span>
                                      </div>
                                      <div className="flex items-center gap-6">
                                        <span className="text-slate-500">
                                          {renderDelayBadge({ days: item.diasDesdeUltAtend, ciclo: item.ciclo })}
                                        </span>
                                        <span className="font-mono text-slate-700 dark:text-slate-300">
                                          Ciclo: <strong className="text-slate-800 dark:text-slate-200 font-mono">{item.ciclo} dias</strong>
                                        </span>
                                      </div>
                                    </div>
                                  ))}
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
              onClick={() => setSelectedClients([])}
              className="text-xs text-slate-400 hover:text-white dark:hover:text-slate-900 px-2 py-1 transition-colors"
            >
              Limpar
            </button>
            <button
              onClick={openModalForBatch}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Image src={"/wpp-icon.png"} width={16} height={16} alt="Logo Whatsapp" />
              <span>Enviar WhatsApp</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal / Bottom-Sheet Responsivo de Envio */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-gray-950/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-gray-900 border-t sm:border border-gray-200 dark:border-gray-800 rounded-t-2xl sm:rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl relative animate-in slide-in-from-bottom-10 sm:zoom-in-95 duration-200">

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
                Destinatários ({selectedCount})
              </label>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto p-2 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {selectedClients.map((id) => {
                  const client = clientes.find((c) => c.id === id);
                  return (
                    <div
                      key={id}
                      className="inline-flex items-center text-[11px]  bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded font-medium text-slate-700 dark:text-slate-300"
                    >
                      <p className="pl-3">
                        {client?.name}
                      </p>
                      <div onClick={() => setSelectedClients(prev => prev.filter(i => i !== id))} className="p-2 transition-all rounded-md text-gray-400 hover:bg-red-800/20 hover:text-gray-200 cursor-pointer">
                        <X className="w-4 h-4" />
                      </div>
                    </div>
                  );
                })}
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
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                Padrão de exibição da mensagem
              </label>
              <textarea
                rows={4}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full text-xs sm:text-sm p-3 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 font-sans text-slate-800 dark:text-slate-200"
              />
            </div>
            <div className="mb-5">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                Visualização da Mensagem
              </label>
              <div className="bg-[url('/fundo_wpp.png')] flex w-full relative justify-end items-center">
                <div className="w-full max-w-[450px] px-3 pr-5 bg-[#144d37] py-2 z-10 m-3 rounded-xl">
                  <textarea
                    ref={textareaRef}
                    readOnly
                    value={viewMessage}
                    className="w-full resize-none p-0 m-0 text-sm bg-transparent focus:outline-none font-sans text-slate-200"
                  />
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