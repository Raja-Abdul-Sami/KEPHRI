
from getpass import getpass

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import User, Role
from app.core.security import hash_password


def main():

    print("\n===== KEPHRI SYSTEM ADMIN SETUP =====\n")

    full_name = input("Administrator full name: ").strip()
    email = input("Administrator email: ").strip().lower()
    password = getpass("Administrator password: ")
    confirm = getpass("Confirm password: ")

    if not full_name or not email:
        print("Name and email are required.")
        return

    if len(password) < 12:
        print("Password must be at least 12 characters.")
        return

    if password != confirm:
        print("Passwords do not match.")
        return

    db = SessionLocal()

    try:
        existing = db.scalar(
            select(User).where(User.email == email)
        )

        if existing:
            print("A user with this email already exists.")
            return

        admin_role = db.scalar(
            select(Role).where(
                Role.role_name == "system_admin"
            )
        )

        if admin_role is None:
            print("System administrator role was not found.")
            return

        user = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            is_active=True,
        )

        user.roles.append(admin_role)

        db.add(user)
        db.commit()

        print("\nSystem administrator created successfully.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
