import test from 'node:test';
import assert from 'node:assert/strict';
import { atencaoCliente } from '../src/renovacoes.js';
const agora = Date.parse('2026-12-29T12:00:00Z');
const dia = 86400000;
const fim = d => new Date(agora + d * dia).toISOString();
const c = {nomeNegocio:'Studio Exemplo'};
test('renovações aparecem antes do vencimento e depois da tolerância, sem mudar status', () => {
  const ativa = {...c,status:'active'};
  assert.equal(atencaoCliente({...ativa,paidUntil:fim(4)},agora),null);
  assert.equal(atencaoCliente({...ativa,paidUntil:fim(3)},agora).titulo,'Renovação em 3d');
  const vencida = {...ativa,paidUntil:fim(-1)};
  assert.equal(atencaoCliente(vencida,agora).titulo,'Renovação vencida');
  assert.equal(vencida.status,'active');
  assert.match(atencaoCliente({...ativa,paidUntil:fim(-10)},agora).titulo,/revisar suspensão/);
});
test('teste encerrado e cadastro sem período pago recebem orientações distintas', () => {
  assert.equal(atencaoCliente({...c,status:'trial',trialEndsAt:fim(-1)},agora).titulo,'Teste encerrado');
  assert.equal(atencaoCliente({...c,status:'draft'},agora),null);
  assert.equal(atencaoCliente({...c,status:'active'},agora).mensagem,null);
  assert.equal(atencaoCliente({...c,status:'active',cancelAt:fim(-31)},agora).mensagem,null);
});
