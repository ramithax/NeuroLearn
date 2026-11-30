from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.subject import Subject
from app.schemas.subject import SubjectCreate, SubjectUpdate


class SubjectService:
    @staticmethod
    def normalize_name(name: str) -> str:
        return name.casefold()

    @staticmethod
    async def list_for_user(db: AsyncSession, user_id: str) -> list[Subject]:
        result = await db.execute(
            select(Subject)
            .where(Subject.user_id == user_id)
            .order_by(Subject.name.asc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_for_user(db: AsyncSession, subject_id: str, user_id: str) -> Subject:
        result = await db.execute(
            select(Subject).where(
                Subject.id == subject_id,
                Subject.user_id == user_id,
            )
        )
        subject = result.scalar_one_or_none()
        if subject is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Subject not found.",
            )
        return subject

    @staticmethod
    async def create(db: AsyncSession, user_id: str, data: SubjectCreate) -> Subject:
        subject = Subject(
            user_id=user_id,
            name=data.name,
            normalized_name=SubjectService.normalize_name(data.name),
            description=data.description,
            color=data.color,
        )
        db.add(subject)
        await SubjectService._commit(db)
        await db.refresh(subject)
        return subject

    @staticmethod
    async def update(
        db: AsyncSession,
        subject: Subject,
        data: SubjectUpdate,
    ) -> Subject:
        changes = data.model_dump(exclude_unset=True)
        if "name" in changes:
            subject.normalized_name = SubjectService.normalize_name(changes["name"])
        for field, value in changes.items():
            setattr(subject, field, value)
        await SubjectService._commit(db)
        await db.refresh(subject)
        return subject

    @staticmethod
    async def delete(db: AsyncSession, subject: Subject) -> None:
        await db.delete(subject)
        await db.commit()

    @staticmethod
    async def _commit(db: AsyncSession) -> None:
        try:
            await db.commit()
        except IntegrityError as error:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already have a subject with this name.",
            ) from error
