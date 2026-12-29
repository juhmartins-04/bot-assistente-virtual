// Atalhos de acompanhamento da operação solo. Não cobra, envia nem suspende automaticamente.
const DIA = 86400000;
const dataValida = valor => valor ? Date.parse(valor) : NaN;
const nome = c => c.nomeNegocio || 'seu negócio';
export function atencaoCliente(c, agora = Date.now()) {
  if (Number.isFinite(dataValida(c.cancelAt)) && agora - dataValida(c.cancelAt) > 30 * DIA) {
    return { titulo: 'Revisar exclusão de dados', prioridade: 0, mensagem: null };
  }
  if (c.status === 'suspended') return { titulo: 'Suspenso', prioridade: 3, mensagem: `Oi! Quer conversar sobre reativar o Prontô de ${nome(c)}? Posso conferir os próximos passos com você.` };
  if (c.status === 'trial') {
    const fim = dataValida(c.trialEndsAt);
    if (!Number.isFinite(fim)) return { titulo: 'Conferir prazo do teste', prioridade: 0, mensagem: null };
    const dias = Math.ceil((fim - agora) / DIA);
    if (dias > 3) return null;
    return { titulo: fim <= agora ? 'Teste encerrado' : `Teste acaba em ${dias}d`, prioridade: fim <= agora ? 1 : 2, mensagem: `Oi! ${fim <= agora ? 'O teste do Prontô de ' + nome(c) + ' terminou' : 'O teste do Prontô de ' + nome(c) + ' está chegando ao fim'}. Como foi a experiência? Se quiser continuar, posso explicar a renovação.` };
  }
  if (c.status === 'active') {
    const fim = dataValida(c.paidUntil);
    if (!Number.isFinite(fim)) return { titulo: 'Conferir período pago', prioridade: 1, mensagem: null };
    const dias = Math.ceil((fim - agora) / DIA);
    if (dias > 3) return null;
    const atrasado = fim <= agora;
    const tolerancia = agora - fim >= 10 * DIA;
    return { titulo: tolerancia ? 'Renovação vencida · revisar suspensão' : atrasado ? 'Renovação vencida' : `Renovação em ${dias}d`, prioridade: tolerancia ? 0 : atrasado ? 1 : 2, mensagem: `Oi! ${atrasado ? 'O período pago' : 'O vencimento'} do Prontô de ${nome(c)} ${atrasado ? 'chegou ao fim' : 'está chegando'}. Quer confirmar a renovação comigo? Se já fez o Pix, me avise para que eu confira.` };
  }
  return null;
}
