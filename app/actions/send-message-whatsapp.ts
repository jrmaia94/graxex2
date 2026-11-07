
interface SendTextParams {
  phone: string;
  message: string;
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

  async sendText(params: SendTextParams): Promise<WApiResponse> {
    const { phone, message, messageId, delayMessage } = params;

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
      phone,
      message,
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
}