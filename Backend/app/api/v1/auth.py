from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.user import UserCreate, UserLogin, UserResponse, TokenResponse
from app.services.auth_service import AuthService

router = APIRouter()

@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a student or teacher"
)
async def register(
    data: UserCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Register an account and receive a signed JWT access token.
    """
    user, token = await AuthService.register_user(db, data)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )

@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Student or teacher login"
)
async def login(
    data: UserLogin,
    db: AsyncSession = Depends(get_db)
):
    """
    Authenticate account credentials and receive a signed JWT access token.
    """
    user, token = await AuthService.authenticate_user(db, data)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )

@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current account profile"
)
async def get_me(
    current_user: User = Depends(get_current_user)
):
    """
    Retrieve profile details of the authenticated student.
    """
    return UserResponse.model_validate(current_user)
