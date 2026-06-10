require('dotenv').config();

const TelegramBot = require('node-telegram-bot-api');
const path = require('path');
const fs = require('fs');

const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

const suporte = process.env.SUPORTE || '@seuusuario';
const timersInativos = {};

const planos = {
  basico: { nome: '🥉 Básico', valor: '19,90', precoCentavos: 1990 },
  premium: { nome: '🥈 Premium', valor: '39,90', precoCentavos: 3990 },
  ultimate: { nome: '🥇 Ultimate', valor: '59,90', precoCentavos: 5990 }
};

function logEvento(texto) {
  const horario = new Date().toLocaleString('pt-BR');
  const linha = `[${horario}] ${texto}\n`;

  console.log(linha);
  fs.appendFileSync('eventos.log', linha);
}

function menuPrincipal(chatId) {
  return bot.sendMessage(chatId, `🔥 Bem-vindo ao acesso privado.

Escolha uma opção abaixo:`, {
    reply_markup: {
      inline_keyboard: [
        [{ text: '💎 Ver planos', callback_data: 'planos' }],
        [{ text: '📸 Ver prévia', callback_data: 'previa' }],
        [{ text: '❓ Como funciona', callback_data: 'como_funciona' }],
        [{ text: '📞 Suporte', callback_data: 'suporte' }]
      ]
    }
  });
}

function iniciarTimerInatividade(chatId) {
  if (timersInativos[chatId]) {
    clearTimeout(timersInativos[chatId]);
  }

  timersInativos[chatId] = setTimeout(() => {
    bot.sendMessage(chatId, `🔥 Ainda está aí?

Você ainda não escolheu um plano.

👇 Clique abaixo para continuar:`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '💎 Ver planos', callback_data: 'planos' }]
        ]
      }
    });
  }, 5 * 60 * 1000);
}

async function gerarPixFake(planoKey, userId) {
  const plano = planos[planoKey];

  return {
    id: `pedido_${Date.now()}_${userId}`,
    valor: plano.valor,
    copiaCola: `00020126580014BR.GOV.BCB.PIX0136PIX-DE-TESTE-${planoKey}-${userId}520400005303986540${plano.valor}5802BR5920NOME DA LOJA6009SAO PAULO62070503***6304ABCD`,
    qrCode: null
  };
}

bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;

  logEvento(
    `ENTROU NO BOT | Nome: ${msg.from.first_name || 'Sem nome'} | Username: @${msg.from.username || 'sem_username'} | ID: ${msg.from.id}`
  );

  iniciarTimerInatividade(chatId);

  const fotos = [
    {
      type: 'photo',
      media: path.join(__dirname, 'imagens', 'foto1.jpg')
    },
    {
      type: 'photo',
      media: path.join(__dirname, 'imagens', 'foto2.jpg')
    },
    {
      type: 'photo',
      media: path.join(__dirname, 'imagens', 'foto3.jpg'),
      caption: `🔥 Bem-vindo!

Acesse conteúdos exclusivos e escolha seu plano abaixo.

👇 Toque em uma opção para continuar.`
    }
  ];

  try {
    await bot.sendMediaGroup(chatId, fotos);
  } catch (erro) {
    logEvento(`ERRO AO ENVIAR FOTOS | ${erro.message}`);
  }

  return bot.sendMessage(chatId, '👇 Escolha uma opção abaixo:', {
    reply_markup: {
      inline_keyboard: [
        [{ text: '💎 Ver planos', callback_data: 'planos' }],
        [{ text: '📸 Ver prévia', callback_data: 'previa' }],
        [{ text: '❓ Como funciona', callback_data: 'como_funciona' }],
        [{ text: '📞 Suporte', callback_data: 'suporte' }]
      ]
    }
  });
});

bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data;

  logEvento(
    `CLICOU: ${data} | Nome: ${query.from.first_name || 'Sem nome'} | Username: @${query.from.username || 'sem_username'} | ID: ${query.from.id}`
  );

  iniciarTimerInatividade(chatId);

  if (data === 'planos') {
    return bot.sendMessage(chatId, '💎 Escolha seu plano:', {
      reply_markup: {
        inline_keyboard: [
          [{ text: '🥉 Básico - R$19,90', callback_data: 'basico' }],
          [{ text: '🥈 Premium - R$39,90', callback_data: 'premium' }],
          [{ text: '🥇 Ultimate - R$59,90', callback_data: 'ultimate' }],
          [{ text: '⬅️ Voltar', callback_data: 'voltar' }]
        ]
      }
    });
  }

  if (['basico', 'premium', 'ultimate'].includes(data)) {
    const plano = planos[data];

    return bot.sendMessage(chatId, `${plano.nome}

✅ Acesso privado
✅ Liberação após pagamento
✅ Suporte no Telegram

💰 Valor: R$${plano.valor}`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '💠 Gerar Pix', callback_data: `pix_${data}` }],
          [{ text: '⬅️ Voltar', callback_data: 'planos' }]
        ]
      }
    });
  }

  if (data.startsWith('pix_')) {
    clearTimeout(timersInativos[chatId]);

    const planoKey = data.replace('pix_', '');
    const plano = planos[planoKey];

    await bot.sendMessage(chatId, '⏳ Gerando Pix, aguarde...');

    const pix = await gerarPixFake(planoKey, userId);

    logEvento(
      `PIX GERADO | Plano: ${plano.nome} | Valor: R$${pix.valor} | Usuario: @${query.from.username || 'sem_username'} | ID: ${userId}`
    );

    return bot.sendMessage(chatId, `✅ Pix gerado!

Plano: ${plano.nome}
Valor: R$${pix.valor}

Copia e cola:

\`${pix.copiaCola}\`

Após o pagamento, envie o comprovante aqui ou aguarde a confirmação automática.`, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '📞 Suporte', callback_data: 'suporte' }],
          [{ text: '⬅️ Voltar aos planos', callback_data: 'planos' }]
        ]
      }
    });
  }

  if (data === 'previa') {
    const foto = path.join(__dirname, 'imagens', 'modelo1.jpg');

    return bot.sendPhoto(chatId, foto, {
      caption: `📸 Prévia disponível.

Para acessar o conteúdo completo, escolha o plano VIP.`,
      reply_markup: {
        inline_keyboard: [
          [{ text: '💎 Ver planos', callback_data: 'planos' }],
          [{ text: '⬅️ Voltar', callback_data: 'voltar' }]
        ]
      }
    });
  }

  if (data === 'como_funciona') {
    return bot.sendMessage(chatId, `❓ Como funciona:

1. Escolha um plano
2. Clique em Gerar Pix
3. Pague pelo Pix copia e cola
4. Receba o acesso após confirmação`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '💎 Ver planos', callback_data: 'planos' }],
          [{ text: '⬅️ Voltar', callback_data: 'voltar' }]
        ]
      }
    });
  }

  if (data === 'suporte') {
    return bot.sendMessage(chatId, `📞 Suporte:
${suporte}`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '⬅️ Voltar', callback_data: 'voltar' }]
        ]
      }
    });
  }

  if (data === 'voltar') {
    return menuPrincipal(chatId);
  }

  return bot.answerCallbackQuery(query.id);
});

bot.on('message', (msg) => {
  if (msg.text && msg.text !== '/start') {
    logEvento(
      `MENSAGEM | Nome: ${msg.from.first_name || 'Sem nome'} | Username: @${msg.from.username || 'sem_username'} | ID: ${msg.from.id} | Texto: ${msg.text}`
    );
  }
});