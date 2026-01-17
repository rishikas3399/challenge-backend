const breaker = require('../utils/circuitBreaker');
const fastify = require('fastify')({ logger: true });
const listenMock = require('../mock-server');

fastify.get('/getUsers', async (request, reply) => {
    const resp = await fetch('http://event.com/getUsers');
    const data = await resp.json();
    reply.send(data); 
});

fastify.post('/addEvent', async (request, reply) => {
  // Fail fast if circuit is OPEN or HALF_OPEN already has a test request
  if (!breaker.canRequest()) {
    return reply.code(503).send({
      error: 'External service temporarily unavailable. Please try again later.'
    });
  }

  const payload = {
    id: new Date().getTime(),
    ...request.body
  };

  // Small retry strategy with backoff
  const delays = [0, 200, 500]; // total 3 attempts

  for (let attempt = 0; attempt < delays.length; attempt++) {
    try {
      if (delays[attempt] > 0) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
      }

      const resp = await fetch('http://event.com/addEvent', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (!resp.ok) {
        throw new Error(`Upstream error ${resp.status}`);
      }

      const data = await resp.json();
      breaker.onSuccess();
      return reply.send(data);
    } catch (err) {
      breaker.onFailure();

      // If retries are exhausted, return 503
      if (attempt === delays.length - 1) {
        return reply.code(503).send({
          error: 'External service temporarily unavailable. Please try again later.'
        });
      }
    }
  }
});

fastify.get('/getEvents', async (request, reply) => {  
    const resp = await fetch('http://event.com/getEvents');
    const data = await resp.json();
    reply.send(data);
});

fastify.get('/getEventsByUserId/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    const userRes = await fetch('http://event.com/getUserById/' + id);
    if (!userRes.ok) {
      return reply.code(502).send({ error: 'Failed to fetch user data' });
    }

    const userData = await userRes.json();
    const userEvents = Array.isArray(userData.events) ? userData.events : [];

    // Fetch events in parallel (instead of sequentially)
    const eventArray = await Promise.all(
      userEvents.map(async (eventId) => {
        const eventRes = await fetch('http://event.com/getEventById/' + eventId);
        if (!eventRes.ok) return null;
        return eventRes.json();
      })
    );

    // Remove any failed/null events
    reply.send(eventArray.filter(Boolean));
  } catch (err) {
    reply.code(500).send({ error: 'Internal Server Error' });
  }
});

fastify.listen({ port: 3000 }, (err) => {
    listenMock();
    if (err) {
      fastify.log.error(err);
      process.exit();
    }
});
