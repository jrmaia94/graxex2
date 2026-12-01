import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

interface SendTextParams {
  clientId: number,
  veiculos: number[],
  phone: string;
  message: string;
  messageId?: string;
  delayMessage?: number;
}

interface SendContactParams {
  phone: string;
  contactName: string;
  contactPhone: string;
  contactBusinessDescription?: string;
  messageId?: string;
  delayMessage?: number;
}

interface WApiResponse {
  success: boolean;
  status: number;
  data?: unknown;
  error?: string;
}


export class WApiService {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly instanceId: string;

  constructor() {
    this.baseUrl = process.env.W_API_BASE_URL!;
    this.token = process.env.W_API_TOKEN!;
    this.instanceId = process.env.W_INSTANCE_ID!;

    if (!this.baseUrl || !this.token || !this.instanceId) {
      throw new Error("Configurações da W-API não encontradas.");
    }
  }

  async sendContact(params: SendContactParams): Promise<WApiResponse> {
    const { phone, contactName, contactPhone } = params;
    if (!phone || !contactName || !contactPhone) {
      throw new Error("Telefone, nome e telefone do contato são obrigatórios.");
    }

    const payload = {
      phone,
      contactName,
      contactPhone,
      delayMessage: 7
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/message/send-contact?instanceId=${this.instanceId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.token}`,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
          cache: "no-store",
        }
      );

      const responseText = await response.text();

      let data: unknown;

      try {
        data = responseText ? JSON.parse(responseText) : null;
      } catch {
        data = responseText;
      }

      if (!response.ok) {
        return {
          success: false,
          status: response.status,
          error:
            typeof data === "object" && data !== null
              ? JSON.stringify(data)
              : String(data || response.statusText),
        };
      }
      return {
        success: true,
        status: response.status,
        data,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new Error("Tempo limite excedido ao chamar a W-API.");
      }

      throw new Error(
        `Erro ao conectar com a W-API: ${error instanceof Error ? error.message : "Erro desconhecido"
        }`
      );
    }
  }

  async sendText(params: SendTextParams): Promise<WApiResponse> {
    const { clientId, veiculos, phone, message, messageId, delayMessage = 5 } = params;

    if (!phone || !message) {
      throw new Error("Telefone e mensagem são obrigatórios.");
    }

    if (
      delayMessage !== undefined &&
      (!Number.isInteger(delayMessage) ||
        delayMessage < 1 ||
        delayMessage > 15)
    ) {
      throw new Error("delayMessage deve ser um inteiro entre 1 e 15.");
    }

    const payload = {
      phone: phone,
      message: "_*Graxinha - Assistente virtual:*_\n\n" + message + "\n\nClique no contato abaixo para falar com o Alex.",
      ...(messageId && { messageId }),
      ...(delayMessage !== undefined && { delayMessage }),
    };

    try {
      const response = await fetch(
        `${this.baseUrl}/message/send-text?instanceId=${this.instanceId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.token}`,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
          cache: "no-store",
        }
      );

      const responseText = await response.text();

      let data: unknown;

      try {
        data = responseText ? JSON.parse(responseText) : null;
      } catch {
        data = responseText;
      }

      if (!response.ok) {
        return {
          success: false,
          status: response.status,
          error:
            typeof data === "object" && data !== null
              ? JSON.stringify(data)
              : String(data || response.statusText),
        };
      }

      for (const veiculoId of veiculos) {
        this.registerNotification(clientId, veiculoId);
      }


      const resultContact = await this.sendContact({
        phone: phone,
        contactName: "Graxex Lubrificações",
        contactPhone: "556492032083"
      })

      if (!resultContact.success) {
        return {
          success: false,
          status: resultContact.status,
          error:
            typeof data === "object" && data !== null
              ? JSON.stringify(data)
              : String("Erro ao enviar contato. Obs.: A mensagem de texto foi enviada com sucesso"),
        };
      }
      return {
        success: true,
        status: response.status,
        data,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new Error("Tempo limite excedido ao chamar a W-API.");
      }

      throw new Error(
        `Erro ao conectar com a W-API: ${error instanceof Error ? error.message : "Erro desconhecido"
        }`
      );
    }
  }

  async verifyNumber(params: { phone: string }): Promise<boolean> {
    const { phone } = params;
    if (!phone || phone === "") {
      return false;
    }

    try {
      const result = await fetch(
        `${this.baseUrl}/contacts/phone-exists?instanceId=${this.instanceId}&phoneNumber=${phone}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.token}`,
          }
        }
      );
      const data = await result.json()
      return data.exists === true;
    } catch (error) {
      console.log(error);
      return false
    }
  }

  async registerNotification(clientId: number, veiculoId: number) {
    try {
      const result = await prisma.notifiedClientes.create({
        data: {
          clientId,
          veiculoId
        }
      })
      revalidatePath("/")
      return result
    } catch (error) {
      console.log(error);
      return null
    }
  }
}