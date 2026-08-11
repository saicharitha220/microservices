import { connect, StringCodec } from 'nats';
import { z } from 'zod';

const natsUrl = process.env.NATS_URL;
const natsUser = process.env.NATS_USER;
const natsPassword = process.env.NATS_PASSWORD;

if (!natsUrl || !natsUser || !natsPassword) {
  console.error('NATS_URL, NATS_USER, and NATS_PASSWORD are required');
  process.exit(1);
}

const sc = StringCodec();
const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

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
  console.log('User Service connected to NATS at', natsUrl);

  const jsm = await nc.jetstreamManager();
  await ensureStream(jsm);

  const js = nc.jetstream();
  const sub = nc.subscribe('users.create');
  console.log('User Service listening for create requests on users.create');

  for await (const msg of sub) {
    let payload;
    try {
      payload = JSON.parse(sc.decode(msg.data));
    } catch (err) {
      console.error('Invalid create request payload', err);
      msg.respond(sc.encode(JSON.stringify({ status: 400, error: 'Invalid JSON payload' })));
      continue;
    }

    const parse = createUserSchema.safeParse(payload);
    if (!parse.success) {
      const error = parse.error.errors.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
      console.error('Validation failed:', error);
      msg.respond(sc.encode(JSON.stringify({ status: 400, error }))); 
      continue;
    }

    const user = {
      id: crypto.randomUUID(),
      ...parse.data,
      createdAt: new Date().toISOString(),
    };

    try {
      await js.publish('user.created', sc.encode(JSON.stringify(user)), {
        msgID: user.id,
      });
      console.log('Published user.created event for', user.email);
      msg.respond(sc.encode(JSON.stringify(user)));
    } catch (err) {
      console.error('Failed to publish user.created', err);
      msg.respond(sc.encode(JSON.stringify({ status: 500, error: 'Failed to publish event' })));
    }
  }
};

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
