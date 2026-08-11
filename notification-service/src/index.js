import { connect, StringCodec, consumerOpts } from 'nats';

const natsUrl = process.env.NATS_URL;
const natsUser = process.env.NATS_USER;
const natsPassword = process.env.NATS_PASSWORD;

if (!natsUrl || !natsUser || !natsPassword) {
  console.error('NATS_URL, NATS_USER, and NATS_PASSWORD are required');
  process.exit(1);
}

const sc = StringCodec();

const ensureStream = async (jsm) => {
  try {
    await jsm.streams.info('USER_EVENTS');
  } catch (err) {
    if (err.message.includes('stream not found')) {
      await jsm.streams.add({
        name: 'USER_EVENTS',
        subjects: ['user.created'],
        storage: 'file',
        num_replicas: 1,
      });
      console.log('Created JetStream stream USER_EVENTS');
    } else {
      throw err;
    }
  }
};

const start = async () => {
  const nc = await connect({ servers: natsUrl, user: natsUser, pass: natsPassword });
  console.log('Notification Service connected to NATS at', natsUrl);

  const jsm = await nc.jetstreamManager();
  await ensureStream(jsm);

  const js = nc.jetstream();
  const opts = consumerOpts();
  opts.durable('notification-service');
  opts.deliverTo('NOTIFICATION_SERVICE_DELIVER');
  opts.ackExplicit();
  opts.maxDeliver(5);
  opts.ackWait(30_000);

  const sub = await js.subscribe('user.created', opts);

  console.log('Notification Service subscribed to user.created with durable consumer');

  for await (const msg of sub) {
    try {
      const payload = JSON.parse(sc.decode(msg.data));
      console.log('Sending notification for user:', payload.email);
      msg.ack();
    } catch (err) {
      console.error('Invalid message payload', err);
      msg.term();
    }
  }
};

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
