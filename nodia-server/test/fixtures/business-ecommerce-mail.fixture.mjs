// Local sink only. Do not persist the body, address or access link.
import { createHmac, randomBytes, randomUUID } from 'node:crypto';

export function labSender(shop) {
  const { name } = shop;
  return { ...shop.scope, host: shop.viewer['X-Nodia-Storefront-Host'], locale: 'es',
    sender: 'pedidos@' + name + '.invalid', replyTo: 'soporte@' + name + '.invalid',
    bounce: 'rebotes@' + name + '.invalid', accountId: randomUUID(), secret: randomBytes(32),
    verified: true, suppressed: false };
}

export function mailbox(stores) {
  const sent = [];
  const state = { sent, disposition: 'submitted', observation: 'delivered', forge: false };
  const transport = {
    profile: scope => stores.get(scope.storeId)?.sender ?? null,
    async send(message) {
      sent.push(message);
      if (state.disposition === 'lost') throw new Error('synthetic lost response');
      return { status: state.disposition, reference: message.reference };
    },
    async observe({ accountId, reference }) {
      const sender = [...stores.values()].find(store => store.sender.accountId === accountId)?.sender;
      if (!sender || !sent.some(item => item.accountId === accountId && item.reference === reference)) return null;
      const status = state.observation;
      const signature = createHmac('sha256', state.forge ? randomBytes(32) : sender.secret)
        .update([accountId, reference, status].join(':')).digest('hex');
      return { accountId, reference, status, signature };
    },
  };
  return { state, transport };
}
