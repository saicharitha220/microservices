import express from 'express';
import { connect, StringCodec } from 'nats';
import { z } from 'zod';

const app = express();
app.use(express.json());

const apiKey = process.env.API_KEY;
const natsUrl = process.env.NATS_URL;
const natsUser = process.env.NATS_USER;
const natsPassword = process.env.NATS_PASSWORD;

if (!apiKey || !natsUrl || !natsUser || !natsPassword) {
  console.error('API_KEY, NATS_URL, NATS_USER, and NATS_PASSWORD are required');
  process.exit(1);
}

const authMiddleware = (req, res, next) => {
  const key = req.header('x-api-key');
  if (!key || key !== apiKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

let nc;
const sc = StringCodec();
const recentEvents = [];

app.post('/users', authMiddleware, async (req, res) => {
  const parse = createUserSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  try {
    const msg = await nc.request('users.create', sc.encode(JSON.stringify(parse.data)), {
      timeout: 5000,
    });

    const response = JSON.parse(sc.decode(msg.data));
    if (response.error) {
      return res.status(response.status || 500).json({ error: response.error });
    }

    return res.status(201).json(response);
  } catch (error) {
    console.error('User service request failed', error);
    return res.status(502).json({ error: 'User service unavailable' });
  }
});

app.get('/events', (req, res) => {
  res.json(recentEvents.slice(-10));
});

app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>User Service Test</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 2rem; }
      label { display: block; margin: 0.75rem 0 0.25rem; }
      input, button { padding: 0.5rem; width: 100%; max-width: 420px; }
      button { margin-top: 1rem; cursor: pointer; }
      .response { margin-top: 1rem; white-space: pre-wrap; background: #f7f7f7; padding: 1rem; border-radius: 6px; }
      .response.success { border: 1px solid #2d8a44; background: #eaf7ed; color: #1f4d26; }
      .response.error { border: 1px solid #c53030; background: #fef2f2; color: #7f1d1d; }
      .response.info { border: 1px solid #2563eb; background: #eff6ff; color: #1e40af; }
      .events { margin-top: 0.75rem; }
      .event-item { border-bottom: 1px solid #ddd; padding: 0.75rem 0; }
    </style>
  </head>
  <body>
    <h1>API Gateway Test Page</h1>
    <p>Use this form to send a <code>POST /users</code> request through the gateway.</p>
    <form id="userForm">
      <label for="name">Name</label>
      <input id="name" name="name" value="Jane Doe" required />

      <label for="email">Email</label>
      <input id="email" name="email" type="email" value="jane@example.com" required />

      <label for="apiKey">API Key</label>
      <input id="apiKey" name="apiKey" value="supersecretapikey" required />

      <button type="submit">Create User</button>
    </form>
    <div class="response info" id="response">Enter values and press Create User.</div>
    <section>
      <h2>Recent events</h2>
      <div class="events" id="events">Loading...</div>
    </section>

    <script>
      const form = document.getElementById('userForm');
      const responseEl = document.getElementById('response');
      const eventsEl = document.getElementById('events');

      const showResponse = (message, level = 'info') => {
        responseEl.textContent = message;
        responseEl.className = 'response ' + level;
      };

      const renderEvents = (events) => {
        if (!events.length) {
          eventsEl.textContent = 'No recent events yet.';
          return;
        }

        eventsEl.innerHTML = events.map((event) =>
          '<div class="event-item">' +
          '<strong>' + event.name + '</strong> &mdash; ' + event.email + '<br />' +
          '<small>' + event.timestamp + '</small>' +
          '</div>'
        ).join('');
      };

      const loadEvents = async () => {
        try {
          const result = await fetch('/events');
          if (!result.ok) {
            throw new Error('Event fetch failed with status ' + result.status);
          }
          const events = await result.json();
          renderEvents(events);
        } catch (err) {
          eventsEl.textContent = 'Failed to load events: ' + err.message;
        }
      };

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        showResponse('Sending user creation request...', 'info');
        form.querySelector('button').disabled = true;

        const body = {
          name: form.name.value.trim(),
          email: form.email.value.trim(),
        };

        try {
          const result = await fetch('/users', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': form.apiKey.value,
            },
            body: JSON.stringify(body),
          });

          const json = await result.json();
          const responseText = 'Status: ' + result.status + '\\\\n\\\\n' + JSON.stringify(json, null, 2);

          if (result.ok) {
            showResponse('User created successfully!\\\\n\\\\n' + responseText, 'success');
            await loadEvents();
          } else {
            showResponse('Failed to create user.\\\\n\\\\n' + responseText, 'error');
          }
        } catch (err) {
          showResponse('Request failed: ' + err.message, 'error');
        } finally {
          form.querySelector('button').disabled = false;
        }
      });

      loadEvents();
    </script>
  </body>
</html>`);
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const start = async () => {
  nc = await connect({
    servers: natsUrl,
    user: natsUser,
    pass: natsPassword,
  });

  console.log('API Gateway connected to NATS at', natsUrl);

  const sub = nc.subscribe('user.created');
  (async () => {
    for await (const msg of sub) {
      try {
        const event = JSON.parse(sc.decode(msg.data));
        recentEvents.push({
          timestamp: new Date().toISOString(),
          name: event.name,
          email: event.email,
        });
        if (recentEvents.length > 50) {
          recentEvents.shift();
        }
        console.log('Gateway received user.created event', event.email);
      } catch (err) {
        console.error('Failed to parse user.created event', err);
      }
    }
  })();

  app.listen(8080, () => {
    console.log('API Gateway listening on port 8080');
  });
};

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
