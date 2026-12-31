import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = 'Idempotently create the initial Super Admin account from environment variables.'

    def handle(self, *args, **options):
        username = os.getenv('INITIAL_ADMIN_USERNAME', 'admin')
        email = os.getenv('INITIAL_ADMIN_EMAIL', 'admin@zestcraft.io')
        password = os.getenv('INITIAL_ADMIN_PASSWORD', 'admin@1234')

        if User.objects.filter(username=username).exists():
            self.stdout.write(self.style.WARNING(f'Admin account "{username}" already exists. Skipping password overwrite.'))
            return

        user = User(
            username=username,
            email=email,
            first_name='Super',
            last_name='Admin',
            role='admin',
            is_staff=True,
            is_superuser=True,
            is_verified=True,
        )
        user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f'Initial Super Admin "{username}" created successfully.'))
