import logging

from sqlalchemy import select

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password, verify_password
from app.models.user import User


logger = logging.getLogger("neurolearn.demo_accounts")


async def seed_demo_accounts() -> None:
    if not settings.DEMO_ACCOUNTS_ENABLED:
        return

    accounts = (
        (
            settings.DEMO_STUDENT_EMAIL,
            settings.DEMO_STUDENT_PASSWORD,
            "Demo Student 2",
            "student",
        ),
        (
            settings.DEMO_TEACHER_EMAIL,
            settings.DEMO_TEACHER_PASSWORD,
            "Demo Teacher 2",
            "teacher",
        ),
    )

    active_emails = {email.lower().strip() for email, _, _, _ in accounts}
    legacy_emails = ("student@neurolearn.demo", "teacher@neurolearn.demo")

    async with AsyncSessionLocal() as session:
        for legacy_email in legacy_emails:
            if legacy_email in active_emails:
                continue
            legacy_user = await session.scalar(select(User).where(User.email == legacy_email))
            if legacy_user is not None:
                legacy_user.is_active = False

        for email, password, full_name, role in accounts:
            normalized_email = email.lower().strip()
            result = await session.execute(select(User).where(User.email == normalized_email))
            user = result.scalar_one_or_none()

            if user is None:
                session.add(
                    User(
                        email=normalized_email,
                        hashed_password=hash_password(password),
                        full_name=full_name,
                        role=role,
                        is_active=True,
                    )
                )
                continue

            user.full_name = full_name
            user.role = role
            user.is_active = True
            if not verify_password(password, user.hashed_password):
                user.hashed_password = hash_password(password)

        await session.commit()
    logger.info("Hackathon demo accounts are ready.")
