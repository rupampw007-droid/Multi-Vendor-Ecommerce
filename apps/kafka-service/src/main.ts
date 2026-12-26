import { kafka } from '@repo/utils/kafka';
import {
  type ProductEvent,
  type ShopVisitEvent,
  updateShopAnalytics,
  updateUserAnalytics,
} from './services/analytics.service';

const consumer = kafka.consumer({
  groupId: 'user-events-group'
})

const eventQueue: (ProductEvent | ShopVisitEvent)[] = [];

const processQueue = async() => {
  if(eventQueue.length === 0) return;

  const events = [...eventQueue];
  eventQueue.length = 0;

  for(const event of events) {
    if(event.action === 'shop_visit') {
      try {
        await updateShopAnalytics(event);
      } catch (error) {
        console.error('Error processing shop visit event: ', error);
      }
      continue;
    }

    const validActions = [
      'add_to_wishlist',
      'add_to_cart',
      'product_view',
      'remove_from_wishlist',
      'remove_from_cart'
    ]

    if(!('productId' in event) || !event.action || !validActions.includes(event.action)) {
      continue;
    }
    try {
      await updateUserAnalytics(event)
    } catch (error) {
      console.log('Error processing event: ', error)
    }
  }
}

setInterval(processQueue, 3000)


// kafka consumer for user events
export const consumeKafkaMessages = async () => {
  // connect to the kafka broker

  await consumer.connect();
  await consumer.subscribe({topic: 'user-events', fromBeginning: false})

  await consumer.run({
    eachMessage: async({message}) => {
      if(!message.value) return;
      try {
        const event = JSON.parse(message.value.toString());
        if (!event || typeof event !== 'object') return;
        if (event.action === 'shop_visit') {
          if (typeof event.shopId === 'string') eventQueue.push(event);
        } else if (typeof event.userId === 'string' && typeof event.productId === 'string') {
          eventQueue.push(event);
        }
      } catch {
        console.warn('Skipping malformed analytics event');
      }
    }
  })
}

consumeKafkaMessages().catch(console.error)