import json
import logging
from collections import deque
from typing import Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, status
from backend.app.models.schemas import BaseTelemetryEvent
from backend.app.core.storage import insert_event
from backend.app.core.config import settings
from backend.app.ml_filter.anomaly_scorer import scorer

logger = logging.getLogger("defenx.ws")
router = APIRouter()

# In-memory sliding window for rapid process/event state tracking
RECENT_EVENT_WINDOW: deque = deque(maxlen=1000)

class ConnectionManager:
    def __init__(self):
        self.frontend_clients: Set[WebSocket] = set()

    async def connect_frontend(self, websocket: WebSocket):
        await websocket.accept()
        self.frontend_clients.add(websocket)
        logger.info("Frontend client connected. Total clients: %d", len(self.frontend_clients))

    def disconnect_frontend(self, websocket: WebSocket):
        self.frontend_clients.discard(websocket)
        logger.info("Frontend client disconnected. Total clients: %d", len(self.frontend_clients))

    async def broadcast_frontend(self, message: dict):
        dead_clients = set()
        for client in self.frontend_clients:
            try:
                await client.send_json(message)
            except Exception:
                dead_clients.add(client)
        for client in dead_clients:
            self.frontend_clients.discard(client)

manager = ConnectionManager()

@router.websocket("/ws/agent")
async def websocket_agent_endpoint(
    websocket: WebSocket,
    token: str = Query(default="")
):
    """
    Receives raw high-frequency telemetry events from the Go/eBPF agent.
    Enforces internal token authentication to prevent unauthorized local telemetry injection.
    """
    if token != settings.AGENT_AUTH_TOKEN:
        logger.warning("[Security] Unauthorized agent connection rejected from %s", websocket.client)
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await websocket.accept()
    logger.info("Go eBPF Agent successfully authenticated and connected to /ws/agent")
    try:
        while True:
            data = await websocket.receive_text()
            try:
                raw_payload = json.loads(data)
                event = BaseTelemetryEvent(**raw_payload)
            except Exception as parse_err:
                logger.warning("Invalid event payload received: %v", parse_err)
                continue

            # 1. Track in sliding window and persist to SQLite time-series storage
            RECENT_EVENT_WINDOW.append(event.dict())
            await insert_event(event)

            # 2. Evaluate with ML Filter (Isolation Forest)
            is_anomaly, anomaly_score = scorer.score_event(event)

            # 3. Stream live telemetry to frontend clients
            await manager.broadcast_frontend({
                "type": "TELEMETRY_EVENT",
                "data": event.dict(),
                "is_anomaly": is_anomaly,
                "anomaly_score": anomaly_score
            })

            # 4. Trigger AI Handoff if anomaly threshold breached
            if is_anomaly:
                from backend.app.api.routes import increment_anomaly_counter
                from backend.app.ai_engine.analyzer import analyze_anomaly
                increment_anomaly_counter()

                logger.warning(
                    "Statistical anomaly detected! PID=%d Comm=%s Score=%.3f",
                    event.pid, event.comm, anomaly_score
                )
                
                # Perform AI Analysis (Ollama + RAG + Process Tree)
                threat_alert = await analyze_anomaly(event, anomaly_score)

                await manager.broadcast_frontend({
                    "type": "AI_ALERT_TRIGGERED",
                    "alert": threat_alert.dict() if threat_alert else None,
                    "event": event.dict(),
                    "score": anomaly_score
                })

    except WebSocketDisconnect:
        logger.info("Go eBPF Agent disconnected from /ws/agent")
    except Exception as e:
        logger.error("Error in /ws/agent handler: %v", e)

@router.websocket("/ws/frontend")
async def websocket_frontend_endpoint(websocket: WebSocket):
    """
    Feeds real-time telemetry and AI alerts to the Next.js Command Center.
    """
    await manager.connect_frontend(websocket)
    try:
        while True:
            # Keep alive and receive user commands/queries
            msg = await websocket.receive_text()
            logger.debug("Received frontend client message: %s", msg)
    except WebSocketDisconnect:
        manager.disconnect_frontend(websocket)

