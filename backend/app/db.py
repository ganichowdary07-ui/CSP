import logging
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo.errors import PyMongoError

from app.config import get_settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages async MongoDB connection lifecycle and health state."""

    def __init__(self) -> None:
        self.client: AsyncIOMotorClient | None = None
        self.db: AsyncIOMotorDatabase | None = None
        self.connected: bool = False
        self.last_error: str | None = None

    async def connect(self) -> None:
        settings = get_settings()
        try:
            self.client = AsyncIOMotorClient(
                settings.mongodb_uri,
                serverSelectionTimeoutMS=3000,
                connectTimeoutMS=3000,
            )
            await self.client.admin.command("ping")
            self.db = self.client[settings.mongodb_db]
            await self._ensure_indexes()
            self.connected = True
            self.last_error = None
            logger.info("Connected to MongoDB database '%s'", settings.mongodb_db)
        except Exception as exc:
            self.connected = False
            self.last_error = str(exc)
            logger.warning("MongoDB unavailable at startup: %s", exc)

    async def _ensure_indexes(self) -> None:
        if self.db is None:
            return
        try:
            await self.db["saved_locations"].create_index([("created_at", -1)])
            await self.db["crop_recommendations"].create_index(
                [("latitude", 1), ("longitude", 1), ("created_at", -1)]
            )
            await self.db["chat_messages"].create_index([("session_id", 1), ("created_at", 1)])
        except PyMongoError as exc:
            logger.warning("Could not ensure MongoDB indexes: %s", exc)

    async def ping(self) -> bool:
        if self.client is None:
            return False
        try:
            await self.client.admin.command("ping")
            if self.db is None:
                self.db = self.client[get_settings().mongodb_db]
            self.connected = True
            self.last_error = None
            return True
        except Exception as exc:
            self.connected = False
            self.last_error = str(exc)
            return False

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None
            self.connected = False


db_manager = DatabaseManager()

