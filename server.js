const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
} = require("@whiskeysockets/baileys");

const qrcode = require("qrcode-terminal");
const XLSX = require("xlsx");
const cron = require("node-cron");
const P = require("pino");

// ==========================
// LER EXCEL
// ==========================

function lerExcel() {
  const workbook = XLSX.readFile("funcionarios.xlsx");

  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  return XLSX.utils.sheet_to_json(sheet);
}

// ==========================
// ENVIAR MENSAGEM
// ==========================

async function enviarMensagem(sock, numero, nome) {
  try {
    const numeroLimpo = String(numero).replace(/\D/g, "");

    const existe = await sock.onWhatsApp(numeroLimpo);

    if (!existe || existe.length === 0) {
      console.log(`❌ ${nome} - número não encontrado no WhatsApp`);
      return;
    }

    const jid = existe[0].jid;

    const mensagem = `🎉 Feliz Aniversário, ${nome}!

Hoje é um dia especial e nós da SB Locações não poderíamos deixar essa data passar em branco.

Desejamos que este novo ciclo seja repleto de saúde, felicidade, sucesso e muitas conquistas.

Que cada novo desafio se transforme em uma oportunidade e que você tenha motivos de sobra para comemorar.

Receba nossos sinceros parabéns e votos de um excelente aniversário! 🎂🥳

Com carinho,

Equipe SB Locações 🚛`;

    console.log(`📤 Enviando mensagem para ${nome}`);

    await sock.sendMessage(jid, {
      text: mensagem,
    });

    console.log(`✅ Mensagem enviada para ${nome}`);
  } catch (erro) {
    console.log(`❌ Erro ao enviar para ${nome}`);

    console.log(erro);
  }
}

// ==========================
// VERIFICAR ANIVERSÁRIOS
// ==========================

async function verificarAniversarios(sock) {
  const funcionarios = lerExcel();

  const hoje = new Date();

  const dia = String(hoje.getDate()).padStart(2, "0");

  const mes = String(hoje.getMonth() + 1).padStart(2, "0");

  const dataHoje = `${dia}/${mes}`;

  console.log(`📅 Verificando aniversários: ${dataHoje}`);

  for (const funcionario of funcionarios) {
    const nome = funcionario.nome;

    const telefone = funcionario.telefone;

    const aniversario = String(funcionario.aniversario).trim();

    console.log(`🔍 Verificando: ${nome} - ${aniversario}`);

    if (aniversario === dataHoje) {
      await enviarMensagem(sock, telefone, nome);

      // Delay entre envios
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}

// ==========================
// INICIAR WHATSAPP
// ==========================

async function iniciarWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");

  const sock = makeWASocket({
    auth: state,

    logger: P({
      level: "silent",
    }),
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, qr, lastDisconnect } = update;

    if (qr) {
      console.log("📱 Escaneie o QR Code:");

      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("✅ WhatsApp conectado!");

      // TESTE AO INICIAR
      await verificarAniversarios(sock);

      // TODO DIA ÀS 08:00
      cron.schedule("0 8 * * *", async () => {
        console.log("⏰ Executando verificação automática...");

        await verificarAniversarios(sock);
      });
    }

    if (connection === "close") {
      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !==
        DisconnectReason.loggedOut;

      console.log("❌ Conexão fechada.");

      if (shouldReconnect) {
        iniciarWhatsApp();
      }
    }
  });
}

iniciarWhatsApp();
