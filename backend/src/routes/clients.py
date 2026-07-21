"""Client management routes."""
from fastapi import APIRouter, HTTPException, Depends, Request, status
from typing import List

from ..db import get_db, COL_CLIENTS, COL_CASES
from ..deps import get_current_user, request_id_from
from ..models import Client, ClientInput, User
from ..services.usage_service import audit


router = APIRouter(prefix="/clients", tags=["clients"])


@router.get("", response_model=List[Client])
async def list_clients(user: User = Depends(get_current_user)):
    docs = await get_db()[COL_CLIENTS].find({"owner_id": user.id}).sort("created_at", -1).to_list(500)
    return [Client.from_mongo(d) for d in docs]


@router.post("", response_model=Client, status_code=201)
async def create_client(payload: ClientInput, request: Request, user: User = Depends(get_current_user)):
    c = Client(owner_id=user.id, **payload.model_dump())
    await get_db()[COL_CLIENTS].insert_one(c.to_mongo())
    await audit(user.id, "client.create", "client", c.id, request_id=request_id_from(request))
    return c


@router.get("/{client_id}", response_model=Client)
async def get_client(client_id: str, user: User = Depends(get_current_user)):
    doc = await get_db()[COL_CLIENTS].find_one({"_id": client_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client not found")
    return Client.from_mongo(doc)


@router.put("/{client_id}", response_model=Client)
async def update_client(client_id: str, payload: ClientInput, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_CLIENTS].find_one({"_id": client_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client not found")
    upd = payload.model_dump()
    from datetime import datetime, timezone
    upd["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db[COL_CLIENTS].update_one({"_id": client_id}, {"$set": upd})
    await audit(user.id, "client.update", "client", client_id, request_id=request_id_from(request))
    new = await db[COL_CLIENTS].find_one({"_id": client_id})
    return Client.from_mongo(new)


@router.delete("/{client_id}")
async def delete_client(client_id: str, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_CLIENTS].find_one({"_id": client_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client not found")
    # detach from cases (do not orphan)
    await db[COL_CASES].update_many({"client_id": client_id}, {"$set": {"client_id": None}})
    await db[COL_CLIENTS].delete_one({"_id": client_id})
    await audit(user.id, "client.delete", "client", client_id, request_id=request_id_from(request))
    return {"ok": True}
