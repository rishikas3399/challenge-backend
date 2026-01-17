# Challenge Backend (Fastify)

## Setup

```bash
npm install
npm start
```

Server runs on:

http://localhost:3000

## Endpoints
GET /getUsers

GET /getUserById/:id

GET /getEventsByUserId/:id

GET /getEventById/:id

POST /addEvent

Example:

curl http://localhost:3000/getUsers
## Improvements Implemented
Task 2: Performance Improvement
Endpoint: GET /getEventsByUserId/:id

Updated the implementation to fetch all events in parallel using Promise.all() instead of sequential await calls.

This reduces total latency when a user has multiple events, while keeping behavior the same.

Task 3: Resilience Improvement
Endpoint: POST /addEvent

Implemented a lightweight circuit-breaker–style mechanism (without using any third-party circuit breaker libraries):

Tracks failures in a rolling 30-second window

Opens the circuit after 3 failures within that window (fail-fast behavior)

Uses backoff while in OPEN state to reduce load on the external dependency

Enters HALF_OPEN state after the backoff period to test recovery with a limited request

Returns a client-friendly 503 Service Unavailable response when the upstream service is unstable

Includes small retry attempts with short delays to handle transient failures

## Notes / Assumptions
The external dependency (event.com) is mocked and intentionally degrades/fails to simulate real-world instability.

The circuit breaker state is stored in-memory (process-level), which is appropriate for the scope of this challenge.

---