from fastapi import APIRouter, HTTPException
from semantic.recommendation import RecommendationService
from semantic.user_admin import (
    UserIn, UserExists, UserNotFound, LastUser,
    create_user, update_user, delete_user,
)

router = APIRouter(prefix="/api/semantic/users", tags=["semantic-users"])


def _storage():
    try:
        service = RecommendationService()
        service.users_storage.load()
        return service.users_storage
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="User dataset not populated")


def _run(fn, *args):
    try:
        return fn(*args)
    except UserNotFound:
        raise HTTPException(status_code=404, detail="User not found")
    except UserExists:
        raise HTTPException(status_code=409, detail="El código ya existe")
    except LastUser:
        raise HTTPException(status_code=409, detail="No se puede eliminar el último perfil")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("", status_code=201)
def user_create(data: UserIn):
    return {"code": _run(create_user, _storage(), data)}


@router.put("/{user_code}")
def user_update(user_code: str, data: UserIn):
    _run(update_user, _storage(), user_code, data)
    return {"code": user_code}


@router.delete("/{user_code}")
def user_delete(user_code: str):
    _run(delete_user, _storage(), user_code)
    return {"deleted": user_code}

